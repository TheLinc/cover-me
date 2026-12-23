import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0'
import { handleCors, json } from '../_shared/cors.ts'
import { heartbeatJson } from '../_shared/heartbeat-json.ts'
import { decrypt, encrypt, sameCiphertext } from '../_shared/encrypt.ts'
import { hasSectionOrder, isCurrentParse, isValidParsedResume, parseResumeStructure, type ParsedResume, upgradedParse, withChosenOrder } from '../_shared/resume-parse.ts'
import { readBody } from '../_shared/read-body.ts'
import { captureUsage } from '../_shared/posthog.ts'
import { withOlderFields } from '../_shared/resume-fields.ts'
import { pruneFiles, readResumeId, whichResume } from '../_shared/resume-row.ts'
import { reportAs, reportError, serveHosted } from '../_shared/sentry.ts'

const SUPABASE_URL        = Deno.env.get('SUPABASE_URL')!
const SUPABASE_SECRET_KEY = Deno.env.get('SERVICE_KEY')!
const MAX_RESUME_BYTES    = 100_000
// A Pro account's Word file for "Your design" (#131): 2 MB, sent as base64.
const MAX_DOCX_BYTES      = 2 * 1024 * 1024
const MAX_DOCX_BODY       = Math.ceil(MAX_DOCX_BYTES / 3) * 4 + 1_000
const SHA256_HEX          = /^[0-9a-f]{64}$/
const MAX_PATCH_BYTES     = 10_000 // a section order and its extra sections' headings (#197)
const MAX_NAME            = 100
const ANTHROPIC_API_KEY   = Deno.env.get('ANTHROPIC_API_KEY')!
// Background parses per account. Uploads aren't charged like generations,
// so this bounds the Haiku calls one account can cause by re-uploading (or
// deleting and re-uploading). Past it, tailor parses on first use, as before (#26).
const PARSES_PER_MINUTE = 2
const PARSES_PER_DAY    = 10

declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void }

