// The website uses a copy, and both builds fail on a stale one: edit here, then run `node scripts/sync-pdf.mjs` (#131).
import type { ResumeExperience, TailoredResume } from './types.ts'

type Grouped = Pick<ResumeExperience, 'bullets' | 'groups'>
export interface BulletPart { heading: string; bullets: string[] }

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

export function asPrinted(resume: TailoredResume): TailoredResume {
  return { ...resume, experience: shown(resume.experience), ...(resume.projects && { projects: shown(resume.projects) }) }
}

export function tidyParts(parts: BulletPart[]): BulletPart[] {
  return parts
    .map((p) => ({ heading: p.heading.trim(), bullets: p.bullets.filter((b) => b.trim()) }))
    .filter((p) => p.bullets.length)
    .reduce<BulletPart[]>((out, p) => (p.heading || !out.length ? [...out, p] : [...out.slice(0, -1), { ...out[out.length - 1], bullets: [...out[out.length - 1].bullets, ...p.bullets] }]), [])
}
