import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { consumeGeneration } from '../_shared/limits.ts'
import { ANTHROPIC_MESSAGES_URL, SONNET_BETA_HEADER, SONNET_FIELDS, SONNET_MAX_TOKENS } from '../_shared/anthropic.ts'
import { handleCors, json } from '../_shared/cors.ts'
import { heartbeatJson } from '../_shared/heartbeat-json.ts'
import { decrypt } from '../_shared/encrypt.ts'
import { ANSWER_LABELS, reviseLetter, writeLetterWithDetail, type LetterStep, type TextBlock } from '../_shared/letter.ts'
import { letterGaps } from '../_shared/letter-gaps.ts'
import { findOrCreateJobApplication } from '../_shared/job-application.ts'
import { MAX_BODY_BYTES, MAX_SUPPLEMENTAL, readJob, text } from '../_shared/job-input.ts'
import { readBody } from '../_shared/read-body.ts'
import { captureUsage } from '../_shared/posthog.ts'

declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void }

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SUPABASE_SECRET_KEY = Deno.env.get('SERVICE_KEY')!
const ANTHROPIC_API_KEY = Deno.env.get('ANTHROPIC_API_KEY')!
const REVISIONS_PER_LETTER = 3

Deno.serve(async (req) => {
  const cors = handleCors(req)
  if (cors) return cors

  const token = req.headers.get('Authorization')?.replace('Bearer ', '')
  if (!token) return json({ error: 'Unauthorized' }, 401)

  const supabase = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY)

  const { data: { user }, error: authError } = await supabase.auth.getUser(token)
  if (authError || !user) return json({ error: 'Invalid token' }, 401)

  const userId = user.id

  let body: { job?: unknown; supplemental?: unknown; recent?: unknown; revise?: unknown } | null
  try {
    const raw = await readBody(req, MAX_BODY_BYTES)
    if (raw === null) return json({ error: 'Request too large' }, 413)
    body = JSON.parse(raw)
  } catch {
    return json({ error: 'Invalid request body' }, 400)
  }
  const job = readJob(body?.job)
  if (!job) return json({ error: 'Missing job title or description' }, 400)
  const supplemental = text(body?.supplemental, MAX_SUPPLEMENTAL).trim()
  // Lines from the user's recent letters, for variety; the store extension sends none (#453).
  const recent = (Array.isArray(body?.recent) ? body.recent : []).slice(0, 10).map((l) => text(l, 300).trim()).filter(Boolean)

  const { data: resumeRow, error: resumeError } = await supabase
    .from('resumes')
    .select('text_encrypted')
    .eq('user_id', userId)
    .single()

  if (resumeError || !resumeRow) {
    return json({ error: 'No resume found. Upload your resume in the extension first.' }, 400)
  }

  let resumeText: string
  try {
    resumeText = await decrypt(resumeRow.text_encrypted)
  } catch {
    return json({ error: 'Failed to read resume. Please re-upload.' }, 500)
  }

  const jobHash = await sha256(`${job.title}\n${job.company}\n${job.description}`)
  if (body?.revise !== undefined) return revise(supabase, userId, body.revise, { job, resumeText, supplemental, jobHash })

  // Every hosted generation counts: free against its starter or weekly
  // allowance, Pro against its fair-use cap (migration 015). Charged only once
  // the request is valid, so a bad request never costs a generation (#10).
  const today = new Date().toISOString().split('T')[0]
  const consumed = await consumeGeneration(supabase, userId)
  if (!consumed.ok) return json(consumed.body, consumed.status)

  // Only for a failed call to Anthropic: an empty or declined reply still costs
  // the generation (#358).
  const refund = async () => {
    const { error } = await supabase.rpc('decrement_rate_limit', { p_user_id: userId, p_date: today })
    if (error) console.error('Rate limit refund RPC error:', error.message)
  }

  // A hang-up is the user's Cancel (#482). It isn't refunded, or dropping the connection is a free run (#10).
  return heartbeatJson('generate', 'AI generation failed. Please try again.', async (gone) => {
    let letter: string
    let detail: Detail | undefined
    try {
      // Supabase stops a function at 150 s, after the generation is charged: a check or fix
      // still running at 130 s is cut off, and the draft goes out instead (#453).
      const started = Date.now()
      const deadline = (step: LetterStep) => step === 'write' ? gone : AbortSignal.any([gone, AbortSignal.timeout(Math.max(1, 130_000 - (Date.now() - started)))])
      ;({ letter, detail } = await writeLetterWithDetail({ job, resumeText, supplemental, recent }, (blocks, step) => callClaude(blocks, step, deadline(step))))
    } catch (err) {
      console.error('Claude error:', err instanceof Error ? err.message : String(err))
      if (!gone.aborted) await refund()
      return { error: 'AI generation failed. Please try again.' }
    }

    if (!letter) return { error: 'Empty response from AI. Please try again.' }
    gone.throwIfAborted()

    // Every account's job goes on its board (title, company, link, dates).
    // The letter isn't stored here: a Pro account's extension saves it next
    // (letters function), under this same application. Non-fatal (#105).
    try {
      await findOrCreateJobApplication(supabase, userId, job)
    } catch {
      console.error('Failed to save job application')
    }

    // Without a token the extension offers no update; the letter still goes out (#454).
    const { data: revision, error: revisionError } = await supabase.from('letter_revisions').insert({ user_id: userId, job_hash: jobHash }).select('id').single()
    if (revisionError) console.error('Letter revision token error:', revisionError.message)
    const extra = { ...(detail ? { detail } : {}), ...(revision ? { reviseToken: revision.id } : {}) }

    // The generation is already charged, so a gap-check bug must not cost the
    // user the letter; the extension shows no notice without the fields (#397).
    try {
      return { letter, ...extra, ...letterGaps(resumeText, job, supplemental) }
    } catch (err) {
      console.error('Letter gaps error:', err instanceof Error ? err.message : String(err))
      return { letter, ...extra }
    }
  })
})

