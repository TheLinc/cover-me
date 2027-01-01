import { scoreFromMatch, strArr, type KeywordMatch } from './ai/ats-score'
import { escapeRe, mentions, splitSkills, titleWithoutLevel } from './ai/resume-grounding'
import { canPlace, clearsRequirement, coverTies, placeTie, tieLabel, unplaceTie, type ToolTie } from './ai/tool-ties'
import { findAnswer, isCredential, namesSkill, usedChoice } from './facts'
import { type Answer, skillKey } from './experience'
import { contactParts } from './pdf/contact'
import { asPrinted } from './pdf/groups'
import { orderedSections, type PlacedSection, type StandardSection } from './pdf/sections'
import type { DeletedSection, SectionKey } from './pdf/types'
import type { TailoredHistoryEntry, TailoredResume } from '../types'
import { changeTailoredHistory, getTailoredHistory } from './storage'
import { openPanel } from './tab-state'

// Every piece of text the PDF prints, as one string (#118).
function resumeText(saved: TailoredResume): string {
  const r = asPrinted(saved)
  return [
    r.name, r.headline, ...contactParts(r), r.summary, r.skills,
    ...(r.experience ?? []).flatMap((e) => [e.title, e.company, e.location, e.dates, ...(e.groups ?? []).map((g) => g.heading), ...(e.bullets ?? [])]),
    ...(r.projects ?? []).flatMap((p) => [p.name, p.tech, p.link, ...(p.bullets ?? [])]),
    ...(r.education ?? []).flatMap((e) => [e.institution, e.degree, e.location, e.dates, ...(e.bullets ?? [])]),
    ...(r.certifications ?? []),
    ...(r.otherSections ?? []).flatMap((s) => [s.heading, ...(s.lines ?? []),
      ...(s.entries ?? []).flatMap((e) => [e.name, e.subtitle, e.link, e.dates, ...(e.bullets ?? [])])]),
  ].filter(Boolean).join('\n')
}

// The ATS gaps an edit hasn't filled: a gap goes once its keyword appears in
// the resume as a word of its own, in any case. No re-score: that's a model call (#118).
export function remainingGaps(gaps: string[] | undefined, resume: TailoredResume): string[] {
  const text = resumeText(resume)
  return (gaps ?? []).filter((g) => !mentions(text, g))
}

export type PostingTitle = { title: string; shorter: boolean }

export function postingTitleInSummary(resume: TailoredResume, jobTitle: string): PostingTitle | undefined {
  const title = titleWithoutLevel(jobTitle)
  const summary = resume.summary ?? ''
  const unclaimed = (t: string) => !resume.experience.some((e) => mentions(e.title, t))
  if (!title || !resume.experience.length || !unclaimed(title)) return undefined
  if (mentions(summary, title)) return { title, shorter: false }
  // Shorter forms count only at the opening: further in, "in Test" from "Software Engineer in Test" is everyday prose (#253).
  const opening = summary.trim().replace(/^an?\s+/i, '')
  const opensWith = (t: string) => opening.toLowerCase().startsWith(t.toLowerCase()) && !/[a-z0-9]/i.test(opening[t.length] ?? '')
  const form = shorterForms(title).find((t) => opensWith(t) && unclaimed(t))
  return form ? { title: form, shorter: true } : undefined
}

// 2^(n-1) forms, so a long scraped title with no separator gets none (#253).
function shorterForms(title: string): string[] {
  const words = title.split(' ')
  const last = words.pop()
  if (words.length > 6) return []
  const subsets = words.reduce<string[][]>((sets, w) => [...sets, ...sets.map((s) => [...s, w])], [[]])
  return subsets
    .filter((s) => s.length && s.length < words.length)
    .map((s) => [...s, last].join(' '))
}

