// These types, the limits and skillKey match backend/supabase/functions/_shared/experience.ts (#680).
export interface Job { company: string; title: string; outside?: true }
export interface Fact extends Job { did: string }
export type Used = Job & { did?: string }
export interface Answer { skill: string; have: boolean; jobs: Fact[] }
export interface SavedResume { name: string | null; file: string; uploaded: string; read: boolean }
export interface ResumeLines { from: number[]; lines: string[] }
export interface ResumeJob { company: string; title: string; dates: string; resumeLines: ResumeLines[] }
export type Change =
  | { type: 'answer'; skill: string; have: boolean; jobs?: Used[]; drop?: Job[] }
  | ({ type: 'removeJob'; skill: string } & Job)
  | { type: 'forget'; skill: string; have: boolean }
  | { type: 'asked'; skills: string[] }
export const LIMITS = { skill: 80, company: 120, title: 120, did: 200, jobs: 10 }

export interface Saved { answers: Answer[]; asked: string[] }
export interface Loaded extends Saved { jobs: ResumeJob[]; resumes: SavedResume[] }
export interface JobGroup extends ResumeJob, Job { facts: { skill: string; did: string }[] }

// Hidden on the live site until the extension can use the answers (#680).
export const experienceOpen = () => process.env.NEXT_PUBLIC_VERCEL_ENV !== 'production'

export const skillKey = (skill: string) => skill.trim().replace(/\s+/g, ' ').toLowerCase()
  .replace(/^(?:microsoft|ms) (excel|word|powerpoint|outlook|teams|onenote|sharepoint|visio)$/, '$1')

const sameText = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()
export const sameJob = (a: Job, b: Job) => sameText(a.company, b.company) && sameText(a.title, b.title) && !a.outside === !b.outside

export async function fetchExperience(supabaseUrl: string, token: string): Promise<Loaded | null> {
  try {
    const res = await fetch(`${supabaseUrl}/functions/v1/experience?jobs=1`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok) return null
    const data = (await res.json()) as Loaded
    return Array.isArray(data.answers) && Array.isArray(data.asked) && Array.isArray(data.jobs) && Array.isArray(data.resumes) ? data : null
  } catch {
    return null
  }
}

export function groupByJob(answers: Answer[], resumeJobs: ResumeJob[]): { jobs: JobGroup[]; noJob: string[]; notAsking: string[] } {
  const jobs: JobGroup[] = resumeJobs.map((j) => ({ ...j, facts: [] }))
  const have = answers.filter((a) => a.have)
  for (const { skill, jobs: facts } of have) {
    for (const { did, ...job } of facts) {
      let group = jobs.find((j) => sameJob(j, job))
      if (!group) jobs.push(group = { ...job, dates: '', resumeLines: [], facts: [] })
      group.facts.push({ skill, did })
    }
  }
  return {
    jobs: [...jobs.filter((j) => !j.outside), ...jobs.filter((j) => j.outside)],
    noJob: have.filter((a) => !a.jobs.length).map((a) => a.skill),
    notAsking: answers.filter((a) => !a.have).map((a) => a.skill),
  }
}

export function jobLabel({ company, title }: Job, all: Job[]): string {
  if (!company || !title) return company || title
  return all.filter((j) => sameText(j.company, company)).length > 1 ? `${company}, ${title}` : company
}

export const findAnswer = (answers: Answer[], skill: string) => answers.find((a) => skillKey(a.skill) === skillKey(skill))
