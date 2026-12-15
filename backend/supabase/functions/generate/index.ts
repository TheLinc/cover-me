import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0'
import { consumeGeneration } from '../_shared/limits.ts'
import { ANTHROPIC_MESSAGES_URL, SONNET_BETA_HEADER, SONNET_FIELDS, SONNET_MAX_TOKENS } from '../_shared/anthropic.ts'
import { handleCors, json } from '../_shared/cors.ts'
import { heartbeatJson } from '../_shared/heartbeat-json.ts'
import { decrypt } from '../_shared/encrypt.ts'
import { ANSWER_LABELS, ANSWER_LINE, parseCheck, reviseLetter, STEP_EFFORT, writeLetterWithDetail, type Detail, type LetterStep, type TextBlock } from '../_shared/letter.ts'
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
  const wantsProgress = (req.headers.get('accept') ?? '').includes('application/x-ndjson')
  return heartbeatJson('generate', 'AI generation failed. Please try again.', async (gone, emit) => {
    let letter: string
    let detail: Detail | undefined
    try {
      // Supabase stops a function at 150 s, after the generation is charged: a check or fix
      // still running at 130 s is cut off, and the letter as it stood goes out instead (#453).
      const started = Date.now()
      const deadline = (step: LetterStep) => step === 'write' ? gone : AbortSignal.any([gone, AbortSignal.timeout(Math.max(1, 130_000 - (Date.now() - started)))])
      ;({ letter, detail } = await writeLetterWithDetail({ job, resumeText, supplemental, recent }, (blocks, step) => {
        if (step !== 'detail') emit({ type: 'step', step })
        return callClaude(blocks, step, deadline(step), step === 'write' ? (text) => emit({ type: 'thinking', text }) : undefined)
      }))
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

    EdgeRuntime.waitUntil(captureUsage(supabase, 'letter_generated', userId, { hasContext: !!supplemental }))
    // Without a token the extension asks no questions; the letter still goes out (#454).
    const { data: revision, error: revisionError } = await supabase.from('letter_revisions').insert({ user_id: userId, job_hash: jobHash }).select('id').single()
    if (revisionError) console.error('Letter revision token error:', revisionError.message)
    const extra = { ...(detail ? { detail } : {}), ...(revision ? { reviseToken: revision.id } : {}) }

    // The generation is already charged, so a gap-check bug must not cost the
    // user the letter; the extension asks no gap question without the fields (#397).
    try {
      return { letter, ...extra, ...letterGaps(resumeText, job, supplemental) }
    } catch (err) {
      console.error('Letter gaps error:', err instanceof Error ? err.message : String(err))
      return { letter, ...extra }
    }
  }, wantsProgress)
})

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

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
  const letter = text(r.letter, 6_000).trim()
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
    if (!revised) return { error: "The update didn't come out right, so your letter is unchanged. Please try again." }
    const why = (a: string) => a.startsWith(`${ANSWER_LABELS.why}: `)
    EdgeRuntime.waitUntil(captureUsage(supabase, 'letter_revised', userId, {
      answered_gap: answers.some((a) => ANSWER_LINE.test(a) && !why(a)),
      answered_detail: answers.some((a) => !ANSWER_LINE.test(a)),
      has_why_line: answers.some(why),
    }))
    return { letter: revised }
  })
}

// Sonnet for cover letters: the letter is the product's flagship "must sound
// human" artifact. Tailoring is on Sonnet too (https://github.com/TheLinc/cover-me/commit/46f809a).
// Logs the cache counts so a deploy can confirm the check and fix steps read
// the write step's cached resume and posting (#453).
async function callClaude(blocks: TextBlock[], step: LetterStep, signal?: AbortSignal, onThinking?: (text: string) => void): Promise<string> {
  const started = Date.now()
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
      ...(onThinking ? { thinking: { type: 'adaptive', display: 'summarized' }, stream: true } : {}),
      output_config: { effort: STEP_EFFORT[step] },
      max_tokens: SONNET_MAX_TOKENS,
      messages: [{ role: 'user', content: blocks }],
    }),
  })
  if (!res.ok) throw new Error(await res.text())
  const { text, usage } = onThinking ? await readStream(res, onThinking) : await readMessage(res)
  const check = step === 'check' ? parseCheck(text) : undefined
  const findings = check ? `, findings ${check.unsupported.length + check.missing.length}` : ''
  console.log(`letter ${step}: ${Date.now() - started} ms, effort ${STEP_EFFORT[step]}, cache read ${usage.cache_read_input_tokens ?? 0}, cache write ${usage.cache_creation_input_tokens ?? 0}, input ${usage.input_tokens ?? 0}, output ${usage.output_tokens ?? 0}${findings}`)
  return text
}

type Usage = Record<string, number>

async function readMessage(res: Response): Promise<{ text: string; usage: Usage }> {
  const data = await res.json() as { content: Array<{ type: string; text: string }>; usage?: Usage }
  return { text: data.content.find((b) => b.type === 'text')?.text ?? '', usage: data.usage ?? {} }
}

// Thinking text can quote the resume, so it is passed on, never logged (https://github.com/TheLinc/cover-me/commit/4d723e8424415890ecc6cec495bf0253801dca4f).
async function readStream(res: Response, onThinking: (text: string) => void): Promise<{ text: string; usage: Usage }> {
  if (!res.body) throw new Error('Claude stream had no body')
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let lineBuf = ''
  let text = ''
  let usage: Usage = {}
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    lineBuf += decoder.decode(value, { stream: true })
    const lines = lineBuf.split('\n')
    lineBuf = lines.pop() ?? ''
    for (const line of lines) {
      if (!line.startsWith('data:')) continue
      let ev: { type?: string; message?: { usage?: Usage }; usage?: Usage; delta?: { type?: string; text?: string; thinking?: string }; error?: { message?: string } }
      try {
        ev = JSON.parse(line.slice(5).trim())
      } catch {
        continue
      }
      if (ev.type === 'error') throw new Error(ev.error?.message ?? 'stream error')
      if (ev.type === 'message_start') usage = { ...ev.message?.usage }
      if (ev.type === 'message_delta') usage = { ...usage, ...ev.usage }
      if (ev.delta?.type === 'text_delta' && ev.delta.text) text += ev.delta.text
      if (ev.delta?.type === 'thinking_delta' && ev.delta.thinking) onThinking(ev.delta.thinking)
    }
  }
  return { text, usage }
}
