import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0'
import { handleCors, json } from '../_shared/cors.ts'
import { decrypt, encrypt, sameCiphertext } from '../_shared/encrypt.ts'
import { applyChange, type Change, EMPTY, type Experience, readChange, resumeJobs } from '../_shared/experience.ts'
import { MAX_BODY_BYTES } from '../_shared/job-input.ts'
import { readBody } from '../_shared/read-body.ts'
import { isValidParsedResume } from '../_shared/resume-parse.ts'
import { reportAs, reportError, serveHosted } from '../_shared/sentry.ts'

const SUPABASE_URL        = Deno.env.get('SUPABASE_URL')!
const SUPABASE_SECRET_KEY = Deno.env.get('SERVICE_KEY')!
const SAVE_TRIES          = 5
const DUPLICATE_KEY       = '23505'

interface Row { data_encrypted: string; first_asked_at: string | null; first_answered_at: string | null }

serveHosted('experience', async (req) => {
  const cors = handleCors(req)
  if (cors) return cors

  const token = req.headers.get('Authorization')?.replace('Bearer ', '')
  if (!token) return json({ error: 'Unauthorized' }, 401)

  const supabase = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY)
  const { data: { user }, error: authError } = await supabase.auth.getUser(token)
  if (authError || !user) return json({ error: 'Invalid token' }, 401)
  reportAs(user.id)

  if (req.method === 'GET') {
    const stored = await read(supabase, user.id)
    if (!stored) return json({ error: 'Failed to read experience' }, 500)
    if (!new URL(req.url).searchParams.has('jobs')) return json(stored.experience)
    const resumes = await readResumes(supabase, user.id)
    return resumes ? json({ ...stored.experience, ...resumes }) : json({ error: 'Failed to read resumes' }, 500)
  }

  if (req.method === 'POST') {
    const raw = await readBody(req, MAX_BODY_BYTES)
    if (raw === null) return json({ error: 'Request too large' }, 413)
    let change: Change | null
    try {
      change = readChange(JSON.parse(raw))
    } catch {
      change = null
    }
    return change ? save(supabase, user.id, change) : json({ error: 'Invalid change' }, 400)
  }

  return json({ error: 'Method not allowed' }, 405)
})

async function read(supabase: SupabaseClient, userId: string): Promise<{ row: Row | null; experience: Experience } | null> {
  const { data: row, error } = await supabase.from('experience')
    .select('data_encrypted, first_asked_at, first_answered_at').eq('user_id', userId).maybeSingle<Row>()
  if (error) {
    reportError('Experience read', error)
    return null
  }
  if (!row) return { row, experience: EMPTY }
  try {
    return { row, experience: JSON.parse(await decrypt(row.data_encrypted)) }
  } catch (err) {
    reportError('Experience decrypt', err)
    return null
  }
}

async function save(supabase: SupabaseClient, userId: string, change: Change): Promise<Response> {
  for (let i = 0; i < SAVE_TRIES; i++) {
    const stored = await read(supabase, userId)
    if (!stored) return json({ error: 'Failed to read experience' }, 500)
    const { row, experience } = stored
    const result = applyChange(experience, change)
    if (result === 'full') return json({ error: 'Your list is full', code: 'FULL' }, 409)
    const { next, answeredAsked } = result

    const now = new Date().toISOString()
    const record = {
      user_id: userId,
      data_encrypted: await encrypt(JSON.stringify(next)),
      first_asked_at: row?.first_asked_at ?? (next.asked.length ? now : null),
      first_answered_at: row?.first_answered_at ?? (answeredAsked ? now : null),
    }
    // Another save can land between the read and this one, and its answer must stay (#680).
    const { data, error } = await (row
      ? supabase.from('experience').update(record).eq('user_id', userId).like('data_encrypted', sameCiphertext(row.data_encrypted)).select('user_id')
      : supabase.from('experience').insert(record).select('user_id'))
    if (error && error.code !== DUPLICATE_KEY) {
      reportError('Experience save', error)
      return json({ error: 'Failed to save experience' }, 500)
    }
    if (data?.length) return json(next)
  }
  return json({ error: 'Busy, try again', code: 'BUSY' }, 409)
}

async function readResumes(supabase: SupabaseClient, userId: string) {
  const { data, error } = await supabase.from('resumes').select('name_encrypted, filename, uploaded_at, updated_at, structured_encrypted')
    .eq('user_id', userId).order('selected', { ascending: false }).order('last_used_at', { ascending: false })
  if (error) {
    reportError('Resume read', error)
    return null
  }
  const read = await Promise.all(data.map(async (r) => {
    const name = r.name_encrypted ? await decrypt(r.name_encrypted).catch(() => null) : null
    const parsed: unknown = await decrypt(r.structured_encrypted).then(JSON.parse).catch(() => null)
    const parse = isValidParsedResume(parsed) ? parsed : null
    return { parse, resume: { name: name ?? r.filename ?? 'Resume', uploaded: r.uploaded_at ?? r.updated_at, read: !!parse } }
  }))
  return { jobs: resumeJobs(read.map((r) => r.parse)), resumes: read.map((r) => r.resume) }
}