// The edit as saved: the draft's text, the score from before any edit, and
// the gaps the text hasn't filled, measured against the gaps that score found
// (atsGapsBeforeEdits), so deleting a keyword in a later edit brings its gap back (#118).
export function editedResume(scored: TailoredResume, draft: TailoredResume, now = new Date()): TailoredResume {
  const before = scored.atsGapsBeforeEdits ?? scored.atsGaps
  const { atsScore: _score, atsGaps: _gaps, atsGapsBeforeEdits: _before, ...text } = draft
  return {
    ...text,
    ...(scored.atsScore !== undefined && { atsScore: scored.atsScore }),
    ...(before && { atsGaps: remainingGaps(before, draft), atsGapsBeforeEdits: before }),
    editedAt: now.toISOString(),
  }
}

type BulletChange = NonNullable<TailoredResume['changes']>['bullets'][number]

export function restoreBullet(r: TailoredResume, change: BulletChange, now = new Date()): TailoredResume {
  const { from, to, at } = change
  if (!from || !to || !r.changes) return r
  const originals = from.split('\n')
  let found = false
  let added = 0
  const swap = <E extends { bullets: string[]; groups?: Array<{ heading: string; at: number }> }>(e: E, label: string): E => {
    if (found || label !== at) return e
    const i = e.bullets.findIndex((b) => b.trim() === to.trim())
    if (i < 0) return e
    found = true
    // One original can be split into two bullets, and it comes back once (#653).
    const back = originals.filter((o) => !e.bullets.includes(o) || o === to)
    added = back.length
    const groups = e.groups?.map((g) => (g.at > i ? { ...g, at: g.at + back.length - 1 } : g))
    return { ...e, bullets: e.bullets.flatMap((b, j) => (j === i ? back : [b])), ...(groups && { groups }) }
  }
  const experience = r.experience.map((e) => swap(e, [e.title, e.company].filter(Boolean).join(', ')))
  const projects = r.projects?.map((p) => swap(p, p.name ?? ''))
  if (!found) return r
  const c = r.changes
  const changes = {
    ...c,
    reworded: c.reworded - 1,
    unchanged: c.unchanged + (change.moved ? 0 : added),
    bullets: c.bullets.flatMap((b) => (b.at !== at || b.from !== from || b.to !== to ? [b] : b.moved ? [{ at, to: from, moved: true }] : [])),
  }
  return editedResume(r, { ...r, experience, ...(projects && { projects }), changes }, now)
}

type AddedTie = NonNullable<TailoredResume['toolTies']>[number]

const sameTie = (a: ToolTie) => (b: ToolTie) => tieLabel(a).toLowerCase() === tieLabel(b).toLowerCase()
const withTie = (list: AddedTie[] = [], tie: AddedTie) =>
  list.some(sameTie(tie)) ? list.map((t) => (sameTie(tie)(t) ? tie : t)) : [...list, tie]

export function tieGaps(r: TailoredResume, tie: ToolTie): string[] {
  return canPlace(r, tie) ? (r.atsGaps ?? []).filter((g) => !r.atsRequirements?.includes(g) && clearsRequirement(g, [tie])) : []
}

// Ties the tailor suggests go on the resume. One the user removed before is left off, so it can be added back here (#455).
export function addTies(r: TailoredResume, declined: ToolTie[]): TailoredResume {
  const { toolTies, ...rest } = r
  return (toolTies ?? []).reduce((acc: TailoredResume, tie) => {
    if (!declined.some(sameTie(tie))) return addTie(acc, tie)
    return tieGaps(acc, tie).length ? { ...acc, toolTies: withTie(acc.toolTies, { skill: tie.skill, via: tie.via, points: tie.points, removed: true }) } : acc
  }, rest)
}

export function addTie(r: TailoredResume, tie: AddedTie): TailoredResume {
  const gaps = tieGaps(r, tie)
  if (!gaps.length) return r
  const placed = placeTie(r, tie)
  const skills = r.changes?.skills ?? { added: [], removed: [], reordered: false }
  const atsScore = r.atsScore === undefined ? undefined : Math.min(100, r.atsScore + tie.points)
  return {
    ...placed,
    ...(atsScore !== undefined && { atsScore }),
    atsGaps: r.atsGaps!.filter((g) => !gaps.includes(g)),
    ...(r.atsGapsBeforeEdits && { atsGapsBeforeEdits: r.atsGapsBeforeEdits.filter((g) => !gaps.includes(g)) }),
    ...(r.changes && placed.skills !== r.skills && { changes: { ...r.changes, skills: { ...skills, added: [...skills.added, tieLabel(tie)] } } }),
    toolTies: withTie(r.toolTies, { skill: tie.skill, via: tie.via, points: (atsScore ?? 0) - (r.atsScore ?? 0), gaps }),
  }
}

