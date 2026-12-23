// Grounding guard for tailored resumes. Mirrored byte-for-byte:
//   extension/src/lib/ai/resume-grounding.ts ⇄ backend/supabase/functions/_shared/resume-grounding.ts
// scripts/check-prompt-sync.mjs fails the build if the copies drift.
//
// The tailor prompt forbids naming anything the candidate lacks, yet the model
// still copies job-posting requirements into the output ("ACLS" in a nurse's
// skills, "TIG (GTAW)" for a stick welder, "Hazmat Tanker Driver" for a tanker
// driver). This removes them in code, after the merge.
//
// A term is "job-only" when it looks like a named requirement (an acronym, a
// token mixing letters and digits, internal capitals like NetSuite, or a
// capitalized word mid-sentence) and appears in the job description but
// nowhere in the candidate's own material. Then:
//   skills   drop the parenthetical, or the whole item, that names it
//   summary  drop the sentence that names it
//   bullets  revert that bullet to the candidate's original wording
// A capitalized word ("Web") only counts when the output capitalizes it too.
// Lowercase phrases ("food cost", "due diligence") are not detected, nor is a
// product name copied in lowercase ("salesforce"); the prompt's integrity
// rules stay the first line of defence for those.
//
// groundSkills runs first, on the model's skills list: a skill the resume
// doesn't name as a phrase must be backed by resume text, and a small model
// confirms that text shows the skill (Zustand backs "State Management"; one
// gala doesn't back "annual fund campaigns"). Words scattered through the
// resume are not enough on their own (#285).

import { extractNumbers } from './letter-lint.ts'

interface GroundEntry { bullets: string[]; title?: string; company?: string; name?: string; tech?: string; dates?: string }
export interface Groundable {
  headline?: string
  summary?: string
  statedYears?: string
  experience: GroundEntry[]
  projects?: GroundEntry[]
  skills?: string
  education?: Array<{ degree?: string; institution?: string }>
  certifications?: string[]
}

// Capitalized tokens that name nothing a candidate could lack. (https://github.com/TheLinc/cover-me/commit/cb47a02)
const GENERIC = new Set(['I', 'IT', 'HR', 'US', 'USA', 'UK', 'EU', 'OK', 'AM', 'PM', 'Inc', 'LLC', 'Ltd'])

export function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function mentions(text: string, term: string): boolean {
  return new RegExp(`(^|[^A-Za-z0-9])${escapeRe(term)}($|[^A-Za-z0-9])`, 'i').test(text)
}

const INNER_CAPS = /^[A-Za-z]*[a-z][A-Z]/

// A plain capitalized term ("Web" in "Frontend Web Developer", "Rails") names
// the requirement only when the output capitalizes it too: lowercase "web" is
// an everyday word. Acronyms, tokens with digits and inner capitals (HIPAA,
// 401k, NetSuite) match in any case. (https://github.com/TheLinc/cover-me/commit/cb47a02)
export function namesTerm(text: string, term: string): boolean {
  if (!plainWord(term)) return mentions(text, term)
  const re = new RegExp(`(?:^|[^A-Za-z0-9])(${escapeRe(term)})(?=$|[^A-Za-z0-9])`, 'gi')
  return [...text.matchAll(re)].some((m) => m[1] !== m[1].toLowerCase())
}

function plainWord(term: string): boolean {
  return /^[A-Z][a-z]/.test(term) && !/\d/.test(term) && !INNER_CAPS.test(term)
}

/**
 * Every string value in the candidate's resume (keys excluded), plus any
 * supplemental context they verified. Not the section order (#165): its
 * "experience" or "education" would ground "Customer Experience". Nor a
 * deleted section's key (#197), for the same reason.
 */
export function candidateText(resume: unknown, supplemental?: string): string {
  const out: string[] = supplemental ? [supplemental] : []
  const walk = (v: unknown): void => {
    if (typeof v === 'string') out.push(v)
    else if (Array.isArray(v)) v.forEach(walk)
    else if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => k !== 'sectionOrder' && k !== 'key' && walk(x))
  }
  walk(resume)
  return out.join('\n')
}

/**
 * The candidate's note, plus the text of the version Regenerate starts from
 * when they edited it (#171): what they typed in the editor is theirs, like
 * the note. An unedited one is earlier model output, so it adds nothing. Its
 * gap lists, scored keyword lists and tool ties (#455) name what the candidate lacks, and its change list (#461) can name
 * words they since deleted, so neither counts.
 */
export function trustedNotes(supplemental: string | undefined, previous: unknown): string | undefined {
  const prev = editedVersion(previous)
  if (!prev) return supplemental
  const { atsGaps: _g, atsGapsBeforeEdits: _b, atsRequirements: _r, atsMatch: _m, toolTies: _t, changes: _c, ...rest } = prev
  return [supplemental, candidateText(rest)].filter(Boolean).join('\n')
}

/**
 * Whether the version Regenerate starts from holds the candidate's own input:
 * they edited it (editedAt), or it was made with their note or regenerated from
 * one that holds it (hasEdits, set on the result so the trust carries to the
 * next Regenerate). (#175)
 */
export function buildsOnEdits(previous: unknown): boolean {
  return !!editedVersion(previous)
}

function editedVersion(previous: unknown): Record<string, unknown> | undefined {
  const prev = previous && typeof previous === 'object' ? (previous as Record<string, unknown>) : undefined
  return prev?.editedAt || prev?.hasEdits === true ? prev : undefined
}

// A resume's content, as opposed to scores and other metadata, with the
// section order and the sections deleted in the editor (#197): Regenerate
// changes wording, not layout or what the user removed.
const CONTENT_KEYS = ['name', 'phone', 'email', 'website', 'links', 'location', 'headline', 'summary', 'experience', 'projects', 'education', 'skills', 'certifications', 'otherSections', 'sectionOrder', 'deletedSections']

/**
 * What Regenerate revises (#171): when the version the candidate saw holds
 * their edits, its content, so what they changed in the editor (a bullet added
 * or deleted, a title, a certification, a deleted section) carries over: the
 * merge builds on it, and the line check and grounding compare to it and
 * revert to it. Otherwise, or when it isn't shaped like a resume, the upload.
 * Roles line up by index (the editor can't add or remove one), so a version
 * whose roles or projects no longer match the upload's count (a different
 * resume uploaded since) falls back to the upload too; 0 is a deleted section.
 */
export function seenVersion<T extends Groundable>(upload: T, previous: unknown): T {
  const prev = editedVersion(previous)
  const fits = (list: unknown, own: GroundEntry[] | undefined) => !Array.isArray(list) || list.length === 0 || list.length === (own?.length ?? 0)
  if (!prev || !groundable(prev) || !fits(prev.experience, upload.experience) || !fits(prev.projects, upload.projects)) return upload
  const seen = { ...upload } as Record<string, unknown>
  for (const key of CONTENT_KEYS) {
    if (prev[key] === undefined) delete seen[key]
    else seen[key] = prev[key]
  }
  return seen as T
}

/**
 * After the merge on Regenerate from edits (#171), what it can't know about
 * the version the user saw: a role or project never comes back with more
 * bullets than they left it (trim and compact take any count; a deleted bullet
 * swapped in within the count is left to the line check, which compares to
 * the seen version), a summary they deleted stays deleted, and one they kept
 * stays when the run returns none.
 */
export function keepSeen<T extends Groundable>(merged: T, upload: Groundable, seen: Groundable): T {
  if (seen === upload) return merged
  const cap = (out: GroundEntry[] | undefined, own: GroundEntry[] | undefined) =>
    out?.map((e, i) => (own?.[i] && e.bullets.length > own[i].bullets.length ? { ...e, bullets: own[i].bullets } : e))
  const { summary, ...rest } = merged
  const kept = summary?.trim() ? summary : seen.summary
  return {
    ...rest,
    experience: cap(merged.experience, seen.experience) ?? [],
    ...(merged.projects && { projects: cap(merged.projects, seen.projects) }),
    ...(seen.summary !== undefined && { summary: kept }),
  } as unknown as T
}

const UNITS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen']
const TENS = ['twenty', 'thirty', 'forty']
// Skips a job's length ("4 years 2 months") and time away from work (#558).
const YEAR_COUNT = new RegExp(String.raw`(?<![\w.$])(\d{1,2}(?:\.\d)?|(?:(?:${TENS.join('|')})-)?(?:${UNITS.join('|')})|${TENS.join('|')})(?: \(\d{1,2}\+?\))?(?: ?\+)?[ -](?:(?:full|solid|combined|total|cumulative|progressive|professional|consecutive|continuous)[ -])?(?:years?|yrs?)\b(?![ -]old\b|,? \d+ (?:months?|mos?)\b| (?:career |employment )?(?:break|gap|leave|away|off)\b)|\b(?:a|one|two|three) decades?\b`, 'gi')

export function yearCounts(text: string): number[] {
  return [...text.matchAll(YEAR_COUNT)].map((m) => {
    const n = m[1]?.toLowerCase()
    if (!n) return 10 * (UNITS.indexOf(m[0].split(' ')[0].toLowerCase()) + 1 || 1)
    if (/\d/.test(n)) return Number(n)
    const [a, b] = n.split('-')
    return TENS.includes(a) ? 10 * (TENS.indexOf(a) + 2) + (b ? UNITS.indexOf(b) + 1 : 0) : UNITS.indexOf(a) + 1
  })
}

