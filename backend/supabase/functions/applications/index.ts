import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { handleCors, json } from '../_shared/cors.ts'
import { addJob, parseNewJob } from '../_shared/add-job.ts'
import { checkIn, parseCheckIn } from '../_shared/check-in.ts'
import { decrypt, encrypt } from '../_shared/encrypt.ts'
import { findOrCreateJobApplication } from '../_shared/job-application.ts'
import { pruneFiles } from '../_shared/resume-row.ts'
import { isObject, isUuid, MAX_RESUME_JSON, MAX_UPLOAD_BYTES, parseUpload, resumeColumns } from '../_shared/history-upload.ts'
import { readBody } from '../_shared/read-body.ts'
import { withOlderFields } from '../_shared/resume-fields.ts'
import { isClosedReason, isStage, likeContains, parseSearch, type ClosedReason, type Stage } from '../_shared/application-search.ts'
import { captureUsage } from '../_shared/posthog.ts'
import { reportAs, reportError, serveHosted } from '../_shared/sentry.ts'

declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void }

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SUPABASE_SECRET_KEY = Deno.env.get('SERVICE_KEY')!
const MAX_NEW_JOB_BYTES = 80_000
const MAX_CHECK_IN_BYTES = 16_000
const USE_KINDS = ['letter', 'resume']
const USE_ACTIONS = ['copy', 'pdf', 'word', 'edit']
const USE_CHANGED = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100]
const RATING_ASK_ACTIONS = ['shown', 'rate', 'feedback', 'dismiss']

const FULL_SELECT = `
  id, title, company, url, logo, created_at, applied_at, stage, stage_changed_at, closed_reason,
  cover_letters(id, letter_encrypted, created_at),
  tailored_resumes(id, resume_json_encrypted, created_at, source_hash)
`
const SUMMARY_SELECT = `
  id, title, company, url, logo, created_at, applied_at, stage, stage_changed_at, closed_reason, description_saved_at,
  cover_letters(id, created_at),
  tailored_resumes(id, created_at, ats_score, ats_gaps, edited_at)
`

type Row = {
  id: string
  title: string | null
  company: string | null
  url: string | null
  logo: string | null
  created_at: string
  applied_at: string | null
  stage: Stage
  stage_changed_at: string | null
  closed_reason: ClosedReason | null
  description_saved_at?: string | null
  cover_letters: Record<string, unknown>[] | null
  tailored_resumes: Record<string, unknown>[] | null
}

const newestFirst = (a: { createdAt: string }, b: { createdAt: string }) => b.createdAt.localeCompare(a.createdAt)

const base = (row: Row) => ({
  id: row.id,
  title: row.title ?? '',
  company: row.company ?? '',
  url: row.url ?? '',
  logo: row.logo ?? undefined,
  createdAt: row.created_at,
  appliedAt: row.applied_at,
  stage: row.stage,
  stageChangedAt: row.stage_changed_at,
  closedReason: row.closed_reason,
})

// files: the hashes of the Word files the account keeps (#131). A resume
// tailored in one of them is marked design: true, so the dashboard offers the
// download in the user's own design.
async function fullApplication(row: Row, req: Request, files = new Set<string>()) {
  const coverLetters = []
  for (const cl of row.cover_letters ?? []) {
    try {
      coverLetters.push({ id: cl.id as string, letter: await decrypt(cl.letter_encrypted as string), createdAt: cl.created_at as string })
    } catch { continue }
  }
  const tailoredResumes = []
  for (const tr of row.tailored_resumes ?? []) {
    try {
      tailoredResumes.push({
        id: tr.id as string,
        resume: withOlderFields(JSON.parse(await decrypt(tr.resume_json_encrypted as string)), req),
        createdAt: tr.created_at as string,
        ...(files.has(tr.source_hash as string) ? { design: true } : {}),
      })
    } catch { continue }
  }
  return { ...base(row), coverLetters: coverLetters.sort(newestFirst), tailoredResumes: tailoredResumes.sort(newestFirst) }
}