export function undoTie(r: TailoredResume, tie: AddedTie): TailoredResume {
  const unplaced = unplaceTie(r, tie)
  const gaps = remainingGaps(tie.gaps, unplaced)
  const skills = r.changes?.skills
  return {
    ...unplaced,
    ...(r.atsScore !== undefined && gaps.length && { atsScore: Math.max(0, r.atsScore - tie.points) }),
    atsGaps: [...(r.atsGaps ?? []), ...gaps],
    ...(r.atsGapsBeforeEdits && { atsGapsBeforeEdits: [...r.atsGapsBeforeEdits, ...gaps] }),
    ...(r.changes && skills && { changes: { ...r.changes, skills: { ...skills, added: skills.added.filter((s) => s !== tieLabel(tie)) } } }),
    toolTies: withTie(r.toolTies, { skill: tie.skill, via: tie.via, points: tie.points, removed: true }),
  }
}

const sameText = (a: string) => (b: string) => a.toLowerCase() === b.toLowerCase()

function coverTerms(m: KeywordMatch, terms: string[]): KeywordMatch {
  const met = (k: string) => terms.some(sameText(k))
  const tier = (covered: unknown, missing: unknown) => [[...strArr(covered), ...strArr(missing).filter(met)], strArr(missing).filter((k) => !met(k))]
  const [tier1Covered, tier1Missing] = tier(m.tier1Covered, m.tier1Missing)
  const [tier2Covered, tier2Missing] = tier(m.tier2Covered, m.tier2Missing)
  return { ...m, tier1Covered, tier1Missing, tier2Covered, tier2Missing }
}

function skillPoints(r: TailoredResume, gap: string): number {
  if (!r.atsMatch) return 0
  const ties = (r.toolTies ?? []).filter((t) => !t.removed)
  const m = coverTerms(coverTies(r.atsMatch, ties), (r.addedSkills ?? []).map((s) => s.gap ?? s.skill))
  return scoreFromMatch(coverTerms(m, [gap])).score - scoreFromMatch(m).score
}

function lastLine(skills: string, skill: string): string {
  const list = skills.replace(/[\s,]+$/, '')
  return list ? `${list}${list.endsWith(':') ? ' ' : ', '}${skill}` : skill
}

const lastListed = (skills: string, skill: string) => [...skills.matchAll(new RegExp(`(^|[,\\n:])[ \\t]*${escapeRe(skill)}(?=[ \\t]*(?:[,\\n]|$))`, 'gi'))].pop()

// Two skills can share words, such as Excel and "Office (Word, Excel)", so the others' text is hidden from the search (#710).
function cutLast(skills: string, skill: string, others: string[]): string {
  const hidden = others.filter((o) => o.length > skill.length)
    .reduce((text, o) => text.replace(new RegExp(escapeRe(o), 'gi'), (m) => '_'.repeat(m.length)), skills)
  const found = lastListed(hidden, skill)
  if (!found) return skills
  const before = skills.slice(0, found.index)
  const after = skills.slice(found.index + found[0].length)
  return found[1] === ',' ? before + after : `${before}${found[1]}${after.replace(/^[ \t]*,/, '')}`.trim()
}

export const showsSkill = (r: TailoredResume, skill: string) => namesSkill(resumeText(r), skill)

const listsSkill = (r: TailoredResume, skill: string) => !!lastListed(r.skills ?? '', skill) || (r.skills ?? '').split(/\n+/)
  .flatMap((line) => splitSkills(line.replace(/^[^:,]{2,48}:\s*/, '')))
  .flatMap((item) => [item.replace(/\s*\(.*\)$/, ''), ...item.split(/[(),;|/]/)])
  .some((item) => skillKey(item) === skillKey(skill))

