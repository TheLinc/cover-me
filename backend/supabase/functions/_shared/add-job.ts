import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0'
import { isStage, type Stage } from './application-search.ts'
import { encrypt } from './encrypt.ts'
import { isObject } from './history-upload.ts'
import { findJobApplication } from './job-application.ts'
import { MAX_DESCRIPTION } from './job-input.ts'

export interface NewJob { title: string; company: string; url?: string; appliedAt?: string; stage: Stage; description?: string }

const MAX_NAME = 200
const MAX_LINK = 2_048
const PER_DAY = 100

function readName(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const name = v.replace(/\s+/g, ' ').trim()
  // Postgres can't store a null character or half of a surrogate pair (#661).
  return name && name.length <= MAX_NAME && !/[\p{Cc}\p{Cs}]/u.test(name) ? name : null
}

function readLink(v: unknown): string | null {
  if (typeof v !== 'string' || !URL.canParse(v)) return null
  const { protocol, href } = new URL(v)
  return (protocol === 'https:' || protocol === 'http:') && href.length <= MAX_LINK ? href : null
}

function readPastDate(v: unknown): string | null {
  const t = typeof v === 'string' ? Date.parse(v) : NaN
  return t >= 0 && t <= Date.now() ? new Date(t).toISOString() : null
}

export function parseNewJob(v: unknown): NewJob | { error: string } {
  if (!isObject(v)) return { error: 'Invalid request body' }
  const title = readName(v.title)
  const company = readName(v.company)
  if (!title || !company) return { error: 'Invalid title or company' }
  const url = v.url ? readLink(v.url) : undefined
  if (url === null) return { error: 'Invalid link' }
  const appliedAt = v.appliedAt === undefined ? undefined : readPastDate(v.appliedAt)
  if (appliedAt === null) return { error: 'Invalid date' }
  const stage = v.stage ?? 'applied'
  if (!isStage(stage)) return { error: 'Invalid stage' }
  if (v.description !== undefined && typeof v.description !== 'string') return { error: 'Invalid description' }
  const description = v.description?.trim()
  if (description && description.length > MAX_DESCRIPTION) return { error: 'Invalid description' }
  return { title, company, url, appliedAt, stage, description }
}

const inList = (found: { title: string | null; company: string | null }) =>
  ({ status: 409, body: { error: 'Already in your list', existing: { title: found.title, company: found.company } } })

export async function addJob(supabase: SupabaseClient, userId: string, { title, company, url, appliedAt, stage, description }: NewJob) {
  const existing = async () => {
    const found = await findJobApplication(supabase, userId, { title, company, url })
    return found && inList(found)
  }
  const already = await existing()
  if (already) return already

  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`add-job:${userId}`)))
  const { data: allowed, error: limitError } = await supabase.rpc('check_scrape_rate_limit', {
    p_ip_hash: Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join(''),
    p_per_minute: PER_DAY,
    p_per_day: PER_DAY,
  })
  if (limitError) throw limitError
  if (!allowed) return { status: 429, body: { error: 'Too many jobs added today' } }

  const { error } = await supabase
    .from('job_applications')
    .insert({
      user_id: userId, title, company, url, stage,
      ...(appliedAt && { created_at: appliedAt }),
      ...(description && { description_encrypted: await encrypt(description), description_saved_at: new Date().toISOString() }),
      ...(stage !== 'applied' && { stage_changed_at: new Date().toISOString() }),
    })
  // Two saves at once can both find nothing; the unique index on the link refuses the second (#661).
  const beaten = error?.code === '23505' && await existing()
  if (beaten) return beaten
  if (error) throw error
  return { status: 200, body: { ok: true } }
}

// Only a job with no letter or resume: generations find their job by its title, company and link (#690).
export async function editJob(supabase: SupabaseClient, userId: string, id: string, { title, company, url, appliedAt, description }: NewJob) {
  const { data: row, error: readError } = await supabase
    .from('job_applications')
    .select('cover_letters(id), tailored_resumes(id)')
    .eq('id', id)
    .eq('user_id', userId)
    .maybeSingle()
  if (readError) throw readError
  if (!row) return { status: 404, body: { error: 'Not found' } }
  if (row.cover_letters.length > 0 || row.tailored_resumes.length > 0) return { status: 409, body: { error: 'Has letters or resumes' } }

  const taken = async () => {
    const found = await findJobApplication(supabase, userId, { title, company, url })
    return found && found.id !== id && inList(found)
  }
  const already = await taken()
  if (already) return already

  const { data, error } = await supabase
    .from('job_applications')
    .update({
      title, company, url: url ?? null,
      created_at: appliedAt ?? new Date().toISOString(),
      ...(description && { description_encrypted: await encrypt(description), description_saved_at: new Date().toISOString() }),
    })
    .eq('id', id)
    .eq('user_id', userId)
    .select('created_at, description_saved_at')
    .maybeSingle()
  const beaten = error?.code === '23505' && await taken()
  if (beaten) return beaten
  if (error) throw error
  if (!data) return { status: 404, body: { error: 'Not found' } }
  return { status: 200, body: { title, company, url: url ?? '', createdAt: data.created_at, postingSavedAt: data.description_saved_at ?? undefined } }
}
