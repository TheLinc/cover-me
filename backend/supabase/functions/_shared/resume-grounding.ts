// Grounding guard for tailored resumes. Mirrored byte-for-byte:
//   extension/src/lib/ai/resume-grounding.ts ⇄ backend/supabase/functions/_shared/resume-grounding.ts
// scripts/check-prompt-sync.mjs fails the build if the copies drift.
//
// The tailor prompt forbids naming anything the candidate lacks, yet the model
// still copies job-posting requirements into the output ("ACLS" in a nurse's
// skills, "TIG (GTAW)" for a stick welder, "Hazmat Tanker Driver" for a tanker
// driver). This removes them in code.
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
// doesn't name as a phrase must be backed by resume text, and the resume
// check in resume-writer.ts judges whether that text shows it (#285, #653).

interface GroundEntry { bullets: string[]; groups?: Array<{ heading: string; at: number }>; title?: string; company?: string; name?: string; tech?: string; dates?: string }
export interface Groundable {
  headline?: string
  summary?: string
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
 * writer builds on it, and the resume check and grounding compare to it and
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

export function keepSeen<T extends Groundable>(merged: T, upload: Groundable, seen: Groundable): T {
  if (seen === upload) return merged
  const cap = (out: GroundEntry[] | undefined, own: GroundEntry[] | undefined) =>
    out?.map((e, i) => (own?.[i] && e.bullets.length > own[i].bullets.length ? { ...e, bullets: own[i].bullets, groups: own[i].groups } : e))
  const { summary, ...rest } = merged
  const kept = summary?.trim() ? summary : seen.summary
  return {
    ...rest,
    experience: cap(merged.experience, seen.experience) ?? [],
    ...(merged.projects && { projects: cap(merged.projects, seen.projects) }),
    ...(seen.summary !== undefined && { summary: kept }),
  } as unknown as T
}

// "St. Luke's" and "Harbor Foods Inc. who led" don't end a sentence, and removing half of one prints a fragment (#653).
export const sentences = (s: string) => s.split(/(?<=[.!?])(?<!\b(?:St|Mt|Ft|Dr|Mr|Mrs|Ms|No|vs|approx|e\.g|i\.e|[A-Z]\.[A-Z]|(?:at|for|with|by) [A-Z])\.)\s+(?![a-z])/)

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

// "Emergency Severity Index (ESI)" in the posting is the resume's own "ESI" spelled out (R8, #653).
function withoutSpelledOut(jobDescription: string, candidate: string): string {
  let out = jobDescription
  for (const [, words, short] of jobDescription.matchAll(/((?:[A-Z][A-Za-z]*[ -]){2,8})\(([A-Z]{2,8})\)/g)) {
    const full = words.trim().split(/[ -]/).slice(-short.length)
    if (full.map((w) => w[0]).join('') === short && mentions(candidate, short)) out = out.replace(new RegExp(full.join('[ -]'), 'g'), short)
  }
  return out
}

export function jobOnlyTerms(jobDescription: string, candidate: string): string[] {
  const terms = new Set<string>()
  for (const line of withoutSpelledOut(jobDescription, candidate).split('\n')) {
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
  // ponytail: "React" next to "react quickly" goes unchecked too; the resume check covers it.
  return [...terms].filter((t) => !(plainWord(t) && new RegExp(`(^|[^A-Za-z0-9])${escapeRe(t.toLowerCase())}($|[^A-Za-z0-9])`).test(jobDescription)))
}

const SKILL_STOP = new Set(['and', 'for', 'the', 'with'])

function tokens(s: string): string[] {
  return (s.toLowerCase().match(/[a-z0-9+#]+/g) ?? []).filter((w) => w.length >= 2 && !SKILL_STOP.has(w))
}

const TOOL_KIND = /^(?:CRM|ERP|POS|EHR|EMR|ATS|HRIS|CMS|LMS|WMS|PMS|TMS|BI|Systems?|Software|Tools?|Platforms?|Technology|Applications)$/
export const OTHER_SKILLS = 'Other skills'

export interface SkillClaim { skill: string; evidence: string; was?: string }

export type AskModel = (prompt: string) => Promise<string>

// "Friendly" in a skills list is a claim nobody can check, so it's left to the bullets (R10, #653).
const TRAIT = /^((very |highly )?(organi[sz]ed|friendly|positive|patient|reliable|dependable|punctual|motivated|self[- ]motivated|self[- ]starter|hard[- ]?work(ing|er)|quick learner|fast learner|team[- ]player|detail[- ]oriented|attention to detail|people person|good listener|work ethic|strong work ethic|multitask(ing|er)|communication|communicator|teamwork|collaboration|interpersonal)( skills)?)$/i

export function groundSkills(skills: unknown, candidate: string, originalSkills?: string, jobDescription = '', keepAll = false, oneParagraph = false): { skills?: string; dropped: string[]; claims: SkillClaim[] } {
  if (!Array.isArray(skills)) return { dropped: [], claims: [] }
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
  const own = ownSkillItems(originalSkills ?? '')
  const jobOnly = jobOnlyTerms(jobDescription, candidate)
  for (const item of skills) {
    const rec = item && typeof item === 'object' ? (item as Record<string, unknown>) : {}
    const named = (typeof item === 'string' ? item : typeof rec.skill === 'string' ? rec.skill : '').trim()
    const evidence = typeof rec.evidence === 'string' ? rec.evidence.trim() : ''
    // "EHR (Epic)" names the posting's kind of tool beside theirs, and the check decides whether it is one (R1, #653).
    const kind = !!evidence && named.endsWith(`(${evidence})`)
    const category = typeof rec.category === 'string' ? rec.category.trim() : undefined
    if (!named) continue
    // The posting's "AutoCAD Civil 3D" is the resume's "Civil 3D", and its "AP/AR" is their "accounts payable" and "accounts receivable" (#653).
    const foreign = !kind && jobOnly.some((t) => namesTerm(named, t))
    const inName = foreign && own.find((s) => mentions(named, bareSkill(s)))
    const parts = foreign && !inName ? [...splitSkills(evidence), ...evidence.split(/[,;&/]|\band\b/i)].map(flat) : []
    const letters = foreign && !inName ? named.split(/[^A-Za-z]+/).filter((t) => /^[A-Z]{2,}$/.test(t)) : []
    const shown = own.filter((s) => parts.includes(flat(s)) || letters.includes(bareSkill(s).split(/[\s-]+/).map((w) => w[0]?.toUpperCase()).join('')))
    if (shown.length) {
      items.push(...shown.map((s) => ({ skill: s, category })))
      continue
    }
    const skill = inName || named
    if (mentions(candidate, skill)) items.push({ skill, category, evidence })
    else if (flat(evidence).length >= 2 && source.includes(flat(evidence))) items.push({ skill, claim: { skill, evidence }, category, evidence })
    else {
      const fromWords = wordEvidence(skill)
      if (fromWords) items.push({ skill, claim: { skill, evidence: fromWords }, category, evidence })
      else dropped.push(`${skill} (no resume evidence)`)
    }
  }

  // The resume's own wording, for a claim the check rejects ("travel planning" for "travel management", #558).
  const claims = items.flatMap(({ claim }) => {
    if (!claim) return []
    const was = own.find((s) => flat(s) === flat(claim.evidence))
      ?? own.find((s) => tokens(s)[0] === tokens(claim.skill)[0]) ?? own.find((s) => mentions(claim.evidence, bareSkill(s)))
    return [{ ...claim, ...(was && { was }) }]
  })
  // "NetSuite ERP" over QuickBooks claims a tool; "CRM" over Salesforce only says what it is (R1, R10, #653).
  const officeApps = /\b(?:Excel|PowerPoint)\b/.test(candidate)
  const unheld = (label: string) => (officeApps && /^Microsoft (?:Office|365)$/i.test(label) ? [] : [...jobOnly.filter((t) => namesTerm(label, t)), ...jobOnlyTerms(`x ${label}`, candidate).filter((t) => !plainWord(t))].filter((t) => !TOOL_KIND.test(t)))
  // "Backend and AI" keeps "Backend" and "Agile delivery" keeps "Delivery", or Python on a Python job prints under "Other skills" (R1, R10, #557).
  const heldSide = (side: string) => {
    let rest = side
    for (let t = unheld(rest); t.length; t = unheld(rest)) {
      const first = t.find((x) => rest.toLowerCase().startsWith(`${x.toLowerCase()} `))
      if (!first) return ''
      rest = rest.slice(first.length + 1)
    }
    if (TOOL_KIND.test(rest.replace(/^[a-z]/, (c) => c.toUpperCase()))) return ''
    return rest === side || (!SMALL_WORDS.has(rest.split(' ')[0].toLowerCase()) && /^[A-Za-z][A-Za-z ]*$/.test(rest)) ? rest : ''
  }
  const heldLabel = (label: string) => (unheld(label).length ? label.split(/\s+(?:and|&|\/)\s+/i).map(heldSide).filter(Boolean).join(' and ').replace(/^[a-z](?=[a-z])/, (c) => c.toUpperCase()) : label)
  if (!skillGroups(originalSkills).length) for (const i of items) if (i.category) i.category = heldLabel(i.category) || undefined
  const labels = [...new Set(items.flatMap((i) => (i.category && i.category.length <= 40 && !/[:,]/.test(i.category) ? [i.category] : [])))]
  const groups = skillGroups(originalSkills).length || keepAll || oneParagraph || items.length < 8 || labels.length < 2 ? skillGroups(originalSkills) : [...new Set([...labels, OTHER_SKILLS])].map((label) => ({ label, items: '' }))
  if (originalSkills) items.push(...missingOwnSkills(items, originalSkills, groups.length > 0).flatMap((i) => {
    if (keepAll) return [i]
    const name = bareSkill(i.skill)
    if (items.some((k) => / and /i.test(k.skill) && k.skill.split(/ and /i).some((p) => skillName(p) === skillName(name)))) return []
    if (!mentions(jobDescription, name)) return []
    if (items.some((k) => k.evidence && flat(k.evidence) === flat(i.skill) && skillName(k.skill) === skillName(name) && details(k.skill).some((d) => !says(i.skill, d)) && details(i.skill).every((d) => says(k.skill, d) || !mentions(jobDescription, d.trim())))) return []
    return [{ ...i, skill: items.some((k) => mentions(i.skill, k.skill)) ? name : i.skill }]
  }))
  const listed = withoutRepeats(keepAll ? items : items.filter((i) => !TRAIT.test(bareSkill(i.skill))), originalSkills ?? '', jobDescription)
  const kept = listed.map((i) => i.skill)
  if (groups.length && kept.length) return { skills: groupSkills(listed, groups, jobDescription, !keepAll), dropped, claims }
  return { skills: kept.length ? kept.join(', ') : undefined, dropped, claims }
}

const ownSkillItems = (own: string) => own.split(/[\n|•·;]+/).flatMap((line) => splitSkills(line.replace(/^\s*[^:,(]{2,48}:\s*/, '')))

export const bareSkill = (s: string) => s.replace(/\s*\([^()]*\)/g, '').trim()
const skillWords = (s: string) => (s.toLowerCase().match(/[a-z0-9+#]+/g) ?? []).map((w) => w.replace(/(?<=..)s$/, '').replace(/ative$/, 'ive')).join(' ')
const skillName = (s: string) => skillWords(s.replace(/\([^()]*\)/g, ' '))
const says = (s: string, part: string) => ` ${skillWords(s)} `.includes(` ${skillName(part)} `)
const details = (s: string) => [...s.matchAll(/\(([^()]*)\)/g)].flatMap((m) => m[1].split(','))

// "VFDs" beside "VFDs (PowerFlex)", "Redux" beside "Redux Toolkit": one stays, in the earlier one's place (R10, #558).
// Two items the resume lists itself both stay, and so does one whose parentheses say something the other doesn't.
// One it lists gives way to a longer item only when that is a rewording of it: "Azure DevOps" named in a bullet is another skill than "Azure".
function withoutRepeats<T extends { skill: string; claim?: SkillClaim }>(items: T[], own: string, jobDescription: string): T[] {
  const ownNames = ownSkillItems(own)
  const isOwn = (s: string) => ownNames.some((o) => o.toLowerCase() === s.toLowerCase())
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

// "PostgreSQL (SQL)"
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
// groups) is cut here, except on Regenerate from edits (#190, #400).
export const MAX_GROUPED_SKILLS = 18
export const MAX_SKILL_GROUPS = 6

function groupSkills(items: Array<{ skill: string; category?: string; evidence?: string }>, groups: SkillGroup[], jobDescription: string, capped: boolean): string {
  const lower = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim()
  const byLabel = new Map(groups.map((g) => [lower(g.label), g.label]))
  const out = new Map<string, string[]>()
  const ranked: Array<{ label: string; skill: string }> = []
  for (const item of items) {
    const label = (item.category && byLabel.get(lower(item.category)))
      ?? groups.find((g) => mentions(g.items, item.skill))?.label
      ?? (item.evidence ? groups.find((g) => lower(g.items).includes(lower(item.evidence!)))?.label : undefined)
      ?? (item.category ? undefined : byLabel.get(lower(items.find((o) => o.category && mentions(o.skill, item.skill))?.category ?? '')))
      ?? groups.find((g) => g.label === OTHER_SKILLS)?.label
      ?? groups[0].label
    const list = out.get(label)
    // Past the group cap, only lower-ranked skills are left: they go (#190).
    if (capped && !list && label !== OTHER_SKILLS && [...out.keys()].filter((l) => l !== OTHER_SKILLS).length >= MAX_SKILL_GROUPS) continue
    if (list?.some((s) => lower(s) === lower(item.skill))) continue
    out.set(label, [...(list ?? []), item.skill])
    ranked.push({ label, skill: item.skill })
  }
  const named = (skill: string) => !!jobDescription && mentions(jobDescription, skill)
  const limit = capped ? Math.max(MAX_GROUPED_SKILLS, ranked.filter((r) => named(r.skill)).length) : Infinity
  for (let i = ranked.length - 1; i >= 0 && ranked.length > limit; i--) {
    if (!named(ranked[i].skill)) ranked.splice(i, 1)
  }
  return [...out.keys()].sort((a, b) => Number(a === OTHER_SKILLS) - Number(b === OTHER_SKILLS))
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
  const restStyle = firstStyle === 'low' ? 'low' : style(restUp, restLow)
  const recase = (w: string, to: 'up' | 'low' | undefined) => (to === 'up' ? w[0].toUpperCase() + w.slice(1) : to === 'low' ? w.toLowerCase() : w)
  return splitSkills(skills)
    .map((item, at) => {
      const listed = own.findIndex((s) => s.toLowerCase() === item.toLowerCase())
      if (listed > 0) return own[listed]
      const lower = item && item[0].toLowerCase() + item.slice(1)
      if (firstStyle === 'low' && lower !== item && (inSources(lower) || (at > 0 && listed === 0 && / [a-z]/.test(item) && has(`(?<![A-Za-z0-9])${word(lower.split(' ')[0])}`)))) return lower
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

export type LineId = string // "e0b2" = experience[0].bullets[2], "p1b0" = projects[1].bullets[0], "summary" (https://github.com/TheLinc/cover-me/commit/48b8913)

export function numbersIn(s: string): string[] {
  return (s.match(/\d[\d,.]*/g) ?? []).map((n) => n.replace(/[,.]+$/, '').replace(/,/g, ''))
}

export function wordNumbers(s: string): string[] {
  return [...UNITS, ...TENS].flatMap((w, i) => (mentions(s, w) ? [String(i < UNITS.length ? i + 1 : 10 * (i - UNITS.length + 2))] : []))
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
const STATED_ONCE = /\b(?:break|gap|leave|time off|away|sabbatical|hiatus|pause[ds]?|return(?:ing|ed)?|car(?:e|ed|ing) for|caregiv\w+|raising|raised a|parent\w*|maternity|paternity|licen[cs]\w*|certifi\w+|registered|degree|diploma|bachelor\w*|graduat\w+|B\.?(?:A|Sc?|Com|Eng)|M\.?(?:A|Sc?|BA)|Ph\.?D|speaks?|fluent|bilingual|languages?|clearance|veteran|relocat\w+|moving)\b/i
const printed = (r: Groundable) => candidateText({ ...r, deletedSections: undefined })
const namedTwice = (out: Groundable, own: string, main: string[]) => main.filter((t) => termUses(out.summary ?? '', t) && termUses(own, t)).slice(0, 2).map((t) => t.toLowerCase())

// The prompt's cap alone didn't hold: the model adds terms to the summary and to bullets that never had them.
// The applicant's own uses stay; one summary mention and the first bullet to gain the term go last (#558).
// The two main job keywords keep one summary mention when the applicant's lines show them: avoiding them read as AI-written (#558).
export function repeatedTerms(out: Groundable, original: Groundable, terms: string[], main: string[] = [], jobTitle = ''): Map<LineId, string> {
  const flags = new Map<LineId, string>()
  const own = printed(original)
  const all = printed(out)
  const named = namedTwice(out, own, main)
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
    // Never the title of the job they want: the check cut "Credentialing" out of it to save a repeat (R2, R9, #653).
    const inSummary = termUses(withoutGoal(out.summary ?? '', jobTitle), term)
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

export function trimRepeats(r: Groundable, original: Groundable, terms: string[], main: string[], jobTitle = ''): void {
  const own = printed(original)
  const ownItems = ownSkillItems(original.skills ?? '').map((s) => s.toLowerCase())
  for (const term of terms) {
    // "Payroll, payroll tax reporting": theirs stays, and the bullets already show the other (R9, R10, #653).
    const most = Math.max(MAX_TERM_USES, termUses(own, term)) + (namedTwice(r, own, main).includes(term.toLowerCase()) ? 1 : 0)
    const listed = ownSkillItems(r.skills ?? '').filter((s) => termUses(s, term))
    for (const extra of listed.slice().reverse().filter((s) => !ownItems.includes(s.toLowerCase()) && !/[()]/.test(s)).slice(0, listed.length - 1)) {
      if (termUses(printed(r), term) > most) r.skills = mapSkillLines(r.skills!, (items) => splitSkills(items).filter((s) => s !== extra).join(', '))
    }
    const said = sentences(r.summary ?? '')
    for (let i = said.length - 1; i > 0 && repeatedTerms(r, original, [term], main, jobTitle).has('summary'); i--) {
      // A career break, a degree or a language said nowhere else would go with it (R3, R18, #653).
      if (!termUses(withoutGoal(said[i], jobTitle), term) || yearCounts(said[i]).length || STATED_ONCE.test(said[i]) || original.summary?.includes(said[i])) continue
      said.splice(i, 1)
      r.summary = said.join(' ')
    }
  }
  if (r.skills && !skillGroups(original.skills).length) r.skills = r.skills.replace(/\n([^:\n]+): (\1)(?=\n|$)/gi, ', $2')
}

const LEVEL_WORD = /^(senior|sr\.?|lead|staff|principal|i{1,3}|iv)$/i

// The posting's title as the summary may use it (#218): a scraped suffix
// (", Payments", " - Remote") cut and levels dropped. Empty for a one-word
// title, which is a generic word ("Manager") that stays checked.
export function titleWithoutLevel(jobTitle: string): string {
  const words = jobTitle.split(/,|\(|\s[-–—|]\s/)[0].split(/\s+/).filter((w) => w && !LEVEL_WORD.test(w))
  return words.length > 1 ? words.join(' ') : ''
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
// use it (#218) once the resume check has passed it. A level in the title
// (Senior, Lead) and words the posting uses elsewhere stay checked.
export function summaryJobTerms(jobDescription: string, candidate: string, jobTitle: string): string[] {
  const title = titleWithoutLevel(jobTitle)
  const postingWithoutTitle = title
    ? jobDescription.replace(new RegExp(`(?<![A-Za-z0-9])${escapeRe(title)}(?![A-Za-z0-9])`, 'gi'), ' ')
    : jobDescription
  const terms = new Set(jobOnlyTerms(jobDescription, candidate))
  return jobOnlyTerms(postingWithoutTitle, candidate).filter((t) => terms.has(t))
}

export const WANTS = /\b(?:looking|seeking|aiming|hoping|ready|(?:moving|stepping)(?: up)? into)\b/i
const GOAL_LEAD = new RegExp(`${WANTS.source}(?: (?:to|for|do|take|move|step|grow|on|up|into|this|the|same|kind|of|work|as|be|become))* an? `, 'gi')

// "Looking to do this work as a Payroll Lead" says what they want, so it's no claim and its words need no proof (R2, #653).
// Only the words of the posting's own title count, so nothing else can hide in it.
export function goalPhrase(summary: string, jobTitle: string): string | undefined {
  const wanted = new Set(tokens(jobTitle))
  if (!wanted.size) return undefined
  for (const lead of summary.matchAll(GOAL_LEAD)) {
    const from = lead.index + lead[0].length
    let to = from
    let next = from
    for (const word of summary.slice(from).matchAll(/([^\s.,;()]+)\s*/g)) {
      const named = tokens(word[1])
      const otherNumber = /\d/.test(word[1]) && !jobTitle.toLowerCase().includes(word[1].toLowerCase())
      if (from + word.index !== next || otherNumber || !named.every((w) => wanted.has(w))) break
      next += word[0].length
      if (named.length) to = from + word.index + word[1].length
    }
    if (to > from) return summary.slice(lead.index, to)
  }
  return undefined
}

export const withoutGoal = (text: string, jobTitle: string) => text.replace(goalPhrase(text, jobTitle) ?? '', '')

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
      const fixed = entry.bullets.map((b, k) => (hits(b).length === 0 ? b : origins[k]))
      const groups = entry.groups?.map((g) => ({ ...g, at: fixed.slice(0, g.at).filter((b) => b !== undefined).length }))
      return { ...entry, bullets: fixed.filter((b) => b !== undefined), ...(groups && { groups }) }
    })

  const resume = { ...headlineFixed }
  if (tailored.summary) {
    resume.summary = sentences(tailored.summary)
      .filter((sentence) => hits(withoutGoal(sentence, jobTitle), summaryTerms).length === 0)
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