// A posting keyword the user says they have goes in the skills list in the posting's own words, so a search for it finds them (R8, #455).
export function addSkill(r: TailoredResume, skill: string, gap = skill, known = false): TailoredResume {
  if (r.addedSkills?.some((s) => sameText(skill)(s.skill) && sameText(gap)(s.gap ?? s.skill))) return r
  // The writer can place a skill the match still calls missing, and listing it again would print it twice (#686).
  const has = listsSkill(r, skill) || (isCredential(skill) && showsSkill(r, skill))
  const list = r.skills !== undefined && !has
  if (!list && !has && !showsSkill(r, skill)) return r
  const points = skillPoints(r, gap)
  const atsScore = r.atsScore === undefined ? undefined : Math.min(100, r.atsScore + points)
  const drop = (gaps: string[]) => gaps.filter((g) => !sameText(gap)(g))
  const listed = r.changes?.skills ?? { added: [], removed: [], reordered: false }
  return {
    ...r,
    ...(list && { skills: lastLine(r.skills!, skill) }),
    ...(atsScore !== undefined && { atsScore }),
    atsGaps: drop(r.atsGaps ?? []),
    ...(r.atsGapsBeforeEdits && { atsGapsBeforeEdits: drop(r.atsGapsBeforeEdits) }),
    ...(list && r.changes && { changes: { ...r.changes, skills: { ...listed, added: [...listed.added, skill] } } }),
    addedSkills: [...(r.addedSkills ?? []), { skill, points: (atsScore ?? 0) - (r.atsScore ?? 0), ...(r.atsScore !== undefined && { from: r.atsScore }), ...(gap !== skill && { gap }), ...(known && { known }), ...(!list && { listed: true }) }],
  }
}

export function scoreMove(r: TailoredResume, skill: string): { from: number; to: number } | null {
  const added = (r.addedSkills ?? []).filter((s) => sameText(skill)(s.skill))
  const from = added[0]?.from
  const to = added.reduce((sum, s) => sum + s.points, from ?? 0)
  return from !== undefined && to > from && to === r.atsScore ? { from, to } : null
}

export function takeOffSkill(r: TailoredResume, skill: string): TailoredResume {
  const added = (r.addedSkills ?? []).filter((s) => sameText(skill)(s.skill))
  if (!added.length) return r
  const ours = !added[0].listed
  const others = r.addedSkills!.filter((s) => !added.includes(s))
  const cut = { ...r, ...(ours && r.skills !== undefined && { skills: cutLast(r.skills, skill, others.map((s) => s.skill)) }) }
  // One that counted as listed only inside the skill coming off still has to show (#710).
  const bared = others.filter((s, i) => listsSkill(r, s.skill) && !listsSkill(cut, s.skill) && others.findIndex((o) => sameText(s.skill)(o.skill)) === i).map((s) => s.skill)
  const unlisted = bared.length ? { ...cut, skills: bared.reduce(lastLine, cut.skills!) } : cut
  const gaps = !showsSkill({ ...unlisted, skills: undefined }, skill) ? added.map((s) => s.gap ?? skill) : []
  const listed = r.changes?.skills
  return {
    ...unlisted,
    ...(r.atsScore !== undefined && gaps.length && { atsScore: Math.max(0, added.reduce((left, s) => left - s.points, r.atsScore)) }),
    atsGaps: [...(r.atsGaps ?? []), ...gaps],
    ...(r.atsGapsBeforeEdits && { atsGapsBeforeEdits: [...r.atsGapsBeforeEdits, ...gaps] }),
    ...(ours && r.changes && listed && { changes: { ...r.changes, skills: { ...listed, added: [...listed.added.filter((s) => !sameText(skill)(s)), ...bared] } } }),
    addedSkills: others.map(({ listed: was, ...s }) => ({ ...s, ...(was && !bared.some(sameText(s.skill)) && { listed: was }) })),
  }
}

