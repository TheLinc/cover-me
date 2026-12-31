import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { consumeGeneration } from '../_shared/limits.ts'
import { ANTHROPIC_MESSAGES_URL, SONNET_BETA_HEADER, SONNET_FIELDS, SONNET_MAX_TOKENS, SONNET_MODEL } from '../_shared/anthropic.ts'
import { corsHeaders, handleCors, json } from '../_shared/cors.ts'
import { decrypt, encrypt, sameCiphertext } from '../_shared/encrypt.ts'
import { findOrCreateJobApplication } from '../_shared/job-application.ts'
import { isObject, isUuid, MAX_RESUME_JSON } from '../_shared/history-upload.ts'
import { isCurrentParse, isValidParsedResume, parseResumeStructure, type ParsedResume, ParseReplyError, upgradedParse } from '../_shared/resume-parse.ts'
import type { KeywordMatch } from '../_shared/ats-score.ts'
import { buildPrompt, CHECK_EFFORT, finishTailored, MATCH_EFFORT, matchKeywords, TAILOR_EFFORT, TAILOR_MODEL, tiesFor, type TailorInput, type TailorSteps } from '../_shared/resume-writer.ts'
import { pageCounter } from '../_shared/pdf/layout.ts'
import { captureUsage } from '../_shared/posthog.ts'
import { wantsHeadings, wantsToolTies, withOlderFields } from '../_shared/resume-fields.ts'
import { MAX_BODY_BYTES, MAX_SUPPLEMENTAL, readJob, text } from '../_shared/job-input.ts'
import { readBody } from '../_shared/read-body.ts'
import { readResumeId, resumeMissing, whichResume } from '../_shared/resume-row.ts'
import { HEARTBEAT_MS } from '../_shared/heartbeat-json.ts'
import { reportAs, reportError, serveHosted } from '../_shared/sentry.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SUPABASE_SECRET_KEY = Deno.env.get('SERVICE_KEY')!
const ANTHROPIC_API_KEY = Deno.env.get('ANTHROPIC_API_KEY')!
const PRO_TEMPLATES: unknown[] = ['modern', 'compact', 'minimal']

declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void }

type Effort = 'low' | 'medium' | 'high'

async function askClaude(prompt: string, signal: AbortSignal, effort: Effort, model: string): Promise<string> {
  const res = await fetch(ANTHROPIC_MESSAGES_URL, {
    signal,
    method: 'POST',
    headers: {
      'x-api-key': ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
      ...SONNET_BETA_HEADER,
    },
    body: JSON.stringify({ ...SONNET_FIELDS, model, output_config: { effort }, max_tokens: SONNET_MAX_TOKENS, messages: [{ role: 'user', content: prompt }] }),
  })
  if (!res.ok) throw new Error(`resume check ${res.status}`)
  const data = await res.json() as { content: Array<{ type: string; text: string }> }
  return data.content.find((b) => b.type === 'text')?.text ?? ''
}