type Detail = { question: string; role: string }

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const LABELLED = Object.values(ANSWER_LABELS).map((l) => `${l}: `)

// An update adds the user's answers to a letter this account was charged for,
// so it is free (#454). The token proves that, and the cap stops it being a free model call.
async function revise(
  supabase: SupabaseClient,
  userId: string,
  raw: unknown,
  { job, resumeText, supplemental, jobHash }: { job: NonNullable<ReturnType<typeof readJob>>; resumeText: string; supplemental: string; jobHash: string },
): Promise<Response> {
  const r = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {}
  const token = text(r.token, 64)
  const letter = text(r.letter, 12_000).trim()
  const answers = (Array.isArray(r.answers) ? r.answers : []).slice(0, 5).map((a) => text(a, 600).trim()).filter(Boolean)
  if (!letter || !answers.length) return json({ error: 'Invalid request body' }, 400)

  const unknown = json({ error: "This letter can't be updated. Write a new one to use your answers." }, 403)
  if (!UUID.test(token)) return unknown
  const { data: used, error } = await supabase.rpc('use_letter_revision', { p_id: token, p_user_id: userId, p_job_hash: jobHash, p_cap: REVISIONS_PER_LETTER })
  if (error) {
    console.error('Letter revision RPC error:', error.message)
    return json({ error: 'Could not update the letter. Please try again.' }, 500)
  }
  if (used === 'used_up') return json({ error: `You've updated this letter ${REVISIONS_PER_LETTER} times. Write a new one to change it again.` }, 429)
  if (used !== 'ok') return unknown

  return heartbeatJson('generate', 'Updating the letter failed. Please try again.', async (gone) => {
    const revised = await reviseLetter({ job, resumeText, supplemental }, letter, answers, (blocks, step) => callClaude(blocks, step, gone))
    if (!revised) return { error: 'Empty response from AI. Please try again.' }
    const labelled = (prefix: string) => answers.some((a) => a.startsWith(prefix))
    EdgeRuntime.waitUntil(captureUsage(supabase, 'letter_revised', userId, {
      answered_gap: LABELLED.filter((l) => !l.startsWith(ANSWER_LABELS.why)).some(labelled),
      answered_detail: answers.some((a) => !LABELLED.some((l) => a.startsWith(l))),
      has_why_line: labelled(`${ANSWER_LABELS.why}: `),
    }))
    return { letter: revised }
  })
}

// Sonnet for cover letters: the letter is the product's flagship "must sound
// human" artifact. Tailoring is on Sonnet too (https://github.com/TheLinc/cover-me/commit/46f809a).
// Logs the cache counts so a deploy can confirm the check and fix steps read
// the write step's cached resume and posting (#453).
async function callClaude(blocks: TextBlock[], step: LetterStep, signal?: AbortSignal): Promise<string> {
  const res = await fetch(ANTHROPIC_MESSAGES_URL, {
    method: 'POST',
    signal,
    headers: {
      'x-api-key': ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
      ...SONNET_BETA_HEADER,
    },
    body: JSON.stringify({
      ...SONNET_FIELDS,
      max_tokens: SONNET_MAX_TOKENS,
      messages: [{ role: 'user', content: blocks }],
    }),
  })
  if (!res.ok) throw new Error(await res.text())
  const data = await res.json() as { content: Array<{ type: string; text: string }>; usage?: Record<string, number> }
  console.log(`letter ${step}: cache read ${data.usage?.cache_read_input_tokens ?? 0}, cache write ${data.usage?.cache_creation_input_tokens ?? 0}, input ${data.usage?.input_tokens ?? 0}`)
  return data.content.find((b) => b.type === 'text')?.text ?? ''
}