// Regenerate trusts words in an edited draft as the user's own, so text from the posting and file details stay out (#119, #131, #401, #461, #686).
export function draftToRevise(r: TailoredResume): TailoredResume {
  const { sourceHash: _h, designFellBack: _f, source: _s, template: _t, accent: _a, changes: _c, fromAnswers: _fa, addedSkills: _as, ...draft } = r
  return draft
}

export function finishSkills(r: TailoredResume, declined: ToolTie[], answers: Answer[], sent: string[]): TailoredResume {
  const saidNo = (r.toolTies ?? []).filter((t) => findAnswer(answers, t.skill)?.have === false)
  return applyAnswers(addTies(r, [...declined, ...saidNo]), answers, sent)
}

export function applyAnswers(r: TailoredResume, answers: Answer[], sent: string[]): TailoredResume {
  const used = [...sent]
  let next = r
  for (const gap of r.atsGaps ?? []) {
    const skill = !r.atsRequirements?.includes(gap) && usedChoice(answers, gap)
    if (!skill) continue
    next = addSkill(next, skill, gap)
    used.push(findAnswer(answers, skill)!.skill)
  }
  const fromAnswers = [...new Set(used)].filter((s) => showsSkill(next, s))
  return fromAnswers.length ? { ...next, fromAnswers } : next
}

// A template or accent alone changes no text, so it leaves the resume unedited and its score current (#119).
export function savedResume(scored: TailoredResume, draft: TailoredResume, textEdited: boolean, now = new Date()): TailoredResume {
  return textEdited ? editedResume(scored, draft, now) : { ...scored, template: draft.template, accent: draft.accent }
}

// Whether the editor shows a standard section: the resume has it. An emptied
// summary, skills or certifications list still counts, so it can be filled again (#118).
function hasSection(r: TailoredResume, key: StandardSection): boolean {
  switch (key) {
    case 'summary': return r.summary !== undefined
    case 'experience': return r.experience.length > 0
    case 'projects': return (r.projects?.length ?? 0) > 0
    case 'education': return r.education.length > 0
    case 'certifications': return r.certifications !== undefined
    case 'skills': return r.skills !== undefined
  }
}

// The sections the editor shows, in print order (#118).
export function shownSections(r: TailoredResume): PlacedSection[] {
  return orderedSections(r).filter((s) => s.key === 'other' || hasSection(r, s.key))
}

const placeId = (s: PlacedSection) => (s.key === 'other' ? `other-${s.index}` : s.key)

// What a deleted section takes with it: its content, and where it sat (#197).
function stashed(r: TailoredResume, s: PlacedSection, index: number): DeletedSection {
  return s.key === 'other' ? { key: 'other', index, section: r.otherSections![s.index] } : { key: s.key, index, [s.key]: r[s.key] }
}

// The resume with its sections in list's order. A shown section missing from
// list is deleted: its content moves to deletedSections (#197), which nothing
// prints. Moving and deleting both go through here.
export function withSections(r: TailoredResume, list: PlacedSection[]): TailoredResume {
  const keep = new Set(list.map((s) => s.key))
  const listed = new Set(list.map(placeId))
  const gone = shownSections(r).flatMap((s, i) => (listed.has(placeId(s)) ? [] : [stashed(r, s, i)]))
  const next: TailoredResume = {
    ...r,
    sectionOrder: list.map((s) => s.key),
    otherSections: list.flatMap((s) => (s.key === 'other' ? [r.otherSections![s.index]] : [])),
    ...(gone.length && { deletedSections: [...(r.deletedSections ?? []), ...gone] }),
  }
  if (!keep.has('summary')) delete next.summary
  if (!keep.has('experience')) next.experience = []
  if (!keep.has('projects')) delete next.projects
  if (!keep.has('education')) next.education = []
  if (!keep.has('certifications')) delete next.certifications
  if (!keep.has('skills')) delete next.skills
  return next
}