serveHosted('tailor', async (req) => {
  const cors = handleCors(req)
  if (cors) return cors

  const steps: Record<string, number> = {}
  let lapAt = Date.now()
  let outputTokens: number | undefined
  let reparsed = false
  const lap = (step: string) => {
    if (gone.aborted) return
    steps[step] = Date.now() - lapAt
    lapAt = Date.now()
  }

  const token = req.headers.get('Authorization')?.replace('Bearer ', '')
  if (!token) return json({ error: 'Unauthorized' }, 401)

  const supabase = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY)

  const { data: { user }, error: authError } = await supabase.auth.getUser(token)
  if (authError || !user) return json({ error: 'Invalid token' }, 401)
  reportAs(user.id)

  const userId = user.id

  const { data: userData, error: userError } = await supabase
    .from('users')
    .select('tier')
    .eq('id', userId)
    .single()
  if (userError) reportError('Plan read', userError)
  const tier = userData?.tier ?? 'hosted_free'

  let rawJob: unknown
  let compact = false
  let supplemental: string | undefined
  let includeSummary = true
  let previous: Record<string, unknown> | undefined
  let localId: string | undefined
  let layout: 'yours' | 'cover-me' = 'cover-me'
  let fellBack = false
  // Sent for a Word design with no line of its own for the title, which prints the resume's own (#608).
  let keepHeadline = false
  let sourceHash: string | undefined
  let template: string | undefined
  let accent: string | undefined
  let resumeId: string | undefined | null
  try {
    const raw = await readBody(req, MAX_BODY_BYTES)
    if (raw === null) return json({ error: 'Request too large' }, 413)
    const body = JSON.parse(raw)
    rawJob = body.job
    resumeId = readResumeId(body.resumeId)
    compact = !!body.compact
    supplemental = text(body.supplemental, MAX_SUPPLEMENTAL).trim()
    includeSummary = body.includeSummary !== false
    previous = isObject(body.previous) ? body.previous : undefined
    if (previous && JSON.stringify(previous).length > MAX_RESUME_JSON) return json({ error: 'Invalid request body' }, 400)
    // Not resume content for the model to revise (#131, #119, #401).
    if (previous) {
      const { sourceHash: _h, designFellBack: _f, source: _s, template: _t, accent: _a, ...rest } = previous
      previous = rest
    }
    localId = isUuid(body.localId) ? body.localId : undefined
    layout = body.layout === 'yours' ? 'yours' : 'cover-me'
    fellBack = body.fellBack === true
    keepHeadline = layout === 'yours' && !fellBack && body.keepHeadline === true
    if (layout === 'yours' && !fellBack && typeof body.sourceHash === 'string' && /^[0-9a-f]{64}$/.test(body.sourceHash)) sourceHash = body.sourceHash
    // The PDF template and accent the user last picked, a Pro feature (#119).
    if (tier === 'hosted_pro' && PRO_TEMPLATES.includes(body.template)) template = body.template
    if (tier === 'hosted_pro' && typeof body.accent === 'string' && /^#[0-9a-f]{6}$/i.test(body.accent)) accent = body.accent
  } catch {
    return json({ error: 'Invalid request body' }, 400)
  }

  const job = readJob(rawJob)
  if (!job) return json({ error: 'Missing job title or description' }, 400)
  if (resumeId === null) return json({ error: 'Invalid resumeId' }, 400)

  const { data: resumeRow, error: resumeError } = await supabase
    .from('resumes')
    .select('id, text_encrypted, structured_encrypted, filename, uploaded_at, updated_at')
    .eq('user_id', userId)
    .eq(...whichResume(resumeId))
    .maybeSingle()

  if (resumeError) reportError('Resume read', resumeError)
  if (!resumeRow) return resumeMissing(resumeId)

  // Charged after validation so a bad request never costs a generation: https://github.com/TheLinc/cover-me/commit/fd2604ac6168a5d6dac44232e2fd5c377d004395
  const today = new Date().toISOString().split('T')[0]
  const consumed = await consumeGeneration(supabase, userId)
  if (!consumed.ok) return json(consumed.body, consumed.status)
  let charged = true
  // Only a failed call is refunded: an empty, refused or broken reply still
  // costs the generation (#358).
  let replied = false
  // A hang-up is the user's Cancel (#482). It isn't refunded, or dropping the connection is a free run (#10).
  const hangUp = new AbortController()
  const gone = hangUp.signal
  // The resume still goes out when a check fails, so nothing else reports it (#184).
  const ask = (effort: Effort, model: string = TAILOR_MODEL) => (prompt: string) => askClaude(prompt, gone, effort, model).catch((err) => {
    reportError('Resume check', err)
    throw err
  })
  // These run beside the writing, so each keeps its own time instead of a lap (#557).
  const timed = <T>(step: string, work: Promise<T>): Promise<T> => {
    const from = Date.now()
    return work.finally(() => { if (!gone.aborted) steps[step] = Date.now() - from })
  }

  const refund = async () => {
    if (!charged || gone.aborted) return
    charged = false
    const { error } = await supabase.rpc('decrement_rate_limit', { p_user_id: userId, p_date: today })
    if (error) reportError('Refund', error)
  }

  // Logs the resume and prompt, so local/staging only: https://github.com/TheLinc/cover-me/commit/9f4ea308d03f2c9ca2a38a38b6e1aeb9b0305051
  const DEBUG = Deno.env.get('DEBUG_MODE') === 'true'

  let input!: TailorInput<ParsedResume>
  let beside: Pick<TailorSteps, 'match' | 'ties'> = {}
  let upstream!: ReadableStream<Uint8Array>

  // Streaming clients run this inside the stream: an uncached parse can take 31 s and Chrome
  // stops a service worker after 30 s of silence. https://github.com/TheLinc/cover-me/commit/097eb05bc5bbb157c7e8730f6f305e5fa73bb889
  const prepare = async (): Promise<{ error: string; status: number } | null> => {
    // resume/index.ts usually parses ahead, so this is the fallback. A cache without
    // otherSections (#54), sectionOrder (#165) or linksKept (#238) is parsed again once.
    let cached: ParsedResume | null = null
    const resumeText = await decrypt(resumeRow.text_encrypted).catch((err) => {
      reportError('Resume decrypt', err)
      return null
    })
    if (resumeRow.structured_encrypted) {
      try {
        const decoded = JSON.parse(await decrypt(resumeRow.structured_encrypted))
        if (isValidParsedResume(decoded)) cached = decoded
      } catch {
        cached = null
      }
    }
    let structured: ParsedResume | null = isCurrentParse(cached) ? cached : null
    lap('setup')
    if (!structured) {
      reparsed = true
      if (resumeText === null) {
        await refund()
        return { error: 'Failed to read resume. Please re-upload.', status: 500 }
      }
      try {
        structured = upgradedParse(cached, await parseResumeStructure(resumeText, ANTHROPIC_API_KEY, gone))
      } catch (err) {
        reportError('Resume parse', err)
        // A cache from before #165 or #238 still tailors.
        if (!Array.isArray(cached?.otherSections)) {
          if (!(err instanceof ParseReplyError)) await refund()
          return { error: 'Could not process your resume. Please try again.', status: 502 }
        }
        structured = cached
      }
      // Best-effort: a failed write means a re-parse next time (https://github.com/TheLinc/cover-me/commit/d7700ca5cc272c75785b90971b63a366f3d35016).
      try {
        const structured_encrypted = await encrypt(JSON.stringify(structured))
        // Only if the resume text wasn't replaced meanwhile: https://github.com/TheLinc/cover-me/commit/7684e73cf9a3cced3d7fa9072d4e263d9771590c
        const { error } = await supabase.from('resumes').update({ structured_encrypted })
          .eq('user_id', userId).like('text_encrypted', sameCiphertext(resumeRow.text_encrypted))
        if (error) throw error
      } catch (err) {
        reportError('Parsed resume save', err)
      }
      lap('parse')
    }

    // linksKept and parseVersion only mark the stored parse as current (#238, #401).
    const { linksKept: _k, parseVersion: _v, ...parsed } = structured
    input = { job, resumeText: resumeText ?? '', upload: parsed, supplemental, previous, compact, includeSummary, ownDesign: layout === 'yours' && !fellBack, keepHeadline, mayHide: wantsHeadings(req), template }
    const prompt = buildPrompt(input)

    if (DEBUG) {
      console.log('[CoverMe debug] job:', JSON.stringify(job))
      console.log('[CoverMe debug] flags:', JSON.stringify({ compact, includeSummary, hasSupplemental: !!supplemental, hasPrevious: !!previous }))
      console.log('[CoverMe debug] structured resume (input to model):\n', JSON.stringify(parsed))
      console.log('[CoverMe debug] full prompt sent to model:\n', prompt)
    }

    let claudeRes: Response
    try {
      claudeRes = await fetch(ANTHROPIC_MESSAGES_URL, {
        signal: gone,
        method: 'POST',
        headers: {
          'x-api-key': ANTHROPIC_API_KEY,
          'anthropic-version': '2023-06-01',
          'content-type': 'application/json',
          'anthropic-beta': `${SONNET_BETA_HEADER['anthropic-beta']},thinking-display-titles-2026-12-01`,
        },
        body: JSON.stringify({
          ...SONNET_FIELDS,
          model: TAILOR_MODEL,
          output_config: { effort: TAILOR_EFFORT },
          // Sonnet 5.6 sends a summary only once it has finished thinking, so the popup sat still; titles stream (#91, https://platform.claude.com/docs/en/build-with-claude/thinking/titles).
          thinking: { type: 'adaptive', display: 'titles' },
          max_tokens: SONNET_MAX_TOKENS,
          stream: true,
          messages: [{ role: 'user', content: prompt }],
        }),
      })
    } catch (err) {
      // A dropped connection throws instead of returning a 5xx: https://github.com/TheLinc/cover-me/commit/f8ea13f486e111d019e4c29819313c93255c7d68
      reportError('Claude connection', err)
      await refund()
      return { error: 'AI generation failed. Please try again.', status: 502 }
    }

    if (!claudeRes.ok || !claudeRes.body) {
      reportError('Claude', await claudeRes.text())
      await refund()
      return { error: 'AI generation failed. Please try again.', status: 502 }
    }

    upstream = claudeRes.body
    const match: Promise<KeywordMatch | undefined> = timed('match', matchKeywords(input, ask(MATCH_EFFORT)))
    // Tool ties were tuned on this model and effort (#455).
    beside = { match, ties: wantsToolTies(req) ? timed('ties', tiesFor(input, match, ask('high', SONNET_MODEL))) : undefined }
    lap('request')
    return null
  }

  // Thinking text can quote the resume, so never log it: https://github.com/TheLinc/cover-me/commit/4d723e8424415890ecc6cec495bf0253801dca4f
  const readUpstream = async (onDelta?: (text: string) => void, onThinking?: (text: string) => void): Promise<string> => {
    const reader = upstream.getReader()
    const decoder = new TextDecoder()
    let lineBuf = ''
    let raw = ''
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      lineBuf += decoder.decode(value, { stream: true })
      const lines = lineBuf.split('\n')
      lineBuf = lines.pop() ?? ''
      for (const line of lines) {
        if (!line.startsWith('data:')) continue
        const payload = line.slice(5).trim()
        if (!payload) continue
        let ev: Record<string, unknown>
        try {
          ev = JSON.parse(payload) as Record<string, unknown>
        } catch {
          continue
        }
        if (ev.type === 'message_stop') replied = true
        if (ev.type === 'message_delta') outputTokens = (ev.usage as { output_tokens?: number } | undefined)?.output_tokens
        if (ev.type === 'error') {
          const e = ev.error as { message?: string } | undefined
          throw new Error(e?.message ?? 'stream error')
        }
        if (ev.type === 'content_block_delta') {
          const delta = ev.delta as { type?: string; text?: string; thinking?: string } | undefined
          if (delta?.type === 'text_delta' && delta.text) {
            replied = true
            raw += delta.text
            onDelta?.(delta.text)
          } else if (delta?.type === 'thinking_delta' && delta.thinking) {
            onThinking?.(delta.thinking)
          }
        }
      }
    }
    lap('tailor')
    return raw
  }

  const assemble = async (raw: string): Promise<{ resume: Record<string, unknown>; savedId?: string; jobId?: string }> => {
    if (DEBUG) console.log('[CoverMe debug] raw model response:\n', raw)

    const { resume, report } = await finishTailored(input, raw, { ask: ask(CHECK_EFFORT), pages: pageCounter(), ...beside })
    lap('check')
    // Counts only: the report holds resume text (#58).
    console.log('[CoverMe] resume check:', JSON.stringify({ checkFailed: report.checkFailed, fixed: report.fixed.length, reverted: report.reverted.length, removed: report.removed.length, restored: report.restored.length, scored: resume.atsScore !== undefined }))
    if (sourceHash) resume.sourceHash = sourceHash
    if (template) resume.template = template
    if (accent) resume.accent = accent

    // Every extension build so far joins the standing "Candidate context" box into supplemental, so hasContext isn't only context added for this run (#168).
    EdgeRuntime.waitUntil(captureUsage(supabase, 'tailor_run', userId, {
      compact, includeSummary, layout, fellBack, regenerate: !!previous, hasContext: !!supplemental,
    }))
    gone.throwIfAborted()

    // Saved under the extension's local ID (1.2.0 sends none) so a later history upload can't duplicate it: https://github.com/TheLinc/cover-me/commit/815c3d8699cc3279f2773f23ff2e817e2f29f1a6
    let jobAppId: string | undefined
    try {
      jobAppId = await findOrCreateJobApplication(supabase, userId, job)
    } catch (err) {
      reportError('Job application save', err)
    }
    let savedId: string | undefined
    if (tier === 'hosted_pro' && jobAppId) {
      try {
        const row = {
          user_id: userId,
          job_application_id: jobAppId,
          // On the saved copy only: the extension stamps its own, with the file id only it knows (#401).
          resume_json_encrypted: await encrypt(JSON.stringify({ ...resume, source: { filename: resumeRow.filename ?? 'resume', uploadedAt: resumeRow.uploaded_at ?? resumeRow.updated_at, resumeId: resumeRow.id } })),
          ats_score: resume.atsScore ?? null,
          ats_gaps: resume.atsGaps ?? null,
          source_hash: sourceHash ?? null,
        }
        const table = supabase.from('tailored_resumes')
        // An upsert that hits an existing ID returns no row: https://github.com/TheLinc/cover-me/commit/815c3d8699cc3279f2773f23ff2e817e2f29f1a6
        const { data, error } = await (localId
          ? table.upsert({ ...row, id: localId }, { onConflict: 'id', ignoreDuplicates: true })
          : table.insert(row)
        ).select('id')
        if (error) throw error
        savedId = data?.[0]?.id
      } catch (err) {
        reportError('Tailored resume save', err)
      }
    }

    lap('save')
    return { resume, savedId, jobId: jobAppId }
  }

  // Extensions from before streaming expect plain JSON; store updates take days: https://github.com/TheLinc/cover-me/commit/d7700ca5cc272c75785b90971b63a366f3d35016
  const wantsStream = (req.headers.get('accept') ?? '').includes('application/x-ndjson')
  // Slow runs are the ones users cancel, so a failed or cancelled run logs the steps it reached (#557).
  let finished = false
  const logSteps = () => console.log('[CoverMe] tailor step ms:', JSON.stringify({ ...steps, ...(finished ? {} : { unfinished: Date.now() - lapAt }), finished, cancelled: gone.aborted, reparsed, outputTokens, pro: tier === 'hosted_pro', compact, revision: !!previous }))
  if (!wantsStream) {
    try {
      const failed = await prepare()
      if (failed) return json({ error: failed.error }, failed.status)
      const { resume, savedId, jobId } = await assemble(await readUpstream())
      finished = true
      return json({ resume: withOlderFields(resume, req), savedId, jobId })
    } catch (err) {
      reportError('Tailor', err)
      if (!replied) await refund()
      return json({ error: 'AI generation failed. Please try again.' }, 502)
    } finally {
      logSteps()
    }
  }

  // Streaming keeps the connection alive on slow generations: https://github.com/TheLinc/cover-me/commit/d7700ca5cc272c75785b90971b63a366f3d35016
  const encoder = new TextEncoder()
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const ifConnected = (op: () => void) => {
        try {
          op()
        } catch {
          // A failed write to a client that hung up isn't a failed call, so it must not
          // reach the catch below: https://github.com/TheLinc/cover-me/commit/7e65844a93cc84483f003ed635004797af3da478
        }
      }
      const send = (obj: unknown) => ifConnected(() => controller.enqueue(encoder.encode(JSON.stringify(obj) + '\n')))
      // Blank lines (clients skip them) send the headers at once and keep the connection from
      // sitting silent while the resume is parsed: https://github.com/TheLinc/cover-me/commit/097eb05bc5bbb157c7e8730f6f305e5fa73bb889
      const heartbeat = () => ifConnected(() => controller.enqueue(encoder.encode('\n')))
      heartbeat()
      const beat = setInterval(heartbeat, HEARTBEAT_MS)
      try {
        const failed = await prepare()
        if (failed) {
          send({ type: 'error', error: failed.error })
          return
        }
        send({ type: 'start', roles: input.upload.experience.length })
        // The 1.3.1 store build skips the newer 'thinking' event: https://github.com/TheLinc/cover-me/commit/4d723e8424415890ecc6cec495bf0253801dca4f
        const raw = await readUpstream((text) => send({ type: 'delta', text }), (text) => send({ type: 'thinking', text }))
        // The writing never holds this key; every version's progress label moves to its last step on it (#653).
        send({ type: 'delta', text: '"keywordMatch"' })
        const { resume, savedId, jobId } = await assemble(raw)
        finished = true
        send({ type: 'done', resume: withOlderFields(resume, req), savedId, jobId })
      } catch (err) {
        reportError('Tailor', err)
        if (!replied) await refund()
        send({ type: 'error', error: 'AI generation failed. Please try again.' })
      } finally {
        clearInterval(beat)
        logSteps()
        ifConnected(() => controller.close())
      }
    },
    cancel() {
      hangUp.abort()
    },
  })

  return new Response(stream, {
    headers: { ...corsHeaders, 'Content-Type': 'application/x-ndjson' },
  })
})
