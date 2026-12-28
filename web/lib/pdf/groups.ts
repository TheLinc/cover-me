// The website uses a copy, and both builds fail on a stale one: edit here, then run `node scripts/sync-pdf.mjs` (#131).
import type { ResumeExperience, ResumeSectionEntry, TailoredResume } from './types'

type Grouped = Pick<ResumeExperience, 'bullets' | 'groups'>
export interface BulletPart { heading: string; bullets: string[] }

/** An entry's bullets under their headings, or all in one part when it has none (#653). */
export function bulletParts({ bullets = [], groups = [] }: Partial<Grouped>): BulletPart[] {
  const starts = [...(groups[0]?.at === 0 ? [] : [{ heading: '', at: 0 }]), ...groups]
  return starts.map((g, i) => ({ heading: g.heading, bullets: bullets.slice(g.at, starts[i + 1]?.at) }))
}

export function joinParts(parts: BulletPart[]): Grouped {
  let at = 0
  const groups = parts.map((p) => ({ heading: p.heading, at: (at += p.bullets.length) - p.bullets.length }))
  return { bullets: parts.flatMap((p) => p.bullets), groups: groups.length > 1 || groups[0]?.heading ? groups : undefined }
}

const shown = <T extends { hidden?: boolean }>(entries?: T[]): T[] => (entries ?? []).filter((e) => !e.hidden)

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
function endOf(dates = ''): number {
  if (/present|current|now|ongoing|since/i.test(dates)) return Infinity
  const [, month, year] = [...dates.matchAll(/(?:([A-Za-z]{3})[a-z]*\.?\s+)?((?:19|20)\d\d)/g)].pop() ?? []
  return year ? Number(year) * 12 + (month ? MONTHS.indexOf(month.toLowerCase()) : 11) : -1
}

function asJob({ name, subtitle, dates = '', bullets = [] }: ResumeSectionEntry, heading: string): ResumeExperience {
  const unsaid = /volunteer|communit/i.test(heading) && !/volunteer/i.test(`${name} ${subtitle ?? ''}`)
  const [title, company] = !unsaid ? [name, subtitle ?? ''] : subtitle ? [`${name} (volunteer)`, subtitle] : ['Volunteer', name]
  return { title, company, location: '', dates, bullets }
}

/** The resume as every layout prints it: without hidden entries, and with related unpaid work among the jobs by date, labelled (R7, R16, #653). */
export function asPrinted(resume: TailoredResume): TailoredResume {
  const experience = shown(resume.experience)
  const otherSections = resume.otherSections?.map((s) => {
    if (!s.amongJobs) return s
    const dated = (s.entries ?? []).filter((e) => e?.name && endOf(e.dates) > 0)
    for (const e of dated) {
      const at = experience.findIndex((j) => endOf(j.dates) < endOf(e.dates))
      experience.splice(at < 0 ? experience.length : at, 0, asJob(e, s.heading))
    }
    return { ...s, entries: s.entries?.filter((e) => !dated.includes(e)) }
  })
  return { ...resume, experience, ...(resume.projects && { projects: shown(resume.projects) }), ...(otherSections && { otherSections }) }
}

/** As saved: blank bullets go, and so does a heading with no words or nothing under it (#653). */
export function tidyParts(parts: BulletPart[]): BulletPart[] {
  return parts
    .map((p) => ({ heading: p.heading.trim(), bullets: p.bullets.filter((b) => b.trim()) }))
    .filter((p) => p.bullets.length)
    .reduce<BulletPart[]>((out, p) => (p.heading || !out.length ? [...out, p] : [...out.slice(0, -1), { ...out[out.length - 1], bullets: [...out[out.length - 1].bullets, ...p.bullets] }]), [])
}