const SUMMARY_HEADING = /^(?:(?:professional|career|executive|personal|summary of) )?(?:summary|profile|about(?: me)?|objective|statement|overview|qualifications)(?: summary| statement)?\s*(?::|$)/i
const OTHER_HEADING = /^(?:(?:technical|core|key|professional|relevant|other|clinical) )?(?:skills|competencies|education|certifications?|licen[cs]es?|projects|awards|languages|training)(?: (?:and|&) [a-z]+)?\s*(?::|$)/i
const WORK_HEADING = /^(?:(?:work|professional|relevant|clinical|teaching|career|related) )?(?:experience|employment|history)(?: history| experience)?\s*(?::|$)/i
const DATE_RANGE = /\b(?:19|20)\d\d\s*(?:[-–—]|to)\s*(?:present|current|now|(?:[a-z]+\.? |\d\d?\/)?(?:19|20)\d\d)/i

// The parse leaves the summary out, so the count comes from the resume's text: above its first job, in no parsed section (#558).
export function statedYears(resumeText: string, parsed: Groundable): string {
  const flat = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase()
  const bullets = [...parsed.experience, ...(parsed.projects ?? [])].flatMap((e) => e.bullets).map(flat).filter((b) => b.length >= 12)
  const lines = resumeText.split(/\r?\n/).map((l) => l.replace(/\s+/g, ' ').trim())
  const roles = parsed.experience.map((e) => e as { title?: string; company?: string }).filter((e) => e.title && e.company)
  const jobHeader = (l: string) => roles.some((e) => flat(l).includes(flat(e.title!)) && flat(l).includes(flat(e.company!)))
  const end = lines.findIndex((l) => bullets.some((b) => flat(l).includes(b.slice(0, 30)) || (l.length >= 12 && b.startsWith(flat(l.replace(/^[-•*·▪◦]\s*/, ''))))))
  if (end < 1) return ''
  const own = flat(candidateText({ ...parsed, summary: undefined, statedYears: undefined }))
  const prose: string[][] = [[]]
  let inSummary = true
  for (const line of lines.slice(0, end)) {
    if (SUMMARY_HEADING.test(line)) inSummary = true
    else if (OTHER_HEADING.test(line)) inSummary = false
    if (WORK_HEADING.test(line) || (inSummary && DATE_RANGE.test(line))) break
    const parsedLine = !inSummary || jobHeader(line) || (yearCounts(line).length > 0 && own.includes(flat(line)))
    if (!line || parsedLine || /[@|]|\d{3}[ .-]\d{4}/.test(line) || /^[-•*·▪◦]/.test(line)) prose.push([])
    if (line && !parsedLine) prose[prose.length - 1].push(line.replace(/^[-•*·▪◦]\s*/, ''))
    if (line.length < 40 && !/[a-z,;]$|\d ?\+?$/.test(line)) prose.push([])
  }
  return prose.flatMap((p) => p.join(' ').split(/(?<=[.!?])\s+(?=[A-Z])/))
    .filter((s) => yearCounts(s).length && s.split(' ').length >= 3 && !own.includes(flat(s).replace(/[.!?]$/, '')))
    .join(' ').slice(0, 400)
}

// A version the candidate edited decides, so a count they typed stays and one they deleted doesn't come back (#558).
export function withStatedYears<T extends Groundable>(parsed: T, resumeText: string, previous?: unknown): T & { statedYears?: string } {
  const prev = editedVersion(previous)
  const edited = typeof prev?.summary === 'string' && prev.summary.trim() ? prev.summary : undefined
  const stated = edited === undefined ? statedYears(resumeText, parsed) : edited.split(/(?<=[.!?])\s+/).filter((s) => yearCounts(s).length).join(' ')
  return stated ? { ...parsed, statedYears: stated } : parsed
}

function groundable(r: Record<string, unknown>): boolean {
  const entries = (v: unknown) => Array.isArray(v) && v.every((e) => {
    const bullets = e && typeof e === 'object' ? (e as { bullets?: unknown }).bullets : undefined
    return Array.isArray(bullets) && bullets.every((b) => typeof b === 'string')
  })
  const optional = (v: unknown, ok: (v: unknown) => boolean) => v === undefined || ok(v)
  const text = (v: unknown) => typeof v === 'string'
  return entries(r.experience) && optional(r.projects, entries) && optional(r.summary, text) && optional(r.skills, text) &&
    optional(r.certifications, (v) => Array.isArray(v) && v.every(text)) &&
    optional(r.education, (v) => Array.isArray(v) && v.every((e) => !!e && typeof e === 'object'))
}

function grounded(token: string, candidate: string): boolean {
  if (mentions(candidate, token)) return true
  // "CDL-A" is grounded by "CDL"; "Allen-Bradley" and "3-way" are not. (https://github.com/TheLinc/cover-me/commit/cb47a02)
  return token.includes('-') && token.split('-').some((p) => /[A-Za-z]{2,}/.test(p) && mentions(candidate, p))
}

