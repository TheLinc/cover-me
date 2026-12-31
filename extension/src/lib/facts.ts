import { mentions, namesTerm } from './ai/resume-grounding'
import { type Answer, type Fact, type Job, LIMITS, skillKey } from './experience'
import type { TailoredResume } from '../types'

const MAX_FACTS = 10
// The server reads this many characters of notes (MAX_SUPPLEMENTAL in backend/supabase/functions/_shared/job-input.ts, #686).
const MAX_NOTES = 10_000
const MICROSOFT = ['Excel', 'Word', 'PowerPoint', 'Outlook', 'Teams', 'OneNote', 'SharePoint', 'Visio']

// A result saved before requirements were recorded has none, and shows every gap as a keyword (#342).
export function splitGaps(gaps: string[], saved: string[] = []): { requirements: string[]; keywords: string[] } {
  const requirements = saved.filter((r) => gaps.includes(r))
  const keywords = gaps.filter((g) => !requirements.some((r) => r === g || mentions(r, g)))
  return { requirements, keywords }
}

export const missingNames = (r: Pick<TailoredResume, 'atsGaps' | 'atsRequirements'>) => splitGaps(r.atsGaps ?? [], r.atsRequirements).keywords.flatMap(choices)

export const isCredential = (skill: string) => /\b(?:certificat(?:es?|ions?)|certified\b(?! (?:payroll|mail))|licen[cs](?:es?|ed|ure)|credentials?|degree|diploma|bachelor['’]?s?|master['’]?s)\b/i.test(skill)
export const keepable = (skill: string) => skill.length <= LIMITS.skill && !/\d\s*\+?[\s-]*(?:yrs?|years?|months?)\b|\byears\b/i.test(skill)

// A slash is part of a name as often as it is a choice ("PL/SQL", "CI/CD"), so only "or" splits (#577).
export function choices(gap: string): string[] {
  const text = gap.replace(/,?\s+or\s+(?:an?\s+)?(?:similar|equivalent|comparable|other|another)\b.*$/i, '')
  if (!/\bor\b/i.test(gap)) return [text]
  const parts = text.replace(/\s+(?:experience|skills?|knowledge|software)$/i, '').split(/\s*,\s*(?:or\s+)?|\s+or\s+/i).filter(Boolean)
  return parts.every((p) => /^[A-Z0-9]/.test(p)) ? parts : [text]
}

export const findAnswer = (answers: Answer[], skill: string) => answers.find((a) => skillKey(a.skill) === skillKey(skill))
export const usedChoice = (answers: Answer[], gap: string) => choices(gap).find((c) => findAnswer(answers, c)?.have)

const shortName = (skill: string) => MICROSOFT.find((n) => n.toLowerCase() === skillKey(skill)) ?? skill
export const namesSkill = (text: string, skill: string) => (MICROSOFT.includes(shortName(skill)) ? namesTerm(text, shortName(skill)) : mentions(text, skill))

const flat = (text = '') => text.replace(/[‘’]/g, "'").replace(/[‐-―]/g, '-').replace(/\s+/g, ' ').trim().toLowerCase()
const sameName = (a?: string, b?: string) => flat(a) === flat(b)
const onResume = (resumeText: string, last: TailoredResume | undefined, { company, title }: Job) =>
  [company, title].every((name) => !name || mentions(flat(resumeText), flat(name)))
  || !!last?.experience?.some((e) => sameName(e.company, company) && sameName(e.title, title))

// Its jobs came from a file they have since replaced, and a line under one of them would put that job on the new resume (#686).
export const lastFrom = (last: TailoredResume | undefined, uploadedAt: string | undefined) =>
  last && last.source?.uploadedAt !== uploadedAt ? { ...last, experience: [] } : last

function factLine(skill: string, { company, title, did, outside }: Fact): string {
  const at = [company && `at ${company}`, title && `as ${title}`].filter(Boolean).join(', ')
  const where = outside ? `outside a job (${company || title})` : at
  return `${where.charAt(0).toUpperCase()}${where.slice(1)}, my work included ${skill}${did ? `: ${did.replace(/[.\s]+$/, '')}` : ''}.`
}

export function pickFacts({ answers, description: posting, last, resumeText, use, notes }: {
  answers: Answer[]
  description: string
  last?: TailoredResume
  resumeText: string
  use: 'resume' | 'text'
  notes: string
}): { notes: string; skills: string[] } {
  const description = posting.replace(/\bexcel at\b/gi, '')
  const keys = (terms: string[] = []) => terms.flatMap(choices).map(skillKey)
  const m = last?.atsMatch
  const open = new Set(keys([...(last?.atsGaps ?? []), ...(last?.addedSkills ?? []).map((s) => s.skill)]))
  const scored = new Set([...open, ...keys(m && [...m.tier1Covered, ...m.tier1Missing, ...m.tier2Covered, ...m.tier2Missing])])
  const optional = description.search(/\b(?:preferred|nice[- ]to[- ]haves?|bonus|a plus)\b/i)
  const required = optional < 0 ? description : description.slice(0, optional)

  const facts = answers.filter((a) => a.have).flatMap(({ skill, jobs }) => {
    const key = skillKey(skill)
    const name = shortName(skill)
    if (!scored.has(key) && !namesTerm(description, name)) return []
    // With no detail the writer made up what the skill was used for, so it stays in Skills (docs/quality/log.md, 2026-12-30, #686).
    const places = jobs.filter((j) => (use === 'text' ? j.outside || onResume(resumeText, last, j) : !j.outside && j.did && onResume(resumeText, last, j)))
    const order = (open.has(key) ? 0 : 4) + (namesTerm(required, name) ? 0 : 2) + (places.length ? 0 : 1)
    const bare = isCredential(skill) ? `I have ${skill}.` : use === 'text' ? `I have experience with ${skill}.` : `For the skills list only, not the summary: ${skill}.`
    return (places.length ? places.map((p) => factLine(skill, p)) : [bare]).map((line) => ({ skill, line, order }))
  }).sort((a, b) => a.order - b.order).slice(0, MAX_FACTS)

  const joined = (n: number) => [notes, facts.slice(0, n).map((f) => f.line).join('\n')].filter(Boolean).join('\n\n')
  let kept = facts.length
  while (kept && joined(kept).length > MAX_NOTES) kept--
  return { notes: joined(kept), skills: [...new Set(facts.slice(0, kept).map((f) => f.skill))] }
}
