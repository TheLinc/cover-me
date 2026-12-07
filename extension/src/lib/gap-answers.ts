import { mentions } from './ai/resume-grounding'

export type GapAnswer = 'have' | 'getting' | 'new' | 'leave'

const LABELS: Record<GapAnswer, string> = {
  have: 'Has',
  getting: 'Getting (not held yet)',
  new: 'New to (may name once, as something to take on)',
  leave: 'Leave out (never name)',
}

const ANSWER_LINE = new RegExp(`^(${Object.values(LABELS).map((l) => l.replace(/[()]/g, '\\$&')).join('|')}): (.+?)(?:, .*)?$`)
const NOT_HELD = new Set([LABELS.getting, LABELS.new, LABELS.leave])

export function answerLine(item: string, answer: GapAnswer, note = ''): string {
  return `${LABELS[answer]}: ${item}${note.trim() ? `, ${note.trim()}` : ''}`
}

const lines = (context: string) => context.split('\n')
const itemOf = (line: string) => ANSWER_LINE.exec(line.trim())?.[2]

export function answeredItems(context: string): string[] {
  return lines(context).flatMap((l) => itemOf(l) ?? [])
}

export function withAnswer(context: string, item: string, line: string): string {
  const kept = lines(context).filter((l) => itemOf(l)?.toLowerCase() !== item.toLowerCase())
  return [...kept, line].filter((l) => l.trim()).join('\n')
}

// A tailored resume only lists what the user holds, so it never sees these lines (tailor rule 3, #454).
export function heldOnly(context: string): string {
  return lines(context).filter((l) => !NOT_HELD.has(ANSWER_LINE.exec(l.trim())?.[1] ?? '')).join('\n')
}

const CREDENTIAL = /certif|licen[cs]|credential|registered|accredit/i

// A missing credential is never named unless the user is getting it, and a year
// count can't be claimed by saying so (#454).
export function answerChoices(item: string, description: string): GapAnswer[] {
  if (/\byears?\b/i.test(item)) return ['leave']
  const credential = description.split('\n').some((l) => mentions(l, item) && CREDENTIAL.test(l))
  return credential ? ['have', 'getting', 'leave'] : ['have', 'getting', 'new', 'leave']
}
