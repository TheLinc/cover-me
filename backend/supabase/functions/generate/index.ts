import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { consumeGeneration } from '../_shared/limits.ts'
import { ANTHROPIC_MESSAGES_URL, SONNET_BETA_HEADER, SONNET_FIELDS, SONNET_MAX_TOKENS } from '../_shared/anthropic.ts'
import { handleCors, json } from '../_shared/cors.ts'
import { heartbeatJson } from '../_shared/heartbeat-json.ts'
import { decrypt } from '../_shared/encrypt.ts'
import { parseCheck, STEP_EFFORT, STEP_MODEL, writeLetter, type LetterStep, type TextBlock } from '../_shared/letter.ts'
import { letterGaps } from '../_shared/letter-gaps.ts'
import { findOrCreateJobApplication } from '../_shared/job-application.ts'
import { MAX_BODY_BYTES, MAX_SUPPLEMENTAL, readJob, text } from '../_shared/job-input.ts'
import { readBody } from '../_shared/read-body.ts'
import { readResumeId, resumeMissing, whichResume } from '../_shared/resume-row.ts'
import { captureUsage } from '../_shared/posthog.ts'
import { reportAs, reportError, serveHosted } from '../_shared/sentry.ts'

declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void }

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SUPABASE_SECRET_KEY = Deno.env.get('SERVICE_KEY')!
const ANTHROPIC_API_KEY = Deno.env.get('ANTHROPIC_API_KEY')!

serveHosted('generate', async (req) => {
  const cors = handleCors(req)
  if (cors) return cors

  const token = req.headers.get('Authorization')?.replace('Bearer ', '')
  if (!token) return json({ error: 'Unauthorized' }, 401)

  const supabase = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY)

  const { data: { user }, error: authError } = await supabase.auth.getUser(token)
  if (authError || !user) return json({ error: 'Invalid token' }, 401)
  reportAs(user.id)

  const userId = user.id

  let body: { job?: unknown; supplemental?: unknown; recent?: unknown; resumeId?: unknown } | null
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

  const resumeId = readResumeId(body?.resumeId)
  if (resumeId === null) return json({ error: 'Invalid resumeId' }, 400)
  const { data: resumeRow, error: resumeError } = await supabase
    .from('resumes')
    .select('text_encrypted')
    .eq('user_id', userId)
    .eq(...whichResume(resumeId))
    .maybeSingle()

  if (resumeError) reportError('Resume read', resumeError)
  if (!resumeRow) return resumeMissing(resumeId)

  let resumeText: string
  try {
    resumeText = await decrypt(resumeRow.text_encrypted)
  } catch {
    return json({ error: 'Failed to read resume. Please re-upload.' }, 500)
  }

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
    if (error) reportError('Refund', error)
  }

  // A hang-up is the user's Cancel (#482). It isn't refunded, or dropping the connection is a free run (#10).
  const wantsProgress = (req.headers.get('accept') ?? '').includes('application/x-ndjson')
  return heartbeatJson('generate', 'AI generation failed. Please try again.', async (gone, emit) => {
    let letter: string
    try {
      // Supabase stops a function at 150 s, after the generation is charged: a check or fix
      // still running at 130 s is cut off, and the letter as it stood goes out instead (#453).
      const started = Date.now()
      const deadline = (step: LetterStep) => step === 'write' ? gone : AbortSignal.any([gone, AbortSignal.timeout(Math.max(1, 130_000 - (Date.now() - started)))])
      letter = await writeLetter({ job, resumeText, supplemental, recent }, (blocks, step) => {
        emit({ type: 'step', step })
        const sent = callClaude(blocks, step, deadline(step), step === 'write' ? (text) => emit({ type: 'thinking', text }) : undefined)
        // The letter still goes out when its check or fix fails, so nothing else reports it (#184).
        return step === 'write' ? sent : sent.catch((err) => {
          reportError(`Letter ${step}`, err)
          throw err
        })
      })
    } catch (err) {
      reportError('Claude', err)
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
    } catch (err) {
      reportError('Job application save', err)
    }

    EdgeRuntime.waitUntil(captureUsage(supabase, 'letter_generated', userId, { hasContext: !!supplemental }))

    // The generation is already charged, so a gap-check bug must not cost the
    // user the letter; the extension shows no notice without the fields (#397).
    try {
      return { letter, ...letterGaps(resumeText, job, supplemental) }
    } catch (err) {
      reportError('Letter gaps', err)
      return { letter }
    }
  }, wantsProgress)
})

// Logs the cache counts so a deploy can confirm the fix step reads the write step's cached
// resume and posting (#453).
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
      model: STEP_MODEL[step],
      ...(onThinking ? { thinking: { type: 'adaptive', display: 'summarized' }, stream: true } : {}),
      output_config: { effort: STEP_EFFORT[step] },
      max_tokens: SONNET_MAX_TOKENS,
      messages: [{ role: 'user', content: blocks }],
    }),
  })
  if (!res.ok) throw new Error(await res.text())
  const { text, usage } = onThinking ? await readStream(res, onThinking) : await readMessage(res)
  const findings = step === 'check' ? `, findings ${parseCheck(text)?.length ?? 'unreadable'}` : ''
  console.log(`letter ${step}: ${Date.now() - started} ms, ${STEP_MODEL[step]}, effort ${STEP_EFFORT[step]}, cache read ${usage.cache_read_input_tokens ?? 0}, cache write ${usage.cache_creation_input_tokens ?? 0}, input ${usage.input_tokens ?? 0}, output ${usage.output_tokens ?? 0}${findings}`)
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
