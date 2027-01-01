import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0'
import { isFormPage, postingKey } from './scrapers/posting-key.ts'
import { encrypt } from './encrypt.ts'
import { reportError } from './sentry.ts'

interface Job {
  title?: string
  company?: string
  description?: string
  url?: string
  logo?: unknown
}

// The limits the extension reads logos with (extension/src/content/logo.ts) and the column checks (#427).
const httpsUrl = (v: unknown) => (typeof v === 'string' && v.length <= 2_048 && v.startsWith('https://') && URL.canParse(v) ? v : null)

type Found = { id: string; title: string | null; company: string | null; logo: string | null; description_saved_at: string | null; description_from_form: boolean; url: string | null }
const FOUND = 'id, title, company, logo, description_saved_at, description_from_form, url'

export const jobKey = ({ title, company, url }: { title?: string | null; company?: string | null; url?: string | null }) =>
  url ? `link:${postingKey(url)}` : `name:${JSON.stringify([company, title])}`

export async function findJobApplication(
  supabase: SupabaseClient,
  userId: string,
  { title, company, url }: { title?: string | null; company?: string | null; url?: string | null },
): Promise<Found | null> {
  if (url) {
    const key = postingKey(url)
    // LIKE only narrows the list, so its wildcards can stay unescaped; the key decides (#649).
    const part = key.replace(/^(linkedin|indeed):|^workday:.*\/|[?#].*$/g, '').slice(0, 200)
    const { data, error } = await supabase
      .from('job_applications')
      .select(FOUND)
      .eq('user_id', userId)
      .or(`url.eq.${JSON.stringify(url)},url.like.${JSON.stringify(`%${part}%`)}`)
      .order('created_at')
    if (error) throw new Error(`Failed to find job application: ${error.message}`)
    // Entries duplicated before #649 are left alone, so more than one can match.
    return data.find((a) => postingKey(a.url) === key) ?? null
  }
  if (!company && !title) return null
  let q = supabase
    .from('job_applications')
    .select(FOUND)
    .eq('user_id', userId)
    .is('url', null)
  if (company) q = q.eq('company', company)
  if (title)   q = q.eq('title', title)
  const { data, error } = await q.maybeSingle()
  // PGRST116: more than one match. Nothing makes company and title unique (#624).
  if (error && error.code !== 'PGRST116') throw new Error(`Failed to find job application: ${error.message}`)
  return data
}

// ponytail: not concurrency-safe. A letter and a tailored resume for the same
// posting finishing in the same instant can collide on the unique URL index;
// generate and tailor treat that as non-fatal (and the extension retries a Pro
// save). From two of the posting's addresses they make two applications instead (#649).
export async function findOrCreateJobApplication(
  supabase: SupabaseClient,
  userId: string,
  job: Job,
  createdAt?: string,
): Promise<string> {
  // Postgres can't index a URL much past 2,700 bytes, and page URLs can carry
  // long tracking parameters (#24).
  const url = job.url ? job.url.slice(0, 2_048) : null
  const title = job.title || null
  const company = job.company || null
  const logo = httpsUrl(job.logo)

  const posting = job.description?.trim()
    ? { description_encrypted: await encrypt(job.description), description_saved_at: new Date().toISOString(), description_from_form: isFormPage(url ?? '') }
    : null

  const found = await findJobApplication(supabase, userId, { title, company, url })
  if (found?.id) {
    // Signed-in LinkedIn logo addresses expire within weeks, so a new read's address replaces the
    // old one. An upload carries an older read (createdAt), which only fills a missing logo (#427).
    if (logo && logo !== found.logo && (!createdAt || !found.logo)) {
      const { error } = await supabase.from('job_applications').update({ logo }).eq('id', found.id)
      if (error) reportError('Job application logo', error)
    }
    // A form page can read as "Submit your application" at no company (#649).
    if (found.url && url && title && isFormPage(found.url) && !isFormPage(url)) {
      const { error } = await supabase.from('job_applications').update({ title, ...(company && company !== 'Unknown Company' ? { company } : {}) }).eq('id', found.id)
      if (error) reportError('Job application name', error)
    }
    // The first version stays: it's the one the person applied with (#546). A form's can be only its labels, so the posting's replaces it (#670).
    if (posting && (!found.description_saved_at || (found.description_from_form && !posting.description_from_form))) {
      const { error } = await supabase.from('job_applications').update(posting).eq('id', found.id).or('description_saved_at.is.null,description_from_form.is.true')
      if (error) reportError('Job application posting', error)
    }
    return found.id
  }

  const { data, error } = await supabase
    .from('job_applications')
    .insert({ user_id: userId, title, company, url, logo, ...posting, ...(createdAt ? { created_at: createdAt } : {}) })
    .select('id')
    .single()

  if (error || !data) throw new Error(`Failed to create job application: ${error?.message ?? 'unknown'}`)
  return data.id
}