// The resume with deleted section i back, with its text, where it sat (the
// end of the list when that's past it). Its index counts the list as it was
// when it went, so a section deleted after it that sat above it isn't there
// to count, and one that sat below it moves down one now it's back.
// ponytail: exact for two deletions at a time; with more, nearby is close enough (#197).
export function restoreSection(r: TailoredResume, i: number): TailoredResume {
  const d = r.deletedSections![i]
  // Tailoring can leave out some certificates and keep the section, so no section moves (#653).
  if (d.key === 'certifications' && r.certifications) return { ...r, certifications: [...r.certifications, ...(d.certifications ?? [])], deletedSections: r.deletedSections!.filter((_, j) => j !== i) }
  let at = d.index
  const rest = r.deletedSections!.flatMap((e, j) => {
    if (j === i) return []
    if (j < i || e.some) return [e]
    if (e.index < d.index) {
      at--
      return [e]
    }
    return [{ ...e, index: e.index + 1 }]
  })
  const next: TailoredResume = { ...r, deletedSections: rest }
  let placed: PlacedSection
  if (d.key === 'other') {
    next.otherSections = [...(r.otherSections ?? []), d.section]
    placed = { key: 'other', index: next.otherSections.length - 1 }
  } else {
    const { key, index: _index, some: _some, ...content } = d
    Object.assign(next, content)
    placed = { key }
  }
  const list = shownSections(r)
  list.splice(Math.max(0, Math.min(at, list.length)), 0, placed)
  return withSections(next, list)
}

// "Use this order for future resumes?" (#197): this resume's order with its
// deleted sections back in their places, since deletions never carry over,
// and its extra sections' headings in that order (withChosenOrder matches them).
export function chosenOrder(r: TailoredResume): { sectionOrder: SectionKey[]; headings: string[] } {
  while (r.deletedSections?.length) r = restoreSection(r, r.deletedSections.length - 1)
  return { sectionOrder: shownSections(r).map((s) => s.key), headings: (r.otherSections ?? []).map((s) => s.heading) }
}

// History with one entry's resume replaced, or null when the entry isn't
// there (a Pro resume only on the server isn't added) (#118).
export function withResumeEdit(list: TailoredHistoryEntry[], id: string, saved: TailoredResume): TailoredHistoryEntry[] | null {
  return list.some((e) => e.id === id) ? list.map((e) => (e.id === id ? { ...e, resume: saved } : e)) : null
}

// Changed by removing an added tool tie and by nothing the editor saves, so the editor can tell the two apart (#455).
export const scoredGaps = (r: TailoredResume) => (r.atsGapsBeforeEdits ?? r.atsGaps ?? []).join('\n')

export async function saveResumeEdit(id: string, saved: TailoredResume): Promise<void> {
  await changeTailoredHistory((list) => withResumeEdit(list, id, saved) ?? list)
}

// The editor tab may have saved since the panel read its copy, so the change goes on the saved one (#455).
export async function changeSavedResume(id: string | null, shown: TailoredResume, change: (r: TailoredResume) => TailoredResume): Promise<TailoredResume> {
  const next = change((await getTailoredHistory()).find((e) => e.id === id)?.resume ?? shown)
  if (id) await saveResumeEdit(id, next)
  return next
}

// The editor tab, a page of its own (vite.config.ts builds it) (#118).
const EDITOR_PATH = 'src/editor/index.html'

export async function openResumeEditor(id: string): Promise<void> {
  const [from] = await chrome.tabs.query({ active: true, currentWindow: true })
  const url = chrome.runtime.getURL(`${EDITOR_PATH}?id=${encodeURIComponent(id)}`)
  await chrome.tabs.create(from?.id === undefined ? { url } : { url: `${url}&from=${from.id}`, openerTabId: from.id, index: from.index + 1 })
}

// Chrome opens the panel only inside the click, so Done calls this before it
// saves; a closed job tab just leaves the panel shut (#522).
export function openPanelOn(tabId: number): void {
  openPanel(tabId).catch(() => {})
}

export async function returnToTab(from: number): Promise<void> {
  try {
    const { windowId } = await chrome.tabs.update(from, { active: true })
    await chrome.windows.update(windowId, { focused: true })
  } catch { /* the editor closes anyway (#223) */ }
}
