import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0'

interface Job {
  title?: string
  company?: string
  url?: string
}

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
  // long tracking parameters (https://github.com/TheLinc/cover-me/commit/a074665d).
  const url = job.url ? job.url.slice(0, 2_048) : null
  const title = job.title || null
  const company = job.company || null

  if (url) {
    const { data } = await supabase
      .from('job_applications')
      .select('id')
      .eq('user_id', userId)
      .eq('url', url)
      .maybeSingle()
    if (data?.id) return data.id
  } else if (company || title) {
    let q = supabase
      .from('job_applications')
      .select('id')
      .eq('user_id', userId)
      .is('url', null)
    if (company) q = q.eq('company', company)
    if (title)   q = q.eq('title', title)
    const { data } = await q.maybeSingle()
    if (data?.id) return data.id
  }

  const { data, error } = await supabase
    .from('job_applications')
    .insert({ user_id: userId, title, company, url, ...(createdAt ? { created_at: createdAt } : {}) })
    .select('id')
    .single()

  if (error || !data) throw new Error(`Failed to create job application: ${error?.message ?? 'unknown'}`)
  return data.id
}
