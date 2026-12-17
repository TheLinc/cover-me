import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0'

interface Job {
  title?: string
  company?: string
  url?: string
  logo?: unknown
}

// The limits the extension reads logos with (extension/src/content/logo.ts) and the column checks (#427).
const httpsUrl = (v: unknown) => (typeof v === 'string' && v.length <= 2_048 && v.startsWith('https://') && URL.canParse(v) ? v : null)

// ponytail: not concurrency-safe. A letter and a tailored resume for the same
// posting finishing in the same instant can collide on the unique URL index;
// generate and tailor treat that as non-fatal (and the extension retries a Pro
// save). Re-select on a unique violation if it shows up in logs.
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

  let found: { id: string; logo: string | null } | null = null
  if (url) {
    const { data, error } = await supabase
      .from('job_applications')
      .select('id, logo')
      .eq('user_id', userId)
      .eq('url', url)
      .maybeSingle()
    if (error) throw new Error(`Failed to find job application: ${error.message}`)
    found = data
  } else if (company || title) {
    let q = supabase
      .from('job_applications')
      .select('id, logo')
      .eq('user_id', userId)
      .is('url', null)
    if (company) q = q.eq('company', company)
    if (title)   q = q.eq('title', title)
    const { data, error } = await q.maybeSingle()
    // PGRST116: more than one match, which nothing makes unique. A new one is made, as before (#624).
    if (error && error.code !== 'PGRST116') throw new Error(`Failed to find job application: ${error.message}`)
    found = data
  }
  if (found?.id) {
    // Signed-in LinkedIn logo addresses expire within weeks, so a new read's address replaces the
    // old one. An upload carries an older read (createdAt), which only fills a missing logo (#427).
    if (logo && logo !== found.logo && (!createdAt || !found.logo)) await supabase.from('job_applications').update({ logo }).eq('id', found.id)
    return found.id
  }

  const { data, error } = await supabase
    .from('job_applications')
    .insert({ user_id: userId, title, company, url, logo, ...(createdAt ? { created_at: createdAt } : {}) })
    .select('id')
    .single()

  if (error || !data) throw new Error(`Failed to create job application: ${error?.message ?? 'unknown'}`)
  return data.id
}