function summaryApplication(row: Row) {
  return {
    ...base(row),
    postingSavedAt: row.description_saved_at ?? undefined,
    coverLetters: (row.cover_letters ?? [])
      .map((cl) => ({ id: cl.id as string, createdAt: cl.created_at as string }))
      .sort(newestFirst),
    tailoredResumes: (row.tailored_resumes ?? [])
      .map((tr) => ({
        id: tr.id as string,
        createdAt: tr.created_at as string,
        atsScore: (tr.ats_score as number | null) ?? null,
        atsGaps: (tr.ats_gaps as string[] | null) ?? null,
        editedAt: (tr.edited_at as string | null) ?? null,
      }))
      .sort(newestFirst),
  }
}

serveHosted('applications', async (req) => {
  const cors = handleCors(req)
  if (cors) return cors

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

  // The full list is Pro only (#101). A free account can read the summaries, on the dashboard
  // and in the extension, which checks them for deleted jobs (#682).
  const isPro = userData?.tier === 'hosted_pro'
  const proOnly = () => json({ error: 'Application history requires a Pro subscription.' }, 403)

  const params = new URL(req.url).searchParams
  const appId = params.get('id')

  if (req.method === 'GET') {
    const fileHash = params.get('file')
    if (fileHash !== null) {
      if (!isPro) return proOnly()
      if (!/^[0-9a-f]{64}$/.test(fileHash)) return json({ error: 'Invalid file' }, 400)
      const { data: file, error: fileError } = await supabase.from('resume_files')
        .select('docx_encrypted, structured_encrypted')
        .eq('user_id', userId).eq('hash', fileHash).maybeSingle()
      if (fileError) {
        reportError('Word file read', fileError)
        return json({ error: 'Failed to read file' }, 500)
      }
      if (!file?.structured_encrypted) return json({ error: 'Not found' }, 404)
      try {
        return json({ docx: await decrypt(file.docx_encrypted), structured: withOlderFields(JSON.parse(await decrypt(file.structured_encrypted)), req) })
      } catch {
        return json({ error: 'Failed to read file' }, 500)
      }
    }

    const detailId = params.get('detail')
    if (detailId !== null) {
      if (!isPro) return proOnly()
      if (!isUuid(detailId)) return json({ error: 'Invalid id' }, 400)
      const { data: row, error } = await supabase
        .from('job_applications')
        .select(FULL_SELECT)
        .eq('id', detailId)
        .eq('user_id', userId)
        .eq('cover_letters.user_id', userId)
        .eq('tailored_resumes.user_id', userId)
        .maybeSingle()
      if (error) return json({ error: 'Failed to fetch application' }, 500)
      if (!row) return json({ error: 'Not found' }, 404)
      const { data: files, error: filesError } = await supabase.from('resume_files').select('hash')
        .eq('user_id', userId).not('structured_encrypted', 'is', null)
      if (filesError) {
        reportError('Word files read', filesError)
        return json({ error: 'Failed to fetch application' }, 500)
      }
      return json({ application: await fullApplication(row as unknown as Row, req, new Set((files ?? []).map((f) => f.hash as string))) })
    }

    const postingId = params.get('posting')
    if (postingId !== null) {
      if (!isUuid(postingId)) return json({ error: 'Invalid id' }, 400)
      const { data: row, error } = await supabase
        .from('job_applications')
        .select('description_encrypted')
        .eq('id', postingId)
        .eq('user_id', userId)
        .maybeSingle()
      if (error) {
        reportError('Posting read', error)
        return json({ error: 'Failed to read posting' }, 500)
      }
      if (!row?.description_encrypted) return json({ error: 'Not found' }, 404)
      return json({ posting: await decrypt(row.description_encrypted) })
    }

    const search = parseSearch(params)
    if ('error' in search) return json({ error: search.error }, 400)
    if (!search.summary && !isPro) return proOnly()

    let query = supabase
      .from('job_applications')
      .select(search.summary ? SUMMARY_SELECT : FULL_SELECT)
      .eq('user_id', userId)
      .eq('cover_letters.user_id', userId)
      .eq('tailored_resumes.user_id', userId)
    for (const term of search.terms) query = query.ilike('search_text', likeContains(term))
    if (search.from) query = query.or(`applied_at.gte.${search.from},and(applied_at.is.null,created_at.gte.${search.from})`)
    if (search.to) query = query.or(`applied_at.lt.${search.to},and(applied_at.is.null,created_at.lt.${search.to})`)
    if (search.stages.length > 0) query = query.in('stage', search.stages)
    // The full list is the extension's history, which lists documents. A job
    // with none here would sit there empty, or beside the browser's copy of the
    // same letter (#101).
    if (!search.summary) query = query.or('cover_letters.not.is.null,tailored_resumes.not.is.null')
    // ponytail: created_at alone as the cursor (to the microsecond). Two of one user's applications
    // in the same microsecond would page past one; use (created_at, id) if seen.
    if (search.before) query = query.lt('created_at', search.before)

    const { data: found, error } = await query
      .order('created_at', { ascending: false })
      .limit(search.limit + 1)

    if (error) return json({ error: 'Failed to fetch applications' }, 500)
    const hasMore = (found?.length ?? 0) > search.limit
    const rows = ((found ?? []) as unknown as Row[]).slice(0, search.limit)
    const applications = search.summary ? rows.map(summaryApplication) : await Promise.all(rows.map((r) => fullApplication(r, req)))
    return json({ applications, hasMore })
  }

  // PATCH ?resume=: the extension's editor tab or its popup overwrites one of
  // the caller's tailored resumes (#118, #119). The ATS score stays from before
  // the edit, less any added tool tie removed since (#455); the gaps come as the editor left them, and edited_at drives the
  // "Scored before your edits" label.
  const resumeId = params.get('resume')
  if (req.method === 'PATCH' && resumeId !== null) {
    if (!isPro) return proOnly()
    if (!isUuid(resumeId)) return json({ error: 'Invalid id' }, 400)
    // Bytes, while MAX_RESUME_JSON counts characters: up to 4 bytes each in
    // UTF-8, plus room for the {"resume": ...} around it (#118).
    const raw = await readBody(req, MAX_RESUME_JSON * 4 + 1024)
    if (raw === null) return json({ error: 'Request too large' }, 400)
    let resume: unknown
    try {
      resume = (JSON.parse(raw) as { resume?: unknown } | null)?.resume
    } catch {
      return json({ error: 'Invalid request body' }, 400)
    }
    if (!isObject(resume) || JSON.stringify(resume).length > MAX_RESUME_JSON) return json({ error: 'Invalid resume' }, 400)
    const { data, error } = await supabase
      .from('tailored_resumes')
      .update({
        resume_json_encrypted: await encrypt(JSON.stringify(resume)),
        ...resumeColumns(resume),
        // A template picked on an unedited resume changes no text, so the score still holds (#119).
        ...(typeof resume.editedAt === 'string' ? { edited_at: new Date().toISOString() } : {}),
      })
      .eq('id', resumeId)
      .eq('user_id', userId)
      .select('edited_at')
      .maybeSingle()
    if (error) return json({ error: 'Failed to update resume' }, 500)
    if (!data) return json({ error: 'Not found' }, 404)
    return json({ editedAt: data.edited_at })
  }

  if (req.method === 'PATCH') {
    if (!isUuid(appId)) return json({ error: 'Invalid id' }, 400)
    const raw = await readBody(req, 1024)
    if (raw === null) return json({ error: 'Request too large' }, 400)
    let body: unknown
    try {
      body = JSON.parse(raw)
    } catch {
      return json({ error: 'Invalid request body' }, 400)
    }
    const { stage, closedReason = null } = (body ?? {}) as { stage?: unknown; closedReason?: unknown }
    if (!isStage(stage)) return json({ error: 'Invalid request body' }, 400)
    if (closedReason !== null && (stage !== 'closed' || !isClosedReason(closedReason))) return json({ error: 'Invalid reason' }, 400)
    const { data, error } = await supabase
      .from('job_applications')
      .update({ stage, closed_reason: closedReason, stage_changed_at: new Date().toISOString() })
      .eq('id', appId)
      .eq('user_id', userId)
      .select('stage, stage_changed_at, closed_reason')
      .maybeSingle()
    if (error) return json({ error: 'Failed to update application' }, 500)
    if (!data) return json({ error: 'Not found' }, 404)
    return json({ stage: data.stage, stageChangedAt: data.stage_changed_at, closedReason: data.closed_reason })
  }

  // Only fixed values reach PostHog, as the privacy policy promises (#462).
  if (req.method === 'POST' && params.get('use') !== null) {
    let use: unknown
    try {
      use = JSON.parse(await readBody(req, 200) ?? '')
    } catch {
      return json({ error: 'Invalid request body' }, 400)
    }
    if (isObject(use) && use.kind === 'rating') {
      if (!RATING_ASK_ACTIONS.includes(use.action as string) || Object.keys(use).some((k) => !['kind', 'action'].includes(k))) {
        return json({ error: 'Invalid use' }, 400)
      }
      EdgeRuntime.waitUntil(captureUsage(supabase, 'rating_ask', userId, { action: use.action }))
      return json({ ok: true })
    }
    if (
      !isObject(use) || !USE_KINDS.includes(use.kind as string) || !USE_ACTIONS.includes(use.action as string) ||
      Object.keys(use).some((k) => !['kind', 'action', 'changed'].includes(k)) ||
      ('changed' in use && (use.kind !== 'letter' || !USE_CHANGED.includes(use.changed as number)))
    ) {
      return json({ error: 'Invalid use' }, 400)
    }
    EdgeRuntime.waitUntil(captureUsage(supabase, 'output_used', userId, { kind: use.kind, action: use.action, ...('changed' in use && { changed: use.changed }) }))
    return json({ ok: true })
  }

  if (req.method === 'POST' && params.get('checkin') !== null) {
    let answered: ReturnType<typeof parseCheckIn>
    try {
      answered = parseCheckIn(JSON.parse(await readBody(req, MAX_CHECK_IN_BYTES) ?? ''))
    } catch {
      return json({ error: 'Invalid request body' }, 400)
    }
    if (!answered) return json({ error: 'Invalid check-in' }, 400)
    try {
      const { answer, undo } = answered
      const result = await checkIn(supabase, userId, answered)
      if (!result) return json({ error: 'Not found' }, 404)
      if (answer) EdgeRuntime.waitUntil(captureUsage(supabase, 'checkin_answered', userId, { answer, ...(undo && { undo }) }))
      return json(result)
    } catch (error) {
      reportError('Check-in', error)
      return json({ error: 'Failed to save the answer' }, 500)
    }
  }

  if (req.method === 'POST' && params.get('add') !== null) {
    let job: ReturnType<typeof parseNewJob>
    try {
      job = parseNewJob(JSON.parse(await readBody(req, MAX_NEW_JOB_BYTES) ?? ''))
    } catch {
      return json({ error: 'Invalid request body' }, 400)
    }
    if ('error' in job) return json({ error: job.error }, 400)
    try {
      const { status, body } = await addJob(supabase, userId, job)
      return json(body, status)
    } catch (error) {
      reportError('Add a job', error)
      return json({ error: 'Failed to add the job' }, 500)
    }
  }

  if (req.method === 'POST') {
    if (!isPro) return proOnly()
    const raw = await readBody(req, MAX_UPLOAD_BYTES)
    if (raw === null) return json({ error: 'Request too large' }, 400)
    let upload: ReturnType<typeof parseUpload>
    try {
      upload = parseUpload(JSON.parse(raw))
    } catch {
      return json({ error: 'Invalid request body' }, 400)
    }
    if ('error' in upload) return json({ error: upload.error }, 400)

    const failed: string[] = []
    let failure: unknown
    if (!upload.check && upload.entries.length > 0) {
      // IDs that already exist, in any account, are skipped before a job
      // application is made for them: one that belongs to someone else must
      // not leave an empty application in this account (#24).
      const existing = async (table: 'cover_letters' | 'tailored_resumes', ids: string[]) =>
        ids.length === 0 ? { data: [] as { id: string }[], error: null } : await supabase.from(table).select('id').in('id', ids)
      const [letterRows, tailoredRows] = await Promise.all([
        existing('cover_letters', upload.letterIds),
        existing('tailored_resumes', upload.tailoredIds),
      ])
      if (letterRows.error || tailoredRows.error) return json({ error: 'Failed to save applications' }, 500)
      const taken = new Set([...(letterRows.data ?? []), ...(tailoredRows.data ?? [])].map((r) => r.id))

      // ponytail: one entry at a time, no rate limit. Pro only, capped at 70
      // entries and 1 MB, no AI calls. Two uploads at once can still duplicate
      // an application with no URL or one posting's two addresses, as letters and tailor can (#649).
      for (const e of upload.entries) {
        if (taken.has(e.id)) continue
        try {
          const jobApplicationId = await findOrCreateJobApplication(supabase, userId, e.job, e.createdAt)
          const row = { id: e.id, user_id: userId, job_application_id: jobApplicationId, created_at: e.createdAt }
          const { error } = e.kind === 'letter'
            ? await supabase.from('cover_letters').upsert(
              { ...row, letter_encrypted: await encrypt(e.letter) },
              { onConflict: 'id', ignoreDuplicates: true },
            )
            : await supabase.from('tailored_resumes').upsert(
              { ...row, resume_json_encrypted: await encrypt(JSON.stringify(e.resume)), ...resumeColumns(e.resume) },
              { onConflict: 'id', ignoreDuplicates: true },
            )
          if (error) throw error
        } catch (err) {
          failed.push(e.id)
          failure = err
        }
      }
      if (failure) reportError('History upload', failure)
    }

    // What this account holds now, read back so "saved" means saved (#24).
    const owned = async (table: 'cover_letters' | 'tailored_resumes', ids: string[]): Promise<string[] | null> => {
      if (ids.length === 0) return []
      const { data, error } = await supabase.from(table).select('id').eq('user_id', userId).in('id', ids)
      return error ? null : (data ?? []).map((r) => r.id as string)
    }
    const [letters, tailored] = await Promise.all([owned('cover_letters', upload.letterIds), owned('tailored_resumes', upload.tailoredIds)])
    if (!letters || !tailored) return json({ error: 'Failed to read applications' }, 500)
    return json({ letters, tailored, failed })
  }


  if (req.method === 'DELETE') {
    const letterId = params.get('letter')
    const [table, id] = letterId !== null ? ['cover_letters', letterId]
      : resumeId !== null ? ['tailored_resumes', resumeId]
      : ['job_applications', appId]
    if (!isUuid(id)) return json({ error: 'Invalid id' }, 400)

    const { data, error } = await supabase
      .from(table)
      .delete()
      .eq('id', id)
      .eq('user_id', userId)
      .select('id')

    if (error) return json({ error: 'Failed to delete it' }, 500)
    if (!data || data.length === 0) return json({ error: 'Not found' }, 404)
    await pruneFiles(supabase, userId)
    return json({ success: true })
  }

  return json({ error: 'Method not allowed' }, 405)
})
