import { ANSWER_LABELS } from './ai/letter'
import { mentions } from './ai/resume-grounding'

export type GapAnswer = 'have' | 'getting' | 'new' | 'leave'

const ITEM_LINE = new RegExp(`^(${Object.values(ANSWER_LABELS).map((l) => l.replace(/[()]/g, '\\$&')).join('|')}): (.+?)(?:, .*)?$`)
const NOT_HELD = new Set<string>([ANSWER_LABELS.getting, ANSWER_LABELS.new, ANSWER_LABELS.leave])

export function answerLine(item: string, answer: GapAnswer, note = ''): string {
  return `${ANSWER_LABELS[answer]}: ${item}${note.trim() ? `, ${note.trim()}` : ''}`
}

const lines = (context: string) => context.split('\n')
const itemOf = (line: string) => ITEM_LINE.exec(line.trim())?.[2]

export function answeredItems(context: string): string[] {
  return lines(context).flatMap((l) => itemOf(l) ?? [])
}

// The letter's finder and the tailor's model name the same item differently ("PMP", "PMP certification") (#454).
export function unanswered(gaps: string[], context: string): string[] {
  const answered = answeredItems(context)
  return gaps.filter((g) => !answered.some((a) => a.toLowerCase() === g.toLowerCase() || mentions(g, a) || mentions(a, g)))
}

export function withAnswer(context: string, item: string, line: string): string {
  const kept = lines(context).filter((l) => itemOf(l)?.toLowerCase() !== item.toLowerCase())
  while (kept.length && !kept[kept.length - 1].trim()) kept.pop()
  return [...kept, line].join('\n')
}

export function saveAnswers(context: string, saves: Array<{ item?: string; line: string }>): string {
  return saves.reduce((c, s) => (s.item ? withAnswer(c, s.item, s.line) : lines(c).includes(s.line) ? c : withAnswer(c, '', s.line)), context)
}

// The server keeps the first 10,000 characters (MAX_SUPPLEMENTAL), so the answers go first (#454).
export function revisionContext(context: string, note: string | undefined, answers: string[]): string {
  return [...answers, note, context].map((s) => s?.trim()).filter(Boolean).join('\n\n')
}

// A tailored resume only lists what the user holds, so it never sees these lines (tailor rule 3, #454).
export function heldOnly(context: string): string {
  return lines(context).filter((l) => !NOT_HELD.has(ITEM_LINE.exec(l.trim())?.[1] ?? '')).join('\n')
}

const CREDENTIAL = /certif|licen[cs]|credential|registered|accredit/i

// A missing credential is never named unless the user is getting it, and a year
// count can't be claimed by saying so (#454).
export function answerChoices(item: string, description: string): GapAnswer[] {
  if (/\byears?\b/i.test(item)) return ['leave']
  const credential = description.split('\n').some((l) => mentions(l, item) && CREDENTIAL.test(l))
  return credential ? ['have', 'getting', 'leave'] : ['have', 'getting', 'new', 'leave']
}