serveHosted('resume', async (req) => {
  const cors = handleCors(req)
  if (cors) return cors

  const token = req.headers.get('Authorization')?.replace('Bearer ', '')
  if (!token) return json({ error: 'Unauthorized' }, 401)

  const supabase = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY)

  const { data: { user }, error: authError } = await supabase.auth.getUser(token)
  if (authError || !user) return json({ error: 'Invalid token' }, 401)
  reportAs(user.id)

  const userId = user.id

  // Only the extension calls this, and every sign-in there fetches the resume,
  // so the account has the extension again: the follow-up email may go (#126).
  const { error: clearError } = await supabase.from('users').update({ extension_removed_at: null })
    .eq('id', userId).not('extension_removed_at', 'is', null)
  if (clearError) reportError('Clearing extension_removed_at', clearError)

  // GET — fetch the selected resume, or with ?all=1 every saved one, selected
  // first (#650). design_hash, for Pro: the Word file that goes with this text,
  // so the extension can restore it on another computer (#174).
  if (req.method === 'GET') {
    const wantsAll = new URL(req.url).searchParams.has('all')
    const rows = supabase
      .from('resumes')
      .select('id, text_encrypted, name_encrypted, filename, updated_at, design_hash, reader_version, uploaded_at, last_used_at, selected')
      .eq('user_id', userId)
    const { data, error } = await (wantsAll ? rows.order('selected', { ascending: false }).order('last_used_at', { ascending: false }) : rows.eq('selected', true))

    if (error) {
      reportError('Resume read', error)
      // An empty list would tell the extension the account's resumes were removed (#650).
      if (wantsAll) return json({ error: 'Failed to read resumes' }, 500)
    }
    if (!wantsAll && !data?.length) return json({ error: 'No resume found' }, 404)

    let pro = false
    if (data!.some((r) => r.design_hash)) {
      const { data: account, error: accountError } = await supabase.from('users').select('tier').eq('id', userId).single()
      if (accountError) reportError('Plan read', accountError)
      pro = account?.tier === 'hosted_pro'
    }
    try {
      const resumes = await Promise.all(data!.map(async ({ text_encrypted, name_encrypted, design_hash, ...r }) => ({
        ...r,
        text: await decrypt(text_encrypted),
        name: name_encrypted ? await decrypt(name_encrypted) : null,
        design_hash: pro && design_hash ? design_hash : undefined,
      })))
      return json(wantsAll ? { resumes } : resumes[0])
    } catch {
      return json({ error: 'Failed to decrypt resume' }, 500)
    }
  }

  // POST ?file=1: a Pro account's Word file, for the dashboard's download in
  // the user's own design. Kept with the parse it was checked against.
  // textHash: the SHA-256 of the resume text it was checked against, which says
  // which saved resume it goes with. When the account no longer has that text
  // (another computer), the file is refused: it would be kept with the wrong
  // parse and restored as the wrong design. Older extensions don't send it (#131, #650).
  if (req.method === 'POST' && new URL(req.url).searchParams.has('file')) {
    const { data: account, error: accountError } = await supabase.from('users').select('tier').eq('id', userId).single()
    if (accountError) reportError('Plan read', accountError)
    if (account?.tier !== 'hosted_pro') return json({ error: 'Keeping your Word file requires a Pro subscription.' }, 403)
    const raw = await readBody(req, MAX_DOCX_BODY)
    if (raw === null) return json({ error: 'Word file too large (max 2 MB)' }, 413)
    let hash: unknown, docx: unknown, textHash: unknown
    try {
      ({ hash, docx, textHash } = JSON.parse(raw))
    } catch {
      return json({ error: 'Invalid request body' }, 400)
    }
    if (typeof hash !== 'string' || !SHA256_HEX.test(hash)) return json({ error: 'Invalid hash' }, 400)
    if (typeof docx !== 'string' || !docx || !/^[A-Za-z0-9+/]+={0,2}$/.test(docx)) return json({ error: 'Invalid file' }, 400)

    if (textHash !== undefined && (typeof textHash !== 'string' || !SHA256_HEX.test(textHash))) return json({ error: 'Invalid textHash' }, 400)

    const { data: rows, error: resumeError } = await supabase.from('resumes').select('id, text_encrypted, structured_encrypted').eq('user_id', userId).order('selected', { ascending: false })
    if (resumeError) {
      reportError('Resume read', resumeError)
      return json({ error: 'Failed to save Word file' }, 500)
    }
    let resumeRow = rows[0]
    if (textHash !== undefined) {
      const hashes = await Promise.all(rows.map((r) => decrypt(r.text_encrypted).then(sha256Hex, () => null)))
      resumeRow = rows[hashes.indexOf(textHash)]
      if (!resumeRow) return json({ error: "Your account has a different resume than this browser, so this Word file wasn't saved to it. Upload your .docx here again to use it with your account." }, 409)
    }
    let docx_encrypted: string
    try {
      docx_encrypted = await encrypt(docx)
    } catch {
      return json({ error: 'Encryption failed' }, 500)
    }
    // The file goes with the resume text it was checked against, unless new
    // text arrived meanwhile (#174). Named before it's stored, so a prune for
    // another resume can't take it in between (#650).
    if (resumeRow) {
      const { error: designError } = await supabase.from('resumes').update({ design_hash: hash })
        .eq('id', resumeRow.id).like('text_encrypted', sameCiphertext(resumeRow.text_encrypted))
      if (designError) return json({ error: 'Failed to save Word file' }, 500)
    }
    const { error } = await supabase.from('resume_files').upsert(
      { user_id: userId, hash, docx_encrypted, structured_encrypted: resumeRow?.structured_encrypted ?? null },
      { onConflict: 'user_id,hash' },
    )
    if (error) return json({ error: 'Failed to save Word file' }, 500)
    await pruneFiles(supabase, userId)
    return json({ success: true })
  }

  // POST — save a resume. id: the one to replace, or a new one to add (#650).
  // Without it (extensions up to 1.16) the selected one is replaced. The answer
  // carries the id it was saved under: a resume the account already has isn't
  // added twice. select: make it the selected one. parse: true waits for the parse and returns
  // it (the extension's check of a Word upload); otherwise it runs behind (#131).
  // reread: the extension read its stored file again with a newer reader. It
  // isn't an upload, and baseTextHash, the SHA-256 of the text it started
  // from, must still be the account's text, so a newer resume isn't lost (#401).
  if (req.method === 'POST') {
    const contentLength = parseInt(req.headers.get('content-length') ?? '0', 10)
    if (contentLength > MAX_RESUME_BYTES) {
      return json({ error: 'Resume text too large (max 100 KB)' }, 413)
    }

    let text: string, filename: string | undefined, wantParse = false
    let readerVersion: number | null = null, uploadedAt: string | null = null, reread = false, baseTextHash: unknown
    let id: string | undefined | null, name: string | null | undefined, select = false
    try {
      const body = await req.json()
      text = body.text
      filename = body.filename
      wantParse = body.parse === true
      if (Number.isInteger(body.readerVersion) && body.readerVersion >= 1 && body.readerVersion <= 999) readerVersion = body.readerVersion
      const at = typeof body.uploadedAt === 'string' ? Date.parse(body.uploadedAt) : NaN
      if (at > 0 && at <= Date.now() + 24 * 60 * 60 * 1000) uploadedAt = new Date(at).toISOString()
      reread = body.reread === true
      baseTextHash = body.baseTextHash
      id = readResumeId(body.id)
      name = readName(body.name)
      select = body.select === true
    } catch {
      return json({ error: 'Invalid request body' }, 400)
    }

    if (id === null) return json({ error: 'Invalid id' }, 400)
    if (!text || typeof text !== 'string') return json({ error: 'Missing text' }, 400)
    if (text.length > MAX_RESUME_BYTES) {
      return json({ error: 'Resume text too large (max 100 KB)' }, 413)
    }
    if (filename != null && typeof filename !== 'string') {
      return json({ error: 'Invalid filename' }, 400)
    }
    const safeFilename = filename?.replace(/[^\x20-\x7E]/g, '').slice(0, 255) ?? null
    if (reread && (typeof baseTextHash !== 'string' || !SHA256_HEX.test(baseTextHash))) return json({ error: 'Invalid baseTextHash' }, 400)

    const { data: rows, error: rowsError } = await supabase
      .from('resumes')
      .select('id, text_encrypted, structured_encrypted, reader_version, design_hash, selected')
      .eq('user_id', userId)
    if (rowsError) {
      reportError('Resume read', rowsError)
      return json({ error: 'Failed to save resume' }, 500)
    }
    // Unreadable text is treated as new (#26).
    const readText = (r: { text_encrypted: string }) => decrypt(r.text_encrypted).catch(() => null)
    let previous = rows.find((r) => id ? r.id === id : r.selected)
    let previousText = previous ? await readText(previous) : null
    if (id && !previous && !reread) {
      const at = (await Promise.all(rows.map(readText))).indexOf(text)
      if (at >= 0) [previous, previousText] = [rows[at], text]
    }
    const sameText = previousText === text
    // The same re-read sent again after it landed finds its own text (#401).
    if (reread && !sameText && (previousText === null || await sha256Hex(previousText) !== baseTextHash)) return json({ error: 'Resume changed' }, 409)
    const updated_at = new Date().toISOString()
    const higherVersion = readerVersion !== null && readerVersion > (previous?.reader_version ?? 0) ? { reader_version: readerVersion } : {}

    const named = name === undefined ? {} : { name_encrypted: name && await encrypt(name) }
    // An error leaves the pick marked unsent in the extension, which sends both again (#650).
    const failedPick = async (savedId: string): Promise<Response | null> => {
      if (!select) return null
      const { error } = await supabase.rpc('select_resume', { p_user_id: userId, p_id: savedId })
      return error && json({ error: 'Failed to select resume' }, 500)
    }

    // The same text again (a sign-in sync) leaves the stored text and its
    // parsed copy alone, so a parse still running for it can save its result (#26).
    if (previous && sameText) {
      const { text_encrypted, structured_encrypted } = previous
      const sync = { filename: safeFilename, updated_at, ...(uploadedAt ? { uploaded_at: uploadedAt } : {}), ...named }
      const { error } = await supabase.from('resumes').update({ ...(reread ? {} : sync), ...higherVersion })
        .eq('id', previous.id).like('text_encrypted', sameCiphertext(text_encrypted))
      if (error) return json({ error: 'Failed to save resume' }, 500)
      const failed = await failedPick(previous.id)
      if (failed) return failed
      const answer = { success: true, id: previous.id }
      if (!wantParse || reread) return json(answer)
      const cached = await readParse(structured_encrypted)
      if (isCurrentParse(cached)) return json({ ...answer, structured: withOlderFields(cached, req) })
      // One without the order (#165) still serves when the parse that adds it fails.
      const usable = Array.isArray(cached?.otherSections) ? cached : null
      return heartbeatJson('resume', 'Resume parse failed', async () => ({ ...answer, structured: withOlderFields((await parseNow(supabase, userId, text, text_encrypted, cached)) ?? usable, req) }))
    }

    let text_encrypted: string
    try {
      text_encrypted = await encrypt(text)
    } catch {
      return json({ error: 'Encryption failed' }, 500)
    }

    // New text clears the parsed copy and the Word file that went with the
    // old text, and the parse starts now so the first tailor doesn't wait for it (#174).
    const row = { text_encrypted, filename: safeFilename, updated_at, structured_encrypted: null, design_hash: null, reader_version: readerVersion }
    if (reread) {
      const { data: replaced, error } = await supabase.from('resumes').update(row)
        .eq('id', previous!.id).like('text_encrypted', sameCiphertext(previous!.text_encrypted)).select('id')
      if (error) return json({ error: 'Failed to save resume' }, 500)
      if (!replaced?.length) return json({ error: 'Resume changed' }, 409)
      // No parse ahead: a Word file's design check parses it next, and two parses
      // can differ (#131). A PDF's is parsed by its first tailor.
      return json({ success: true, id: previous!.id })
    }
    const upload = { ...row, uploaded_at: uploadedAt, ...named }
    const replace = () => supabase.from('resumes').update(upload).eq('user_id', userId).eq(...whichResume(id)).select('id')
    let { data: written, error } = await replace()
    if (!error && !written?.length) {
      if (id) {
        written = [{ id }];
        ({ error } = await supabase.rpc('add_resume', {
          p_user_id: userId, p_id: id, p_text_encrypted: text_encrypted, p_filename: safeFilename,
          p_uploaded_at: uploadedAt, p_reader_version: readerVersion, p_name_encrypted: named.name_encrypted ?? null,
        }))
        if (error?.code === 'RL005') return json({ error: 'You have 5 saved resumes. Remove or replace one first.', code: 'RESUME_LIMIT' }, 409)
      } else {
        ({ data: written, error } = await supabase.from('resumes').insert({ user_id: userId, ...upload }).select('id'))
      }
      // The same resume sent twice at once, or two first uploads: the later one replaces the earlier (#650).
      if (error?.code === '23505') ({ data: written, error } = await replace())
    }
    if (error) return json({ error: 'Failed to save resume' }, 500)
    if (!written?.length) return json({ error: 'Resume changed' }, 409)
    if (previous?.design_hash) await pruneFiles(supabase, userId)
    const failed = await failedPick(written[0].id)
    if (failed) return failed
    const answer = { success: true, id: written[0].id }
    // A sign-in sync of a different local resume is counted too: the server can't tell it from an upload (#168).
    const fileType = safeFilename?.toLowerCase().match(/\.(pdf|docx|txt)$/)?.[1] ?? 'other'
    EdgeRuntime.waitUntil(captureUsage(supabase, 'resume_upload', userId, { file_type: fileType }))

    if (wantParse) return heartbeatJson('resume', 'Resume parse failed', async () => ({ ...answer, structured: withOlderFields(await parseNow(supabase, userId, text, text_encrypted), req) }))
    EdgeRuntime.waitUntil(parseNow(supabase, userId, text, text_encrypted))

    return json(answer)
  }

  // PATCH { id, select, name }: make a saved resume the selected one, or name it (#650).
  // PATCH { sectionOrder, headings, id }: the section order the user chose in the editor (#197), for later
  // tailored resumes, matched to the parse by withChosenOrder. Only the order and the extra sections' order change.
  if (req.method === 'PATCH') {
    const raw = await readBody(req, MAX_PATCH_BYTES)
    if (raw === null) return json({ error: 'Request too large' }, 413)
    let body: { sectionOrder?: unknown; headings?: unknown; id?: unknown; select?: unknown; name?: unknown } | null
    try {
      body = JSON.parse(raw)
    } catch {
      return json({ error: 'Invalid request body' }, 400)
    }
    const id = readResumeId(body?.id)
    if (id === null) return json({ error: 'Invalid id' }, 400)
    if (id && !body!.sectionOrder) {
      const name = readName(body!.name)
      let found = true
      if (name !== undefined) {
        const { data, error } = await supabase.from('resumes').update({ name_encrypted: name && await encrypt(name) }).eq('user_id', userId).eq('id', id).select('id')
        if (error) return json({ error: 'Failed to rename resume' }, 500)
        found = data.length > 0
      }
      if (found && body!.select === true) {
        const { data, error } = await supabase.rpc('select_resume', { p_user_id: userId, p_id: id })
        if (error) return json({ error: 'Failed to select resume' }, 500)
        found = data
      }
      return found ? json({ success: true }) : json({ error: 'Not found' }, 404)
    }
    if (!Array.isArray(body?.sectionOrder)) return json({ error: 'Missing sectionOrder' }, 400)

    const { data: row, error: rowError } = await supabase.from('resumes').select('text_encrypted, structured_encrypted').eq('user_id', userId).eq(...whichResume(id)).maybeSingle()
    if (rowError) {
      reportError('Resume read', rowError)
      return json({ error: 'Failed to save the order' }, 500)
    }
    const parsed = await readParse(row?.structured_encrypted ?? null)
    if (!row) return json({ error: id ? 'The resume this was made from was removed.' : 'Upload your resume in Cover Me first.' }, 404)
    // One from before the order was kept (#165) is upgraded by the next tailor.
    // One from before linksKept (#238) takes the order, and the tailor that
    // parses it again keeps it.
    if (!hasSectionOrder(parsed)) return json({ error: parsed ? 'Tailor once with your current resume first.' : 'Your resume is still being read. Wait a minute.' }, 404)
    const structured = withChosenOrder(parsed, body.sectionOrder, body.headings)
    let structured_encrypted: string
    try {
      structured_encrypted = await encrypt(JSON.stringify(structured))
    } catch {
      return json({ error: 'Encryption failed' }, 500)
    }
    // Only if the resume text wasn't replaced meanwhile: a new upload has its own order (#197).
    const { data: saved, error } = await supabase.from('resumes').update({ structured_encrypted })
      .eq('user_id', userId).like('text_encrypted', sameCiphertext(row.text_encrypted)).select('user_id')
    if (error) return json({ error: 'Failed to save the order' }, 500)
    if (!saved?.length) return json({ error: 'Your resume was replaced. Its own order applies.' }, 409)
    return json({ success: true, sectionOrder: structured.sectionOrder })
  }

  if (req.method === 'DELETE') {
    const id = readResumeId(new URL(req.url).searchParams.get('id') ?? undefined)
    if (id === null) return json({ error: 'Invalid id' }, 400)
    const { data: found, error } = await supabase.rpc('delete_resume', { p_user_id: userId, p_id: id ?? null })
    if (error) return json({ error: 'Failed to delete resume' }, 500)
    if (id && !found) return json({ error: 'Not found' }, 404)
    return json({ success: true })
  }

  return json({ error: 'Method not allowed' }, 405)
})

