// Mirrored byte for byte: extension/src/lib/experience.ts ⇄ backend/supabase/functions/_shared/experience.ts (#686)

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

export interface Job { company: string; title: string; outside?: true }
export interface Fact extends Job { did: string }
export type Used = Job & { did?: string }
export interface Answer { skill: string; have: boolean; jobs: Fact[] }
export interface Experience { answers: Answer[]; asked: string[] }
export interface ResumeLines { from: number[]; lines: string[] }
export interface ResumeJob { company: string; title: string; dates: string; resumeLines: ResumeLines[] }
export type Change =
  | { type: 'answer'; skill: string; have: boolean; jobs?: Used[]; drop?: Job[] }
  | ({ type: 'removeJob'; skill: string } & Job)
  | { type: 'forget'; skill: string; have: boolean }
  | { type: 'asked'; skills: string[] }

// The website checks the same limits and names in web/lib/experience.ts (#680).
export const LIMITS = { skill: 80, company: 120, title: 120, did: 200, jobs: 10, answers: 500, asked: 100 }
export const EMPTY: Experience = { answers: [], asked: [] }

const clean = (s: string) => s.replace(/\s+/g, ' ').trim()

export const skillKey = (skill: string) => clean(skill).toLowerCase()
  .replace(/^(?:microsoft|ms) (excel|word|powerpoint|outlook|teams|onenote|sharepoint|visio)$/, '$1')

const jobKey = (j: Job) => JSON.stringify([j.company.toLowerCase(), j.title.toLowerCase(), !!j.outside])

function readText(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null
  const text = clean(v)
  return text.length <= max ? text : null
}

function readJob(v: Record<string, unknown>): Job | null {
  const company = readText(v.company, LIMITS.company)
  const title = readText(v.title, LIMITS.title)
  if (company === null || title === null || !(company || title)) return null
  return { company, title, ...(v.outside === true && { outside: true }) }
}

function readUsed(v: Record<string, unknown>): Used | null {
  const job = readJob(v)
  if (v.did === undefined) return job
  const did = readText(v.did, LIMITS.did)
  return job && did !== null ? { ...job, did } : null
}

function readList<T>(v: unknown, read: (item: Record<string, unknown>) => T | null): T[] | null {
  if (v === undefined) return []
  if (!Array.isArray(v)) return null
  const items = v.map((item) => (isObject(item) ? read(item) : null))
  return items.every((item) => item !== null) ? items as T[] : null
}

export function readChange(v: unknown): Change | null {
  if (!isObject(v)) return null
  if (v.type === 'asked') {
    if (!Array.isArray(v.skills)) return null
    return { type: 'asked', skills: v.skills.map((s) => readText(s, LIMITS.skill)).filter((s) => !!s) as string[] }
  }
  const skill = readText(v.skill, LIMITS.skill)
  if (!skill) return null
  if (v.type === 'removeJob') {
    const job = readJob(v)
    return job && { type: 'removeJob', skill, ...job }
  }
  if (typeof v.have !== 'boolean') return null
  if (v.type === 'forget') return { type: 'forget', skill, have: v.have }
  if (v.type !== 'answer') return null
  if (!v.have) return { type: 'answer', skill, have: false }
  const jobs = readList(v.jobs, readUsed)
  const drop = readList(v.drop, readJob)
  return jobs && drop && { type: 'answer', skill, have: true, jobs, drop }
}

export function applyChange(e: Experience, c: Change): { next: Experience; answeredAsked: boolean } | 'full' {
  const changed = (next: Partial<Experience>, answeredAsked = false) => ({ next: { ...e, ...next }, answeredAsked })

  if (c.type === 'asked') {
    const known = new Set([...e.answers.map((a) => a.skill), ...e.asked].map(skillKey))
    const fresh = c.skills.filter((s) => !known.has(skillKey(s)) && known.add(skillKey(s)))
    return changed({ asked: [...fresh, ...e.asked].slice(0, LIMITS.asked) })
  }

  const key = skillKey(c.skill)
  const old = e.answers.find((a) => skillKey(a.skill) === key)
  const others = e.answers.filter((a) => a !== old)
  const replace = (answer: Answer) => (old ? e.answers.map((a) => (a === old ? answer : a)) : [...e.answers, answer])

  if (c.type === 'removeJob') {
    const jobs = old?.jobs.filter((j) => jobKey(j) !== jobKey(c)) ?? []
    if (!old || jobs.length === old.jobs.length) return changed({})
    return changed({ answers: jobs.length ? replace({ ...old, jobs }) : others })
  }

  const asked = e.asked.filter((s) => skillKey(s) !== key)
  if (c.type === 'forget') {
    // The page that sent this can be older than an answer saved in another tab (#680).
    if (!old || old.have !== c.have || old.jobs.length) return changed({})
    return changed({ answers: others, asked: old.have ? e.asked : [old.skill, ...asked].slice(0, LIMITS.asked) })
  }

  const dropped = new Set(c.drop?.map(jobKey))
  const kept = c.have && old ? old.jobs.filter((j) => !dropped.has(jobKey(j))) : []
  const places = new Map(kept.map((j) => [jobKey(j), j]))
  for (const job of c.jobs ?? []) places.set(jobKey(job), { ...job, did: job.did ?? places.get(jobKey(job))?.did ?? '' })
  const jobs = [...places.values()]
  const answers = replace({ skill: old?.skill ?? c.skill, have: c.have, jobs })
  if (jobs.length > LIMITS.jobs || answers.length > LIMITS.answers) return 'full'
  return changed({ answers, asked }, asked.length < e.asked.length)
}

export function resumeJobs(resumes: ({ experience: unknown[] } | null)[]): ResumeJob[] {
  // A parse is only checked for having a list of jobs, so any field in one can be missing or another type (#680).
  const text = (v: unknown, max = Infinity) => (typeof v === 'string' ? clean(v).slice(0, max).trimEnd() : '')
  const jobs = new Map<string, ResumeJob>()
  for (const [i, resume] of resumes.entries()) {
    const linesHere = new Map<ResumeJob, string[]>()
    for (const entry of resume?.experience ?? []) {
      if (!isObject(entry)) continue
      const named = { company: text(entry.company, LIMITS.company), title: text(entry.title, LIMITS.title) }
      if (!(named.company || named.title)) continue
      const key = jobKey(named)
      const job = jobs.get(key) ?? { ...named, dates: '', resumeLines: [] }
      jobs.set(key, job)
      job.dates ||= text(entry.dates)
      const lines = Array.isArray(entry.bullets) ? entry.bullets.map((b) => text(b)).filter(Boolean) : []
      linesHere.set(job, [...(linesHere.get(job) ?? []), ...lines])
    }
    for (const [{ resumeLines }, lines] of linesHere) {
      const same = resumeLines.find((r) => JSON.stringify(r.lines) === JSON.stringify(lines))
      if (same) same.from.push(i)
      else if (lines.length) resumeLines.push({ from: [i], lines })
    }
  }
  return [...jobs.values()]
}