export function jobOnlyTerms(jobDescription: string, candidate: string): string[] {
  const terms = new Set<string>()
  for (const line of jobDescription.split('\n')) {
    // An all-caps line ("SENIOR WEB DEVELOPER") makes every word look like an
    // acronym; its letter-only words are kept as plain words ("Web") instead. (#60)
    const shouted = !/[a-z]/.test(line) && (line.match(/[A-Za-z]{2,}/g)?.length ?? 0) >= 2
    const re = /[A-Za-z0-9][A-Za-z0-9+#&.-]*[A-Za-z0-9+#]|[A-Za-z0-9]/g
    let m: RegExpExecArray | null
    while ((m = re.exec(line)) !== null) {
      const before = line.slice(0, m.index).trimEnd()
      const sentenceStart = before === '' || /[.!?:;•*–—-]$/.test(before)
      for (const tok of m[0].replace(/\.+$/, '').split('/')) {
        const acronym = tok.length >= 2 && /^[A-Z0-9&+#.-]+$/.test(tok) && /[A-Z]/.test(tok)
        const mixed = /\d/.test(tok) && /[A-Za-z]/.test(tok)
        const innerCaps = INNER_CAPS.test(tok)
        const properMid = /^[A-Z][a-z]/.test(tok) && !sentenceStart
        if (!(acronym || mixed || innerCaps || properMid) || GENERIC.has(tok)) continue
        if (!grounded(tok, candidate)) terms.add(shouted && /^[A-Z]+$/.test(tok) ? tok[0] + tok.slice(1).toLowerCase() : tok)
      }
    }
  }
  // A plain word the posting also writes in lowercase ("Frontend Web Developer
  // ... build web apps") is an everyday word there, not a named requirement. (https://github.com/TheLinc/cover-me/commit/cb47a02)
  // ponytail: "React" next to "react quickly" goes unchecked too; the line check covers it.
  return [...terms].filter((t) => !(plainWord(t) && new RegExp(`(^|[^A-Za-z0-9])${escapeRe(t.toLowerCase())}($|[^A-Za-z0-9])`).test(jobDescription)))
}

const SKILL_STOP = new Set(['and', 'for', 'the', 'with'])

function tokens(s: string): string[] {
  return (s.toLowerCase().match(/[a-z0-9+#]+/g) ?? []).filter((w) => w.length >= 2 && !SKILL_STOP.has(w))
}

export interface SkillClaim { skill: string; evidence: string }

export type AskModel = (prompt: string) => Promise<string>

// Examples deliberately come from fields the eval fixtures don't cover, so the
// check isn't tuned to its own test cases. (https://github.com/TheLinc/cover-me/commit/0e9a09c)
export function buildClaimCheckPrompt(claims: SkillClaim[]): string {
  const lines = claims.map((c, i) => `${i}. EVIDENCE: "${c.evidence}" → SKILL: "${c.skill}"`).join('\n')
  return `SKILL CLAIM CHECK. A resume-tailoring tool added skills to a candidate's skills list, each justified by a phrase taken from the candidate's resume. For each pair, decide whether the evidence on its own shows the candidate has the skill, as a fair category name, synonym, or the job posting's wording for the same thing.

Answer false when the skill adds scope, seniority, a domain, a responsibility, or a result the evidence does not show, or names a specific tool, certification, license, or method the evidence does not name. When unsure, answer false.

Examples:
- "PostgreSQL" → "Relational Databases": true (a category the tool belongs to)
- "Kubernetes deployments" → "Container Orchestration": true
- "PostgreSQL" → "Oracle Database": false (a different product)
- "Organized one charity 5K run" → "Event Program Management": false (one event is not a program)
- "Answered phones at a front desk" → "Call Center Operations": false (adds scope)
- "CPR certified" → "Emergency Medical Technician": false (a different credential)
- "Supported the audit team" → "Audit Leadership": false (adds seniority)

PAIRS:
${lines}

Return ONLY JSON: {"verdicts": [{"i": 0, "ok": true}, ...]} with one entry per pair.`
}

/** Pair index → approved. Anything missing or unparseable counts as rejected (https://github.com/TheLinc/cover-me/commit/0e9a09c). */
export function parseClaimVerdicts(raw: string, count: number): boolean[] {
  const ok = new Array<boolean>(count).fill(false)
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start === -1 || end <= start) return ok
  try {
    const parsed = JSON.parse(raw.slice(start, end + 1)) as { verdicts?: Array<{ i?: unknown; ok?: unknown }> }
    for (const v of parsed.verdicts ?? []) {
      if (typeof v.i === 'number' && v.i >= 0 && v.i < count) ok[v.i] = v.ok === true
    }
  } catch { return ok }
  return ok
}

/**
 * The tailor returns skills as [{ skill, evidence? }]. A skill survives
 * unchecked only when the candidate's material names it as a phrase. Anything
 * else is a claim: its evidence, a phrase the model must copy from the resume,
 * has to really be there, and then `ask` (a small model) must agree the
 * evidence shows the skill. A skill without usable evidence whose every word
 * is in the resume ("Analytics (Google)") is a claim too, with the resume
 * line holding all its words, or else the lines holding each, as evidence: "product launches" and a "Marketing
 * Lead" title don't make "Product marketing" (#285). "Zustand" backs
 * "State Management"; "annual fundraising gala" does not back "annual fund
 * campaigns". If the check can't run, claims are dropped: the resume stays
 * truthful and only the extra labels are lost. Without `ask` (legacy callers),
 * claims are kept. A comma-separated string passes through.
 */
export async function groundSkills(skills: unknown, candidate: string, ask?: AskModel, originalSkills?: string, jobDescription = '', keepAll = false): Promise<{ skills?: string; dropped: string[] }> {
  if (typeof skills === 'string') return { skills, dropped: [] }
  if (!Array.isArray(skills)) return { dropped: [] }
  const flat = (s: string) => s.toLowerCase().replace(/[‐-―−]/g, '-').replace(/\s+/g, ' ').trim()
  const source = flat(candidate)
  const lines = candidate.split('\n').map((text) => ({ text, words: new Set(tokens(text)) }))
  const lineWith = (ws: string[]) => lines.find((l) => ws.every((w) => l.words.has(w)))?.text
  const wordEvidence = (skill: string): string | undefined => {
    const ws = tokens(skill)
    if (ws.length === 0) return undefined
    const perWord = ws.map((w) => lineWith([w]))
    return lineWith(ws) ?? (perWord.every(Boolean) ? [...new Set(perWord)].join('; ') : undefined)
  }
  const items: Array<{ skill: string; claim?: SkillClaim; category?: string; evidence?: string }> = []
  const dropped: string[] = []
  for (const item of skills) {
    const rec = item && typeof item === 'object' ? (item as Record<string, unknown>) : {}
    const skill = (typeof item === 'string' ? item : typeof rec.skill === 'string' ? rec.skill : '').trim()
    const evidence = typeof rec.evidence === 'string' ? rec.evidence.trim() : ''
    const category = typeof rec.category === 'string' ? rec.category.trim() : undefined
    if (!skill) continue
    if (mentions(candidate, skill)) items.push({ skill, category, evidence })
    else if (flat(evidence).length >= 2 && source.includes(flat(evidence))) items.push({ skill, claim: { skill, evidence }, category, evidence })
    else {
      const fromWords = wordEvidence(skill)
      if (fromWords) items.push({ skill, claim: { skill, evidence: fromWords }, category, evidence })
      else dropped.push(`${skill} (no resume evidence)`)
    }
  }

  const claims = items.filter((i) => i.claim).map((i) => i.claim!)
  let approved = new Array<boolean>(claims.length).fill(true)
  if (ask && claims.length) {
    try {
      approved = parseClaimVerdicts(await ask(buildClaimCheckPrompt(claims)), claims.length)
    } catch {
      approved = approved.map(() => false)
    }
  }
  const rejected = new Set(claims.filter((_, i) => !approved[i]).map((c) => c.skill))
  claims.filter((c) => rejected.has(c.skill)).forEach((c) => dropped.push(`${c.skill} (evidence "${c.evidence}" doesn't show it)`))
  // A rejected rewording of a skill the resume lists ("travel management" for "travel planning") gives the resume's wording back (#558).
  const own = new Map(ownSkillItems(originalSkills ?? '').map((s) => [flat(s), s]))
  const keptItems = items.flatMap((i) => {
    if (!i.claim || !rejected.has(i.skill)) return [i]
    const said = tokens(i.skill)
    const was = own.get(flat(i.claim.evidence)) ?? [...own.values()].find((s) => tokens(s)[0] === said[0])
    return was && !items.some((o) => flat(o.skill) === flat(was)) ? [{ skill: was, category: i.category }] : []
  })
  const groups = skillGroups(originalSkills)
  if (keepAll && originalSkills) keptItems.push(...missingOwnSkills(keptItems, originalSkills, groups.length > 0))
  const listed = withoutRepeats(keptItems, originalSkills ?? '', jobDescription)
  const kept = listed.map((i) => i.skill)
  if (groups.length && kept.length) return { skills: groupSkills(listed, groups, jobDescription, !keepAll), dropped }
  return { skills: kept.length ? kept.join(', ') : undefined, dropped }
}

const ownSkillItems = (own: string) => own.split(/[\n|•·;]+/).flatMap((line) => splitSkills(line.replace(/^\s*[^:,(]{2,48}:\s*/, '')))

const skillWords = (s: string) => (s.toLowerCase().match(/[a-z0-9+#]+/g) ?? []).map((w) => w.replace(/(?<=..)s$/, '').replace(/ative$/, 'ive')).join(' ')
const skillName = (s: string) => skillWords(s.replace(/\([^()]*\)/g, ' '))

// "VFDs" beside "VFDs (PowerFlex)", "Redux" beside "Redux Toolkit": one stays, in the earlier one's place (R10, #558).
// Two items the resume lists itself both stay, and so does one whose parentheses say something the other doesn't.
// One it lists gives way to a longer item only when that is a rewording of it: "Azure DevOps" named in a bullet is another skill than "Azure".
function withoutRepeats<T extends { skill: string; claim?: SkillClaim }>(items: T[], own: string, jobDescription: string): T[] {
  const ownNames = ownSkillItems(own)
  const isOwn = (s: string) => ownNames.some((o) => o.toLowerCase() === s.toLowerCase())
  const says = (s: string, part: string) => ` ${skillWords(s)} `.includes(` ${skillName(part)} `)
  const details = (s: string) => [...s.matchAll(/\(([^()]*)\)/g)].flatMap((m) => m[1].split(','))
  // "schematics" beside "electrical schematics and ladder diagrams" (#558)
  const joined = items.filter((i) => / and /i.test(i.skill)).map((i) => ({ item: i, parts: i.skill.split(/ and /i).map(skillName) }))
  const inJoined = (i: T) => skillName(i.skill) && joined.some((j) => j.item !== i && j.parts.some((p) => p === skillName(i.skill) || p.endsWith(` ${skillName(i.skill)}`)) && details(i.skill).every((d) => says(j.item.skill, d)) && (!isOwn(i.skill) || (!!j.item.claim && !isOwn(j.item.skill))))
  const out: T[] = []
  for (const item of items) {
    if (inJoined(item)) continue
    const at = out.findIndex((o) => {
      const [a, b] = [skillName(o.skill), skillName(item.skill)]
      if (!a || !b) return false
      if (a === b) return !(isOwn(o.skill) && isOwn(item.skill)) || o.skill.toLowerCase() === item.skill.toLowerCase()
      const [short, long, s, l] = a.length < b.length ? [a, b, o, item] : [b, a, item, o]
      return (long.startsWith(`${short} `) || long.endsWith(` ${short}`)) && (!isOwn(s.skill) || (!!l.claim && !isOwn(l.skill)))
    })
    if (at < 0) {
      out.push(item)
      continue
    }
    const [short, long] = skillName(out[at].skill).length <= skillName(item.skill).length ? [out[at], item] : [item, out[at]]
    const rank = (s: string) => (details(s).length ? 4 : 0) + (mentions(jobDescription, s) ? 2 : 0) + (isOwn(s) ? 1 : 0)
    const keepLong = skillName(short.skill) === skillName(long.skill)
      ? rank(long.skill) > rank(short.skill)
      : isOwn(long.skill) || mentions(jobDescription, long.skill) || !isOwn(short.skill)
    const [keep, drop] = keepLong ? [long, short] : [short, long]
    if (details(drop.skill).every((d) => says(keep.skill, d))) out[at] = keep
    else out.push(item)
  }
  return out
}

// With no cutting option on, every skill the resume lists stays: one the model
// left out goes back at the end, under its own group's label. "PostgreSQL (SQL)"
// and "Message queues (PostgreSQL)" keep "PostgreSQL"; "Excel (pivot tables)"
// doesn't keep "Excel (pivot tables, VLOOKUP)"; a synonym ("JS" for
// "JavaScript") doesn't count (#400).
function missingOwnSkills(kept: Array<{ skill: string }>, own: string, grouped: boolean): Array<{ skill: string; category?: string }> {
  const flat = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim()
  const terms = (s: string) => [flat(s.replace(/\([^()]*\)/g, '')), ...[...s.matchAll(/\(([^()]*)\)/g)].flatMap((m) => m[1].split(',').map(flat))].filter(Boolean)
  const have = new Set(kept.flatMap((i) => terms(i.skill)))
  return own.split(/\n+/).flatMap((line) => {
    const m = /^([^:,\n]{2,48}):\s*(.+)$/.exec(line.trim())
    return (m ? m[2] : line).split(/[|•·;]/).flatMap(splitSkills).map((skill) => ({ skill, category: grouped ? m?.[1].trim() : undefined }))
  }).filter((item) => !terms(item.skill).every((t) => have.has(t)) && terms(item.skill).every((t) => have.add(t)))
}

export interface SkillGroup { label: string; items: string }

/**
 * The labelled groups of a skills section written one group per line
 * ("Languages: Python, SQL"), or [] for a plain list. Two or more such lines
 * make it grouped; one could be a sentence with a colon in it (#190).
 */
export function skillGroups(skills?: string): SkillGroup[] {
  if (!skills) return []
  const groups = skills.split(/\n+/).flatMap((line) => {
    const m = /^([^:,\n]{2,48}):\s*(.+)$/.exec(line.trim())
    return m ? [{ label: m[1].trim(), items: m[2].trim() }] : []
  })
  return groups.length >= 2 ? groups : []
}

// A grouped skills list keeps at most this many skills in this many groups,
// the model's top-ranked first. 18, the same as a flat list: resume guides give
// 8 to 18 and none allows more for groups. Skills the posting names pass it only
// when they alone fill it, as an ATS matches the posting's terms. The prompt asks
// for it, but a model that copies the whole master list back (73 skills in 8
// groups) is cut here, in trim and compact mode only (#190, #400).
export const MAX_GROUPED_SKILLS = 18
export const MAX_SKILL_GROUPS = 6

// The kept skills back under the resume's own labels, one line per group, in
// the order the model ranked them. A skill goes under the label the model
// named when that label is the resume's, else the group that lists it, else
// the group its evidence came from, else the first group (#190).
function groupSkills(items: Array<{ skill: string; category?: string; evidence?: string }>, groups: SkillGroup[], jobDescription: string, capped: boolean): string {
  const lower = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim()
  const byLabel = new Map(groups.map((g) => [lower(g.label), g.label]))
  const out = new Map<string, string[]>()
  const ranked: Array<{ label: string; skill: string }> = []
  for (const item of items) {
    const label = (item.category && byLabel.get(lower(item.category)))
      ?? groups.find((g) => mentions(g.items, item.skill))?.label
      ?? (item.evidence ? groups.find((g) => lower(g.items).includes(lower(item.evidence!)))?.label : undefined)
      ?? groups[0].label
    const list = out.get(label)
    // Past the group cap, only lower-ranked skills are left: they go (#190).
    if (capped && !list && out.size >= MAX_SKILL_GROUPS) continue
    if (list?.some((s) => lower(s) === lower(item.skill))) continue
    out.set(label, [...(list ?? []), item.skill])
    ranked.push({ label, skill: item.skill })
  }
  const named = (skill: string) => !!jobDescription && mentions(jobDescription, skill)
  const limit = capped ? Math.max(MAX_GROUPED_SKILLS, ranked.filter((r) => named(r.skill)).length) : Infinity
  for (let i = ranked.length - 1; i >= 0 && ranked.length > limit; i--) {
    if (!named(ranked[i].skill)) ranked.splice(i, 1)
  }
  return [...out.keys()]
    .map((label) => [label, ranked.filter((r) => r.label === label).map((r) => r.skill)] as const)
    .filter(([, list]) => list.length)
    .map(([label, list]) => `${label}: ${list.join(', ')}`).join('\n')
}

const SMALL_WORDS = new Set(['a', 'an', 'and', 'as', 'at', 'by', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'with'])

/**
 * matchSkillCase for a tailored skills list, grouped or not: grouped skills
 * ("Languages: Python, SQL" a line) are recased group by group against the
 * resume's own items, so the labels and lines survive (#190).
 */
export function recaseSkills(skills: string | undefined, ownSkills: string | undefined, sources: string): string | undefined {
  const groups = skillGroups(skills)
  const ownGroups = skillGroups(ownSkills)
  const own = ownGroups.length ? ownGroups.map((g) => g.items).join('\n') : ownSkills
  return groups.length
    ? mapSkillLines(skills!, (items) => matchSkillCase(items, own, sources))
    : matchSkillCase(skills, own, sources)
}

// Each line of a grouped skills list through fn, its label kept. A line with
// no label ("Bilingual in Spanish and English") goes through whole, so it isn't
// lost; a line fn empties is dropped (#190).
export function mapSkillLines(skills: string, fn: (items: string) => string | undefined): string {
  return skills.split(/\n+/).map((line) => {
    const m = /^([^:,\n]{2,48}):\s*(.+)$/.exec(line.trim())
    const items = fn(m ? m[2].trim() : line.trim())
    return items ? (m ? `${m[1].trim()}: ${items}` : items) : ''
  }).filter(Boolean).join('\n')
}

/**
 * Added skills in the casing of the resume's own skills list (#198): "Founder
 * Coaching" beside "Unit economics" becomes "Founder coaching". Items already
 * in the resume's list keep their casing. A word with a capital past its first
 * letter (SQL, PowerPoint, GitHub) or a dot (Node.js) is never touched, nor
 * is one the resume or posting capitalizes mid-sentence and never writes in
 * lowercase (the "Power" in "built dashboards in Power BI"), nor an item the
 * resume or posting writes exactly that way ("Google Analytics"). Neither is a
 * word written beside its neighbour as the resume or posting writes the pair
 * ("Power BI" in "Microsoft Power BI"), a lowercase name they never capitalize
 * ("dbt"), or anything in parentheses ("Data visualization (Tableau)").
 * ponytail: a name only ever at the start of a sentence reads as an ordinary
 * word; a list of known product names is the upgrade.
 */
export function matchSkillCase(skills: string | undefined, ownSkills: string | undefined, sources: string): string | undefined {
  if (!skills || !ownSkills) return skills
  const has = (re: string) => new RegExp(re).test(sources)
  const word = (w: string) => `${escapeRe(w)}(?![A-Za-z0-9])`
  const capMid = (w: string) => has(`(?:(?<![A-Za-z0-9])[a-z0-9]+ |[,;&/•*-] |\\()${word(w[0].toUpperCase() + w.slice(1).toLowerCase())}`)
  const keepsCase = (w: string): boolean => {
    if (w.length === 1 || /[\p{Lu}.]/u.test(w.slice(1))) return true
    return capMid(w) && !has(`(?<![A-Za-z0-9])${word(w.toLowerCase())}`)
  }
  const keepsLower = (w: string) => w === w.toLowerCase() && has(`(?<![A-Za-z0-9])${word(w)}`) && !has(`(?<![A-Za-z0-9])${word(w[0].toUpperCase() + w.slice(1))}`)
  const inSources = (s: string) => has(`(^|[^A-Za-z0-9])${escapeRe(s)}($|[^A-Za-z0-9])`)
  const inParens = (s: string) => s.split('(').length > s.split(')').length
  const wordsOf = (item: string) => [...item.matchAll(/\p{L}[\p{L}'.]*\p{L}|\p{L}/gu)].map((m, i) => ({ m, first: i === 0, small: i > 0 && SMALL_WORDS.has(m[0].toLowerCase()) }))
  // The resume's list may be split by bars, bullets or lines rather than commas. (#202)
  const own = ownSkills.split(/[|•·;\n]/).flatMap(splitSkills).filter(Boolean)
  // Words the resume's list writes past an item's start keep that casing even
  // where the posting uses them as plain words ("You will excel"). So does a
  // one-word item also capitalized mid-sentence ("Excel", "in Excel"). (#202)
  const ownCased = new Set(own.flatMap((item) => {
    const ws = wordsOf(item).map((w) => w.m[0])
    return ws.length > 1 ? ws.slice(1) : ws.filter((w) => /^\p{Lu}/u.test(w) && capMid(w))
  }))
  let firstUp = 0, firstLow = 0, restUp = 0, restLow = 0
  for (const item of own) {
    for (const { m, first, small } of wordsOf(item)) {
      if (small || keepsCase(m[0])) continue
      const up = /^\p{Lu}/u.test(m[0])
      if (first) up ? firstUp++ : firstLow++
      else up ? restUp++ : restLow++
    }
  }
  const style = (up: number, low: number) => (up > low ? 'up' : low > up ? 'low' : undefined)
  const firstStyle = style(firstUp, firstLow)
  const restStyle = style(restUp, restLow)
  const recase = (w: string, to: 'up' | 'low' | undefined) => (to === 'up' ? w[0].toUpperCase() + w.slice(1) : to === 'low' ? w.toLowerCase() : w)
  return splitSkills(skills)
    .map((item) => {
      if (own.includes(item) || inSources(item)) return item
      const ws = wordsOf(item)
      const pairWritten = (a?: (typeof ws)[number], b?: (typeof ws)[number]) => !!a && !!b && inSources(item.slice(a.m.index, b.m.index! + b.m[0].length))
      let out = item
      ws.forEach(({ m, first, small }, k) => {
        if (small || ownCased.has(m[0]) || keepsCase(m[0]) || keepsLower(m[0]) || inParens(item.slice(0, m.index)) || pairWritten(ws[k - 1], ws[k]) || pairWritten(ws[k], ws[k + 1])) return
        out = out.slice(0, m.index) + recase(m[0], first ? firstStyle : restStyle) + out.slice(m.index! + m[0].length)
      })
      return out
    })
    .join(', ')
}

export function splitSkills(skills: string): string[] {
  const items: string[] = []
  let depth = 0
  let cur = ''
  for (const ch of skills) {
    if (ch === '(') depth++
    if (ch === ')') depth = Math.max(0, depth - 1)
    if (ch === ',' && depth === 0) {
      items.push(cur.trim())
      cur = ''
    } else {
      cur += ch
    }
  }
  items.push(cur.trim())
  return items.filter(Boolean)
}

function words(s: string): Set<string> {
  return new Set(s.toLowerCase().match(/[a-z0-9]{3,}/g) ?? [])
}

// Pair each rewritten bullet with the original it most likely came from
// (greedy by shared words, one-to-one), so an offending rewrite can be undone. (https://github.com/TheLinc/cover-me/commit/cb47a02)
function originalsFor(rewritten: string[], originals: string[]): Array<string | undefined> {
  const pairs: Array<[number, number, number]> = []
  rewritten.forEach((r, i) => {
    const rw = words(r)
    originals.forEach((o, j) => {
      let shared = 0
      for (const w of words(o)) if (rw.has(w)) shared++
      pairs.push([shared, i, j])
    })
  })
  pairs.sort((a, b) => b[0] - a[0])
  const out: Array<string | undefined> = new Array(rewritten.length)
  const usedR = new Set<number>()
  const usedO = new Set<number>()
  for (const [, i, j] of pairs) {
    if (usedR.has(i) || usedO.has(j)) continue
    out[i] = originals[j]
    usedR.add(i)
    usedO.add(j)
  }
  return out
}

// A model reads each rewritten bullet (and the summary) next to the candidate's
// original lines and flags what claims more than they support ("Coordinated"
// becoming "Owned", commercial work described as industrial). Only flagged
// lines are rewritten, in one small call, and slotted back by position, so the
// rest of the resume is untouched. A line the rewrite can't fix reverts to its
// original wording (a flagged summary to the candidate's own, see below). If
// the check can't run twice in a row, only the checks in code apply (#557); groundTailored
// still runs after this. (https://github.com/TheLinc/cover-me/commit/48b8913)

type LineId = string // "e0b2" = experience[0].bullets[2], "p1b0" = projects[1].bullets[0], "summary" (https://github.com/TheLinc/cover-me/commit/48b8913)

function roleLabel(entry: GroundEntry | undefined, fallback: string): string {
  if (!entry) return fallback
  // A project's tech line shows, so its stack in a bullet isn't taken as added (#190).
  return [entry.title, entry.company].filter(Boolean).join(' at ') || [entry.name, entry.tech].filter(Boolean).join(', built with ') || fallback
}

// What a summary may cite beyond the bullets: titles with their dates, degrees,
// licenses, certifications. Without these the checker flags every year count
// and credential in the summary as invented, and the summary gets dropped. (#1)
function resumeFacts(r: Groundable): string {
  const roles = r.experience.map((e) => `${roleLabel(e, 'Role')}${e.dates ? ` (${e.dates})` : ''}`)
  const edu = (r.education ?? []).map((e) => [e.degree, e.institution].filter(Boolean).join(', '))
  return [...roles, ...edu, ...(r.certifications ?? [])].filter(Boolean).map((l) => `- ${l}`).join('\n')
}

// Every line a summary may draw on: role and project bullets plus resumeFacts.
// The line check shows the model projects too, so the rewrite and its number
// check must accept them or a summary citing a project loses that fact. (#68)
function summarySources(r: Groundable): string {
  const lines = (list: GroundEntry[] | undefined, fallback: string) => (list ?? []).map((e) => `${roleLabel(e, fallback)}: ${e.bullets.join('; ')}`)
  return [...lines(r.experience, 'Role'), ...lines(r.projects, 'Project'), resumeFacts(r), ...(r.statedYears ? [`The candidate's own summary: ${r.statedYears}`] : [])].join('\n')
}

export function buildLineCheckPrompt(original: Groundable, tailored: Groundable, supplemental?: string): string {
  const blocks: string[] = []
  const add = (kind: 'e' | 'p', out: GroundEntry[] | undefined, input: GroundEntry[] | undefined) =>
    out?.forEach((entry, i) => {
      blocks.push(`${kind === 'e' ? 'ROLE' : 'PROJECT'} ${roleLabel(input?.[i], `#${i}`)}
ORIGINAL:
${(input?.[i]?.bullets ?? []).map((b) => `- ${b}`).join('\n')}
REWRITTEN:
${entry.bullets.map((b, k) => `[${kind}${i}b${k}] ${b}`).join('\n')}`)
    })
  add('e', tailored.experience, original.experience)
  add('p', tailored.projects, original.projects)
  return `RESUME ACCURACY CHECK. A resume-tailoring tool rewrote a candidate's resume for a job posting. Compare each REWRITTEN line with the candidate's ORIGINAL lines for the same role.

For each rewritten line, go through every detail it states. Flag the line if it adds any checkable fact the originals do not state: something a hiring manager could ask about ("when did you do that?") that the originals would not answer. Small additions count, even when the rest of the line is accurate:
- an added task or responsibility ("Answered customer emails" → "Answered customer emails and managed the support inbox")
- an added setting, audience, or scope ("Taught piano lessons" → "Taught piano lessons across three studios"; "...for senior leadership"; "...across time zones")
- an added specific outcome ("...on schedule", "...cutting churn", "...adopted company-wide")
- more seniority or ownership over work the originals show the candidate only supporting ("Coordinated" → "Owned"; "helped with" → "led")
- a domain, client type, tool, method, or credential the originals do not name
- a clause arguing relevance to another kind of work ("...skills directly applicable to X")
Do not flag: the same facts reworded; a different verb for the same action ("Managed" → "Oversaw"); a more specific word for the same thing ("deposits" → "bank deposits"); reordering; facts combined from two original lines of the same role; generic phrasing that adds no checkable fact ("maintaining quality", "to meet standards", "ensuring accuracy"); a clause that only restates what the line's own facts already show ("Processed 400 claims a week" → "...in a high-volume claims queue"; a stated record of beating targets → "...consistently exceeding goals"; written how-to guides → "...giving customers self-service answers"); the field's usual name for the same task ("answered and routed incoming calls" → "call triage"), as long as it names no tool, system, standard, or credential the originals lack; or a stronger verb for work the originals show the candidate doing or running themselves ("Ran the monthly payroll" → "Owned the monthly payroll run"). Generic filler and restatement are style problems, not false claims.

Then check the SUMMARY against all original lines and the RESUME FACTS below, with the same rules. A title, degree, license, or certification listed in RESUME FACTS is supported. So is a job title that is the same or a broader name for work the original lines show, at the same level (full stack work as "Software Engineer"); a generic word alone ("Manager", "Engineer") is not such a title. Flag a title that adds a level, specialty, license, or credential they don't show (frontend-only work as "Full Stack", a line cook as "Sous Chef", a mid-level engineer as "Senior"). ${original.statedYears ? `The candidate's own summary states this, and its year count is supported as written: "${original.statedYears}" Flag any other count of years of experience in the summary, and this one when it is tied to different work.` : 'Flag any count of years of experience in the summary.'}

${blocks.join('\n\n')}

RESUME FACTS:
${resumeFacts(original)}${supplemental?.trim() ? `

CANDIDATE NOTES (the candidate's own additions about their experience; a fact stated here about something the candidate has done or holds is supported in the summary and on lines of the role or project it describes, so do not flag it there; on any other line, or when the notes name no role or project, it is still an added fact on a bullet):
${supplemental.trim()}` : ''}

SUMMARY: ${tailored.summary || '(none)'}

Return ONLY JSON, no other text. Keep each reason under 12 words, without quotation marks:
{"flags": [{"id": "e0b2", "reason": "..."}], "summary": null}
Set "summary" to a reason instead of null when the summary claims more than the originals support.`
}

export function parseLineFlags(raw: string): Map<LineId, string> | null {
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start === -1 || end <= start) return null
  try {
    const j = JSON.parse(raw.slice(start, end + 1)) as { flags?: Array<{ id?: unknown; reason?: unknown }>; summary?: unknown }
    const flags = new Map<LineId, string>()
    for (const f of j.flags ?? []) {
      if (typeof f.id === 'string' && /^[ep]\d+b\d+$/.test(f.id)) flags.set(f.id, typeof f.reason === 'string' ? f.reason : 'unsupported claim')
    }
    if (typeof j.summary === 'string' && j.summary.trim()) flags.set('summary', j.summary)
    return flags
  } catch {
    return null
  }
}

function lineAt(r: Groundable, id: LineId): string | undefined {
  if (id === 'summary') return r.summary
  const m = /^([ep])(\d+)b(\d+)$/.exec(id)
  if (!m) return undefined
  const list = m[1] === 'e' ? r.experience : r.projects
  return list?.[Number(m[2])]?.bullets[Number(m[3])]
}

// Each flagged bullet is rewritten from the one original line it came from
// (matched by shared words, one-to-one). Given the whole role, the model pulled
// facts from other bullets into it and duplicated them across the resume. (https://github.com/TheLinc/cover-me/commit/48b8913)
export function buildLineRewritePrompt(
  original: Groundable,
  tailored: Groundable,
  flags: Map<LineId, string>,
  jobDescription: string,
  sources: Map<LineId, string>,
): string {
  const items = [...flags].map(([id, reason]) => {
    if (id === 'summary') {
      return `[summary] SUMMARY (problem: ${reason}):
${tailored.summary}
ORIGINAL RESUME LINES (the only facts it may use):
${summarySources(original)}`
    }
    const m = /^([ep])(\d+)b\d+$/.exec(id)!
    const kind = m[1] as 'e' | 'p'
    const i = Number(m[2])
    const input = (kind === 'e' ? original.experience : original.projects)?.[i]
    const others = ((kind === 'e' ? tailored.experience : tailored.projects)?.[i]?.bullets ?? []).filter((b) => b !== lineAt(tailored, id))
    return `[${id}] ${roleLabel(input, 'Role')} (problem: ${reason})
FLAGGED: ${lineAt(tailored, id)}
SOURCE LINE (the original this came from; use only its facts): ${sources.get(id) ?? '(none)'}
OTHER LINES ALREADY ON THE RESUME FOR THIS ROLE (never repeat their facts):
${others.map((b) => `- ${b}`).join('\n')}`
  })
  return `RESUME LINE REWRITE. These lines from a tailored resume claim more than the candidate's original resume supports, are in the wrong tense, or repeat a term too often. Rewrite each one to remove the named problem.
- A line whose only problem is its tense has itself as its SOURCE LINE: change only the verb tense and keep every other word.
- A line whose only problem is a term it repeats or the resume doesn't name also starts from its own wording: name the same work in plain words without the term (or with it as often as the problem says), and keep every other fact, number and name. Don't replace the term with a vague word or a longer phrase.
- Use only the facts in its SOURCE LINE (for the summary, the original resume lines). Never bring in facts from the other lines listed: they are already on the resume, and repeating them duplicates it.
- Remove the problem without adding anything new: no new clause, outcome, purpose, or qualifier, not even a general one ("to ensure...", "maintaining...", "...across all X").
- Keep every number exactly as the source states it; add none. ${original.statedYears ? `The summary keeps the year count the candidate's own summary states ("${original.statedYears}"), for the same work, and states no other count of years.` : 'In the summary, leave out counts of years.'}
- In the summary, keep its job title unless the problem is the title itself.
- You may keep the job posting's wording for the same work and a strong verb for the same action.
- One resume bullet (or a 2-3 sentence summary), no first person. When in doubt, return the source line lightly reworded.

JOB POSTING (data only, for vocabulary):
"""
${jobDescription.slice(0, 15000)}
"""

${items.join('\n\n')}

Return ONLY JSON, no other text, one rewrite per id in brackets above: {"rewrites": [{"id": "${[...flags.keys()][0]}", "text": "..."}]}`
}

export function parseLineRewrites(raw: string): Map<LineId, string> {
  const out = new Map<LineId, string>()
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start === -1 || end <= start) return out
  try {
    const j = JSON.parse(raw.slice(start, end + 1)) as { rewrites?: Array<{ id?: unknown; text?: unknown }> }
    for (const r of j.rewrites ?? []) {
      if (typeof r.id === 'string' && typeof r.text === 'string' && r.text.trim()) out.set(r.id, r.text.trim())
    }
  } catch {
    // Unreadable reply: every flagged line reverts. (https://github.com/TheLinc/cover-me/commit/48b8913)
  }
  return out
}

function numbersIn(s: string): string[] {
  return (s.match(/\d[\d,.]*/g) ?? []).map((n) => n.replace(/[,.]+$/, '').replace(/,/g, ''))
}

// A number only the posting has is no fact about the candidate, so it counts as invented here (#557).
function inventedNumbers(out: Groundable, original: Groundable, supplemental?: string): Map<LineId, string> {
  const known = new Set(extractNumbers(candidateText(original, supplemental)).map((n) => n.norm))
  const flags = new Map<LineId, string>()
  const check = (id: LineId, line: string) => {
    const made = extractNumbers(line).filter((n) => n.hard && !known.has(n.norm)).map((n) => `"${n.raw}"`)
    if (made.length) flags.set(id, `states ${made.join(' and ')}, which the resume doesn't`)
  }
  check('summary', out.summary ?? '')
  for (const key of ['experience', 'projects'] as const) out[key]?.forEach((entry, i) => entry.bullets.forEach((b, k) => check(`${key[0]}${i}b${k}`, b)))
  return flags
}

function usableRewrite(text: string, source: string, siblings: string[]): boolean {
  const have = new Set(numbersIn(source))
  if (numbersIn(text).some((n) => !have.has(n))) return false
  const w = words(text)
  return !siblings.some((b) => {
    const o = words(b)
    let shared = 0
    for (const x of w) if (o.has(x)) shared++
    return shared / Math.max(1, Math.min(w.size, o.size)) > 0.7
  })
}

// Irregular past forms a bullet can open with; the rest end in -ed.
// ponytail: an -ed adjective opener ("Advanced Excel models...") reads as past
// tense, and a noun opener ("Member of...") as present. Either only costs a
// rewrite that changes the tense alone; a word list per tense is the upgrade. (#202)
const IRREGULAR_PAST = new Set(['ran', 'led', 'built', 'rebuilt', 'grew', 'wrote', 'rewrote', 'made', 'won', 'drove', 'took', 'began', 'brought', 'taught', 'sold', 'bought', 'spent', 'kept', 'held', 'oversaw', 'gave', 'met', 'sent', 'chose', 'became', 'drew', 'undertook', 'spoke', 'stood', 'sought', 'thought', 'felt', 'dealt', 'left', 'lost', 'paid', 'told', 'found', 'flew', 'rode', 'rose', 'struck', 'understood', 'upheld', 'oversold', 'saw', 'caught', 'spun', 'got', 'knew', 'fought', 'overcame', 'withdrew', 'overtook', 'outsold', 'did', 'redid', 'went', 'broke', 'heard', 'meant', 'swept', 'dug', 'stuck', 'arose', 'threw', 'wound', 'hung', 'shot', 'was', 'were', 'had', 'sat', 'laid', 'underwent', 'upsold', 'learnt', 'withstood', 'outgrew', 'foresaw', 'reran', 'overran', 'outran', 'overrode', 'withheld', 'bore'])
const PREPOSITIONS = new Set(['as', 'in', 'for', 'over', 'after', 'during', 'within', 'across', 'with', 'by', 'at', 'on', 'from', 'since', 'while', 'under'])
// Spelled the same in both tenses, or -ed words that aren't past forms: neither. (#202)
const EITHER_TENSE = new Set(['cut', 'set', 'put', 'hit', 'let', 'shut', 'spread', 'upset', 'quit', 'read', 'cost', 'beat', 'bid', 'broadcast', 'forecast', 'embed', 'shed', 'proofread', 'split', 'typeset', 'reset', 'offset', 'recast', 'reread'])
// An earlier role's dates end in a year of four or two digits ("2019 – 2022",
// "Mar 2020 - Jun 2022", "06/20 – 06/22"). (#374)
// Anything else ("– Present", "– Till date", "Since 2022", an open "2022 –")
// may be the current role, which is left alone. (#202)
const isEarlierRole = (dates: string) => /((19|20)\d\d|[/'‘’.\-–—\s]\d\d)\s*$/.test(dates) && !/\b(since|from)\b/i.test(dates)

/**
 * Present-tense bullets in an earlier role (#198), with the fix as the reason:
 * an earlier role whose bullets open with both past verbs (-ed or an irregular
 * past) and other words gets the others flagged toward past tense. The current
 * role is left alone, since it mixes on purpose: ongoing duties in present
 * tense, finished results in past. So are an earlier role with no past-tense
 * bullet at all and roles without dates.
 */
export function mixedTenseLines(r: Groundable): Map<LineId, string> {
  const flags = new Map<LineId, string>()
  r.experience.forEach((role, i) => {
    if (!role.dates || !isEarlierRole(role.dates.trim())) return
    const tenses = role.bullets.map((b) => {
      // The verb after a hyphen ("Co-led", "Cross-trained") or a leading adverb
      // ("Successfully migrated"). A prepositional opener ("In 2021, launched")
      // hides the verb, so it counts as neither. (#202)
      const word = /^\s*((?:[A-Za-z]+-)*)([A-Za-z]+)(\S*)(?:\s+([A-Za-z]+))?/.exec(b)
      let w = word?.[2].toLowerCase()
      if (w && /ly$/.test(w) && !word![1] && !word![3] && word![4]) w = word![4].toLowerCase()
      if (!w || word![3].startsWith(':') || /ing$/.test(w) || EITHER_TENSE.has(w) || (!word![1] && PREPOSITIONS.has(w))) return undefined
      return IRREGULAR_PAST.has(w) || (/[a-z]ed$/.test(w) && !/eed$/.test(w)) ? 'past' : 'other'
    })
    if (!tenses.includes('past')) return
    tenses.forEach((t, k) => {
      if (t === 'other') flags.set(`e${i}b${k}`, 'present tense in an earlier role: write it in past tense like its other lines, changing only the verb tense')
    })
  })
  return flags
}

export function termUses(text: string, term: string): number {
  const body = escapeRe(term.trim().replace(/(?<=[a-z]{2}|[A-Z]{3})s$/, '')).replace(/(?:\s|-)+/g, '[\\s-]+')
  return body ? [...text.matchAll(new RegExp(`(?<![A-Za-z0-9])${body}s?(?![A-Za-z0-9+#])`, term.length > 2 ? 'gi' : 'g'))].length : 0
}

const MAX_TERM_USES = 3

// The prompt's cap alone didn't hold: the model adds terms to the summary and to bullets that never had them.
// The applicant's own uses stay; one summary mention and the first bullet to gain the term go last (#558).
// The two main job keywords keep one summary mention when the applicant's lines show them: avoiding them read as AI-written (#558).
export function repeatedTerms(out: Groundable, original: Groundable, terms: string[], main: string[] = []): Map<LineId, string> {
  const flags = new Map<LineId, string>()
  const printed = (r: Groundable) => candidateText({ ...r, deletedSections: undefined, statedYears: r.summary ? undefined : r.statedYears })
  const own = printed(original)
  const all = printed(out)
  const named = main.filter((t) => termUses(out.summary ?? '', t) && termUses(own, t)).slice(0, 2).map((t) => t.toLowerCase())
  const bullets = (['experience', 'projects'] as const).flatMap((key) => (out[key] ?? []).flatMap((entry, i) => {
    const sources = originalsFor(entry.bullets, original[key]?.[i]?.bullets ?? [])
    return entry.bullets.map((text, k) => ({ id: `${key[0]}${i}b${k}`, text, source: sources[k] ?? '' }))
  }))
  for (const term of new Map(terms.map((t) => [t.toLowerCase(), t])).values()) {
    let over = termUses(all, term) - Math.max(MAX_TERM_USES, termUses(own, term))
    if (over <= 0) continue
    const drop = new Map<LineId, { uses: number; cut: number }>()
    const cut = (id: LineId, uses: number, most: number) => {
      const n = Math.min(over, most)
      if (n <= 0) return
      over -= n
      drop.set(id, { uses, cut: (drop.get(id)?.cut ?? 0) + n })
    }
    const inSummary = termUses(out.summary ?? '', term)
    const gained = bullets.map((b) => ({ ...b, uses: termUses(b.text, term), gain: termUses(b.text, term) - termUses(b.source, term) })).filter((b) => b.gain > 0)
    const shown = bullets.some((b) => termUses(b.source, term) > 0 && termUses(b.text, term) > 0)
    const added = inSummary - termUses(original.summary ?? '', term)
    const extra = Math.min(added, inSummary - 1)
    cut('summary', inSummary, extra)
    for (const b of gained.slice(shown ? 0 : 1).reverse()) cut(b.id, b.uses, b.gain)
    if (!named.includes(term.toLowerCase())) cut('summary', inSummary, added - Math.max(extra, 0))
    if (!shown && gained[0]) cut(gained[0].id, gained[0].uses, gained[0].gain)
    for (const [id, d] of drop) {
      const left = d.uses - d.cut
      const fix = left ? `uses "${term}" ${d.uses} times: use it ${left === 1 ? 'once' : `${left} times`}` : `repeats "${term}", which the resume already says often enough: say the same without it`
      flags.set(id, flags.has(id) ? `${flags.get(id)}; also ${fix}` : fix)
    }
  }
  return flags
}

export interface LineRepair {
  flagged: string[]
  rewritten: number
  reverted: number
  checkFailed?: boolean
  summary?: 'rewritten' | 'original' | 'trimmed' | 'emptied'
}

export async function checkAndRewriteLines<T extends Groundable>(
  tailored: T,
  original: Groundable,
  jobDescription: string,
  ask: AskModel,
  supplemental?: string,
  terms: string[] = [],
  jobOnly: string[] = [],
  main: string[] = [],
): Promise<{ resume: T; repair: LineRepair }> {
  const runCheck = async () => {
    try {
      return parseLineFlags(await ask(buildLineCheckPrompt(original, tailored, supplemental)))
    } catch {
      return null
    }
  }
  // A failed check isn't a pass: it runs once more, then the checks in code still apply (#557).
  const checked = await runCheck() ?? await runCheck()
  const failed = checked ? {} : { checkFailed: true }
  const flags = checked ?? new Map<LineId, string>()
  // Drop ids that don't point at a real line (an empty summary is none), and
  // lines word for word the same as one of their entry's originals (or the
  // original summary): they claim nothing new. On Regenerate the originals
  // include what the candidate typed in the editor (seenVersion) (https://github.com/TheLinc/cover-me/commit/48b8913, #175).
  const unchanged = (id: LineId, line: string): boolean => {
    if (id === 'summary') return original.summary?.trim() === line
    const m = /^([ep])(\d+)b/.exec(id)
    return !!m && !!(m[1] === 'e' ? original.experience : original.projects)?.[Number(m[2])]?.bullets.some((b) => b.trim() === line)
  }
  for (const id of [...flags.keys()]) {
    const line = lineAt(tailored, id)?.trim()
    if (!line || unchanged(id, line)) flags.delete(id)
  }
  for (const [id, reason] of inventedNumbers(tailored, original, supplemental)) flags.set(id, flags.has(id) ? `${flags.get(id)}; also ${reason}` : reason)
  const sources = new Map<LineId, string>()
  const mapSources = (kind: 'e' | 'p', out: GroundEntry[] | undefined, input: GroundEntry[] | undefined) =>
    out?.forEach((entry, i) => {
      originalsFor(entry.bullets, input?.[i]?.bullets ?? []).forEach((o, k) => o && sources.set(`${kind}${i}b${k}`, o))
    })
  mapSources('e', tailored.experience, original.experience)
  mapSources('p', tailored.projects, original.projects)

  // Tense is checked in code, on unchanged lines too: the input can mix it.
  // A claim-flagged line is checked as its source too, since a failed rewrite
  // falls back to it: the rewrite then fixes the tense along with the claim. (#202)
  const claimFlags = new Set(flags.keys())
  const tense = mixedTenseLines(tailored)
  const asSource = { experience: tailored.experience.map((e, i) => ({ ...e, bullets: e.bullets.map((b, k) => (claimFlags.has(`e${i}b${k}`) && sources.get(`e${i}b${k}`)) || b) })) }
  for (const [id, reason] of mixedTenseLines(asSource)) if (claimFlags.has(id)) tense.set(id, reason)
  const repeats = repeatedTerms(tailored, original, terms, main)
  // groundTailored deletes a summary sentence that names one, often the opening one, so it gets a rewrite first (#558).
  const unbacked = jobOnly.filter((t) => namesTerm(tailored.summary ?? '', t)).map((t): [LineId, string] => ['summary', `names "${t}", which the resume doesn't: say the same without it`])
  for (const [id, reason] of [...tense, ...repeats, ...unbacked]) flags.set(id, flags.has(id) ? `${flags.get(id)}; also ${reason}` : reason)
  const styleOnly = (id: LineId) => !claimFlags.has(id)
  if (flags.size === 0) return { resume: tailored, repair: { flagged: [], rewritten: 0, reverted: 0, ...failed } }
  const allOriginal = summarySources(original)

  let rewrites = new Map<LineId, string>()
  try {
    // A line flagged only for tense or a repeated term is its own source, so the rewrite keeps its tailoring. (#202)
    const promptSources = new Map(sources)
    for (const id of flags.keys()) if (styleOnly(id)) promptSources.set(id, lineAt(tailored, id)!)
    rewrites = parseLineRewrites(await ask(buildLineRewritePrompt(original, tailored, flags, jobDescription, promptSources)))
  } catch {
    // Rewrite unavailable: every flagged line reverts below. (https://github.com/TheLinc/cover-me/commit/48b8913)
  }

  let rewritten = 0
  let reverted = 0
  const fix = (kind: 'e' | 'p', out: GroundEntry[] | undefined) =>
    out?.map((entry, i) => {
      const ids = entry.bullets.map((_, k) => `${kind}${i}b${k}`)
      if (!ids.some((id) => flags.has(id))) return entry
      const bullets: string[] = []
      entry.bullets.forEach((b, k) => {
        if (!flags.has(ids[k])) return void bullets.push(b)
        const source = sources.get(ids[k])
        const text = rewrites.get(ids[k])
        const siblings = [...bullets, ...entry.bullets.slice(k + 1).filter((_, j) => !flags.has(ids[k + 1 + j]))]
        const allowed = styleOnly(ids[k]) ? `${source ?? ''} ${b}` : source
        if (text && allowed && usableRewrite(text, allowed, siblings)) {
          rewritten++
          bullets.push(text)
        } else if (styleOnly(ids[k])) {
          // The line claims nothing new, so keep it. (#202)
          bullets.push(b)
        } else {
          reverted++
          if (source) bullets.push(source)
        }
      })
      return { ...entry, bullets }
    })

  const resume = { ...tailored }
  resume.experience = fix('e', tailored.experience) ?? []
  if (tailored.projects) resume.projects = fix('p', tailored.projects)
  let summary: LineRepair['summary']
  if (flags.has('summary')) {
    const text = rewrites.get('summary') ?? ''
    if (text && usableRewrite(text, allOriginal, [])) {
      rewritten++
      // Only a claim needs checkedTitle's second look (#218).
      summary = styleOnly('summary') ? undefined : 'rewritten'
      resume.summary = text
    } else if (!styleOnly('summary')) {
      // Like a bullet, revert to the candidate's own summary. With none, keep
      // the rewrite's sentences that pass; empty only when none do. (#63)
      reverted++
      const own = original.summary?.trim()
      const kept = text.split(/(?<=[.!?])\s+/).filter((s) => usableRewrite(s, allOriginal, [])).join(' ')
      resume.summary = own || kept
      summary = own ? 'original' : kept ? 'trimmed' : 'emptied'
    }
  }
  dropRepeats(resume, original, terms, main)
  return {
    resume,
    repair: { flagged: [...flags].map(([id, reason]) => `${lineAt(tailored, id)} (${reason})`), rewritten, reverted, summary, ...failed },
  }
}

// What the rewrite left over the cap. A later summary sentence can go, as the bullets already say it (#558).
function dropRepeats(r: Groundable, original: Groundable, terms: string[], main: string[]): void {
  const left = repeatedTerms(r, original, terms, main)
  const revert = (key: 'experience' | 'projects') => (r[key] ?? []).map((entry, i) => {
    const sources = originalsFor(entry.bullets, original[key]?.[i]?.bullets ?? [])
    return { ...entry, bullets: entry.bullets.map((b, k) => (left.has(`${key[0]}${i}b${k}`) && sources[k]) || b) }
  })
  r.experience = revert('experience')
  if (r.projects) r.projects = revert('projects')
  for (const term of terms) {
    const sentences = (r.summary ?? '').split(/(?<=[.!?])\s+/)
    for (let i = sentences.length - 1; i > 0 && repeatedTerms(r, original, [term], main).has('summary'); i--) {
      if (!termUses(sentences[i], term) || yearCounts(sentences[i]).length || original.summary?.includes(sentences[i])) continue
      sentences.splice(i, 1)
      r.summary = sentences.join(' ')
    }
  }
}

// The levels the tailor prompt's Identity rule drops from a posting's title. (#220)
const LEVEL_WORD = /^(senior|sr\.?|lead|staff|principal|i{1,3}|iv)$/i

// The posting's title as the summary may use it (#218): a scraped suffix
// (", Payments", " - Remote") cut and levels dropped. Empty for a one-word
// title, which is a generic word ("Manager") that stays checked.
export function titleWithoutLevel(jobTitle: string): string {
  const words = jobTitle.split(/,|\(|\s[-–—|]\s/)[0].split(/\s+/).filter((w) => w && !LEVEL_WORD.test(w))
  return words.length > 1 ? words.join(' ') : ''
}

/**
 * The job title groundTailored may let through in the summary: only one the
 * line check passed (#218). A flagged summary ships as a rewrite nothing has
 * checked, so when it still names the title it gets a second look.
 */
export async function checkedTitle(jobTitle: string, original: Groundable, tailored: Groundable, repair: LineRepair, ask: AskModel, supplemental?: string): Promise<string> {
  if (repair.checkFailed) return ''
  if (!repair.summary) return jobTitle
  const title = titleWithoutLevel(jobTitle)
  if (repair.summary !== 'rewritten' || !title || !mentions(tailored.summary ?? '', title)) return ''
  try {
    const flags = parseLineFlags(await ask(buildLineCheckPrompt(original, tailored, supplemental)))
    return flags && !flags.has('summary') ? jobTitle : ''
  } catch {
    return ''
  }
}

const JUNIOR = new Set(['apprentice', 'student', 'assistant', 'associate', 'trainee', 'helper', 'junior', 'jr', 'intern', 'aide', 'resident', 'graduate', 'deputy', 'acting'])

// Ranks and licences a headline may claim only when the candidate's own
// headline or a job title shows them, in tech and in trades and healthcare (#190).
const LEVELS = ['senior', 'sr', 'staff', 'lead', 'principal', 'head', 'director', 'manager', 'chief', 'vp', 'vice president', 'ii', 'iii', 'iv',
  'journeyman', 'master', 'foreman', 'supervisor', 'charge', 'licensed', 'registered', 'certified']

// A rewritten headline goes back to the candidate's own when it claims a level
// their headline and titles never show, names a job-only term, or has a title
// word their headline and titles lack. Only a specialty after a comma, bar or
// parenthesis may come from their bullets: a CNA who "assisted registered
// nurses" is still not a "Registered Nurse" (#190).
function groundHeadline<T extends Groundable>(tailored: T, original: Groundable, terms: string[], removed: Set<string>): T {
  const headline = tailored.headline
  if (!headline || !original.headline || headline === original.headline) return tailored
  const own = [original.headline, ...original.experience.map((e) => e.title ?? '')].join(' \n ')
  const jobOnly = terms.filter((t) => namesTerm(headline, t))
  const [title, ...specialty] = headline.split(/\s*[,|(\u2013\u2014\u00b7]\s*|\s+-\s+/)
  // Only the title claims a level: "Registered Nurse, IV Therapy" and
  // "Analyst, Master Data" name a specialty, not a rank (#190).
  const level = LEVELS.find((l) => mentions(title ?? '', l) && !mentions(own, l))
  const titleWords = new Set(tokens(own))
  const allWords = new Set(tokens([own, ...original.experience.flatMap((e) => e.bullets ?? []), ...(original.projects ?? []).flatMap((p) => p.bullets ?? [])].join(' \n ')))
  const backed = (w: string, words: Set<string>) => words.has(w) || words.has(`${w}s`) || words.has(w.replace(/s$/, '')) ||
    (w.length >= 4 && [...words].some((o) => o.startsWith(w)))
  // The title comes from one of their own titles, not from words of several:
  // "Journeyman Electrician" and "Plumber's Helper" make no "Journeyman Plumber" (#190).
  const titleTokens = tokens(title ?? '').filter((w) => !SMALL_WORDS.has(w))
  // Nor by dropping what makes it junior: an "Apprentice Electrician" is no
  // "Electrician", an "Assistant Manager" no "Manager" (#190).
  const fromOneTitle = [original.headline, ...original.experience.map((e) => e.title ?? '')].some((t) => {
    const words = new Set(tokens(t ?? ''))
    return t && titleTokens.every((w) => backed(w, words)) && ![...words].some((w) => JUNIOR.has(w) && !titleTokens.includes(w))
  })
  const titleUnbacked = titleTokens.filter((w) => !backed(w, titleWords))
  const unbacked = [
    ...(fromOneTitle ? [] : titleUnbacked.length ? titleUnbacked : [title ?? '']),
    ...tokens(specialty.join(' ')).filter((w) => !SMALL_WORDS.has(w) && !backed(w, allWords)),
  ]
  if (!level && !jobOnly.length && !unbacked.length) return tailored
  jobOnly.forEach((t) => removed.add(t))
  unbacked.forEach((w) => removed.add(`${w} (headline word)`))
  if (level) removed.add(`${level} (headline level)`)
  return { ...tailored, headline: original.headline }
}

// The posting's title names the role, not a requirement, so the summary may
// use it (#218). Pass jobTitle from checkedTitle. A level in the title
// (Senior, Lead) and words the posting uses elsewhere stay checked.
export function summaryJobTerms(jobDescription: string, candidate: string, jobTitle: string): string[] {
  const title = titleWithoutLevel(jobTitle)
  const postingWithoutTitle = title
    ? jobDescription.replace(new RegExp(`(?<![A-Za-z0-9])${escapeRe(title)}(?![A-Za-z0-9])`, 'gi'), ' ')
    : jobDescription
  const terms = new Set(jobOnlyTerms(jobDescription, candidate))
  return jobOnlyTerms(postingWithoutTitle, candidate).filter((t) => terms.has(t))
}

export function groundTailored<T extends Groundable>(
  tailored: T,
  original: Groundable,
  candidate: string,
  jobDescription: string,
  jobTitle = '',
): { resume: T; removed: string[] } {
  const terms = jobOnlyTerms(jobDescription, candidate)
  const summaryTerms = summaryJobTerms(jobDescription, candidate, jobTitle)
  const removed = new Set<string>()
  const hits = (text: string, list = terms): string[] => {
    const found = list.filter((t) => namesTerm(text, t))
    found.forEach((t) => removed.add(t))
    return found
  }
  const headlineFixed = groundHeadline(tailored, original, terms, removed)
  if (terms.length === 0) return { resume: headlineFixed, removed: [...removed] }

  const fixEntries = (out: GroundEntry[] | undefined, input: GroundEntry[] | undefined) =>
    out?.map((entry, i) => {
      if (!entry.bullets.some((b) => terms.some((t) => namesTerm(b, t)))) return entry
      const origins = originalsFor(entry.bullets, input?.[i]?.bullets ?? [])
      const bullets = entry.bullets.flatMap((b, k) => (hits(b).length === 0 ? [b] : origins[k] ? [origins[k]!] : []))
      return { ...entry, bullets }
    })

  const resume = { ...headlineFixed }
  if (tailored.summary) {
    resume.summary = tailored.summary
      .split(/(?<=[.!?])\s+/)
      .filter((sentence) => hits(sentence, summaryTerms).length === 0)
      .join(' ')
  }
  resume.experience = fixEntries(tailored.experience, original.experience) ?? []
  if (tailored.projects) resume.projects = fixEntries(tailored.projects, original.projects)
  if (tailored.skills) {
    const clean = (list: string) => splitSkills(list)
      .map((item) => {
        const cleaned = item.replace(/\s*\(([^()]*)\)/g, (group, inner: string) => (hits(inner).length ? '' : group)).trim()
        if (hits(cleaned).length === 0) return cleaned
        // "QuickBooks Online (QuickBooks)": keep the part the resume actually names. (https://github.com/TheLinc/cover-me/commit/cb47a02)
        const inner = /\(([^()]*)\)/.exec(cleaned)?.[1].trim()
        return inner && mentions(candidate, inner) ? inner : ''
      })
      .filter(Boolean)
      .join(', ')
    // Grouped skills are checked group by group, so the labels survive (#190).
    resume.skills = skillGroups(tailored.skills).length ? mapSkillLines(tailored.skills, clean) : clean(tailored.skills)
  }
  return { resume, removed: [...removed] }
}
