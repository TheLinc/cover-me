import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0'
import { accountCounter, type NewJob, parseNewJob } from './add-job.ts'
import { jobKey } from './job-application.ts'
import { reportError } from './sentry.ts'

export const MAX_IMPORT = 500
export const MAX_IMPORT_BYTES = 2_000_000
const PER_DAY = 500
const PAGE = 1_000

// ponytail: check_scrape_rate_limit counts one at a time, so this counts many by rereading until its
// write lands on the count it read. Give the function an amount in the next migration that touches it.
async function takeFromToday(supabase: SupabaseClient, userId: string, wanted: number): Promise<number> {
  const counter = { ip_hash: await accountCounter('import-jobs', userId), window_kind: 'day' }
  const window_start = `${new Date().toISOString().slice(0, 10)}T00:00:00+00:00`
  for (let tries = 0; tries < 20; tries++) {
    const { data: row, error } = await supabase.from('scrape_rate_limits').select('window_start, count').match(counter).maybeSingle()
    if (error) throw error
    const used: number = row && Date.parse(row.window_start) === Date.parse(window_start) ? row.count : 0
    const take = Math.max(Math.min(wanted, PER_DAY - used), -used)
    if (take === 0) return 0
    const next = { ...counter, window_start, count: used + take }
    const { data: written, error: writeError } = row
      ? await supabase.from('scrape_rate_limits').update(next).match({ ...counter, ...row }).select('count')
      : await supabase.from('scrape_rate_limits').upsert(next, { onConflict: 'ip_hash,window_kind', ignoreDuplicates: true }).select('count')
    if (writeError) throw writeError
    if (written.length > 0) return take
  }
  throw new Error('The import counter stayed busy')
}

const giveBack = (supabase: SupabaseClient, userId: string, count: number) =>
  takeFromToday(supabase, userId, -count)
    .catch(() => takeFromToday(supabase, userId, -count))
    .catch((err) => reportError('Import jobs allowance', err))

async function jobsInList(supabase: SupabaseClient, userId: string) {
  const keys = new Set<string>()
  const times = new Set<number>()
  for (let after: string | null = null; ;) {
    let query = supabase.from('job_applications').select('id, title, company, url, created_at').eq('user_id', userId)
    if (after) query = query.gt('id', after)
    const { data, error }: { data: { id: string; title: string | null; company: string | null; url: string | null; created_at: string }[] | null; error: Error | null } =
      await query.order('id').limit(PAGE)
    if (error || !data) throw error ?? new Error('No jobs read')
    for (const row of data) {
      keys.add(jobKey(row))
      times.add(Date.parse(row.created_at))
    }
    if (data.length < PAGE) return { keys, times }
    after = data[data.length - 1].id
  }
}

// Nothing in the table makes a job without a link unique (#624), so the same job always gets the
// same id and the primary key stops two imports at once from doubling it.
async function rowId(userId: string, key: string): Promise<string> {
  const hex = await accountCounter(`import:${key}`, userId)
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20, 32)].join('-')
}

export async function importJobs(supabase: SupabaseClient, userId: string, rows: unknown[], retried = false): Promise<string[]> {
  const { keys, times } = await jobsInList(supabase, userId)
  const now = Date.now()
  const seen = new Set<string>()
  const fresh: { index: number; key: string; job: NewJob }[] = []
  const results = rows.map((row, index) => {
    const job = parseNewJob(row)
    if ('error' in job) return job.error
    const key = jobKey(job)
    if (keys.has(key)) return 'existing'
    if (seen.has(key)) return 'repeat'
    seen.add(key)
    fresh.push({ index, key, job })
    return 'limit'
  })

  const taken = await takeFromToday(supabase, userId, fresh.length)
  if (taken === 0) return results
  const adding = await Promise.all(fresh.slice(0, taken).map(async ({ index, key, job }) => {
    // The list pages by this time alone, so no two jobs can share one (#661).
    let at = job.appliedAt ? Date.parse(job.appliedAt) : now - index
    while (times.has(at)) at++
    times.add(at)
    return { index, row: { id: await rowId(userId, key), user_id: userId, title: job.title, company: job.company, url: job.url ?? null, stage: job.stage, created_at: new Date(at).toISOString() } }
  }))

  const { data, error } = await supabase
    .from('job_applications')
    .upsert(adding.map((a) => a.row), { onConflict: 'id', ignoreDuplicates: true })
    .select('id')
  if (error) {
    await giveBack(supabase, userId, taken)
    // The link was added another way since the list was read (#661).
    if (error.code === '23505' && !retried) return importJobs(supabase, userId, rows, true)
    throw error
  }
  const added = new Set(data.map((r) => r.id as string))
  if (added.size < taken) await giveBack(supabase, userId, taken - added.size)
  for (const { index, row } of adding) results[index] = added.has(row.id) ? 'added' : 'existing'
  return results
}