function readName(value: unknown): string | null | undefined {
  return typeof value === 'string' ? value.trim().slice(0, MAX_NAME) || null : undefined
}

// A cached parse, or null when it's missing or unreadable. It may predate
// otherSections, sectionOrder or linksKept: isCurrentParse says (#165).
async function readParse(encrypted: string | null): Promise<ParsedResume | null> {
  if (!encrypted) return null
  try {
    const decoded = JSON.parse(await decrypt(encrypted))
    return isValidParsedResume(decoded) ? decoded : null
  } catch {
    return null
  }
}

// Parses the resume and caches it, the same way tailor does on first use.
// An old cached parse of the same text is upgraded rather than replaced.
// Only writes if the stored text is still the text it parsed. A failure, or
// an account over its parse limit, returns null and leaves the parse to tailor (#131).
async function parseNow(supabase: SupabaseClient, userId: string, text: string, textEncrypted: string, cached?: ParsedResume | null): Promise<ParsedResume | null> {
  try {
    // The scrape limiter's counter, keyed by a hash of the account instead of
    // the IP (the table holds only 64-character hex keys) (#26).
    const { data: allowed, error } = await supabase.rpc('check_scrape_rate_limit', {
      p_ip_hash: await sha256Hex(`resume-parse:${userId}`),
      p_per_minute: PARSES_PER_MINUTE,
      p_per_day: PARSES_PER_DAY,
    })
    if (error) throw error
    if (!allowed) return null
    const structured = upgradedParse(cached, await parseResumeStructure(text, ANTHROPIC_API_KEY))
    const structured_encrypted = await encrypt(JSON.stringify(structured))
    const { error: saveError } = await supabase.from('resumes').update({ structured_encrypted })
      .eq('user_id', userId).like('text_encrypted', sameCiphertext(textEncrypted))
    if (saveError) reportError('Parsed resume save', saveError)
    return structured
  } catch (err) {
    reportError('Resume parse', err)
    return null
  }
}

async function sha256Hex(s: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))
  return Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('')
}
