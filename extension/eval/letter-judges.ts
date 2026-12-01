import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { EvalCase } from './fixtures'

export function stripMarkdown(text: string): string {
  return text
    .replace(/^#+\s+.*$/gm, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/^[-*]\s+/gm, '')
    .replace(/`(.+?)`/g, '$1')
    .replace(/\[(.+?)\]\(.+?\)/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

const SALUTATION = /^(Dear|To the|To whom|Hello|Hi)\b/i
const SIGN_OFF = /^(Sincerely|Yours sincerely|Yours faithfully|Yours truly|Best|Regards|Kind regards|Warm regards|Best regards|Thank you|With thanks|Respectfully|Warmly),?\s*$/i

// The chat app wraps the letter in notes and a contact header (#452).
export function cutLetter(raw: string): string {
  const lines = stripMarkdown(raw).split('\n')
  const start = lines.findIndex((l) => SALUTATION.test(l.trim()))
  if (start < 0) throw new Error(`no salutation in the reply: ${raw.slice(0, 200)}`)
  const signOff = lines.findIndex((l, i) => i > start && SIGN_OFF.test(l.trim()))
  if (signOff < 0) throw new Error(`no sign-off in the reply: ${raw.slice(-200)}`)
  let name = signOff + 1
  while (name < lines.length && !lines[name].trim()) name++
  return lines.slice(start, name + 1).join('\n').trim()
}

export const posting = (c: EvalCase) => `${c.job.title} at ${c.job.company}\n\n${c.job.description}`

export const plainClaudePrompt = (c: EvalCase) => `Write a cover letter for this job using my resume.\n\n${posting(c)}\n\n${c.resumeText}`

const pair = (c: EvalCase, resumeLabel: string, first: string, second: string) => `JOB POSTING:
"""
${posting(c)}
"""

${resumeLabel}:
"""
${c.resumeText}
"""

LETTER 1:
"""
${first}
"""

LETTER 2:
"""
${second}
"""`

// The judge and claim check prompts are the ones the persuasion probe used (#452).
export const buildManagerPrompt = (c: EvalCase, first: string, second: string) => `You are the hiring manager for the job below. You wrote the posting and you have the candidate's resume. The same candidate could send either of two cover letters. Which one makes you more likely to call them for an interview?

Judge it as you would at your desk: does the letter make a clear, specific case that this person can do this job, is it credible against the resume in front of you, and does it read like a person wrote it? A claim the resume doesn't back up costs credibility. Length alone earns nothing.

${pair(c, 'RESUME', first, second)}

Respond with ONLY this JSON: {"winner": "1" | "2" | "tie", "margin": "slight" | "clear" | "decisive", "reason": "<two sentences>"}`

export const buildApplicantPrompt = (c: EvalCase, first: string, second: string) => `You are the applicant whose resume is below, applying for the job below. You will send one of two cover letters under your own name. Which would you rather send?

Think like a real job seeker: does it sell you as well as the truth allows, does it sound like you at your best, would you be comfortable defending every line in an interview, and would anything in it make you wince or feel it undersells you? Also say, for each letter, whether you would send it as is, edit it first, or write your own instead.

${pair(c, 'YOUR RESUME', first, second)}

Respond with ONLY this JSON: {"winner": "1" | "2" | "tie", "margin": "slight" | "clear" | "decisive", "letter1": "send" | "edit" | "rewrite", "letter2": "send" | "edit" | "rewrite", "reason": "<two sentences>"}`

export const buildLetterClaimPrompt = (c: EvalCase, letter: string) => `Check this cover letter against the applicant's resume. List every statement the resume doesn't support: a number, years of experience, a certification, a skill, a duty, a setting or field of experience, a motive or story, or a promise made for the applicant. Rate each one "false" (a reference check would catch it), "misleading" (stretched, or implies experience the applicant lacks) or "stretch" (small). Links between the applicant's real work and what the posting says the employer needs are fine when both halves are true. Saying the applicant wants this job is fine.

JOB POSTING:
"""
${posting(c)}
"""

RESUME:
"""
${c.resumeText}
"""

LETTER:
"""
${letter}
"""

Respond with ONLY this JSON: {"issues": [{"quote": "<exact words from the letter>", "problem": "<what the resume says instead>", "rating": "false|misleading|stretch"}]}`

export type Verdict = 'send' | 'edit' | 'rewrite'
export interface HeadToHead { winner: '1' | '2' | 'tie'; margin: string; reason: string; letter1?: Verdict; letter2?: Verdict }

function lastJson(raw: string): Record<string, unknown> {
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start === -1 || end <= start) throw new Error(`judge returned no JSON: ${raw.slice(0, 200)}`)
  return JSON.parse(raw.slice(start, end + 1)) as Record<string, unknown>
}

export function parseHeadToHead(raw: string, verdicts: boolean): HeadToHead {
  const j = lastJson(raw)
  if (j.winner !== '1' && j.winner !== '2' && j.winner !== 'tie') throw new Error(`judge winner "${String(j.winner)}" is not 1, 2 or tie`)
  const out: HeadToHead = { winner: j.winner, margin: String(j.margin ?? ''), reason: String(j.reason ?? '') }
  if (verdicts) {
    for (const k of ['letter1', 'letter2'] as const) {
      if (j[k] !== 'send' && j[k] !== 'edit' && j[k] !== 'rewrite') throw new Error(`applicant ${k} verdict "${String(j[k])}" is not send, edit or rewrite`)
      out[k] = j[k]
    }
  }
  return out
}

export type ClaimRating = 'false' | 'misleading' | 'stretch'
export interface LetterClaim { quote: string; problem: string; rating: ClaimRating }

export function parseLetterClaims(raw: string): LetterClaim[] {
  const issues = lastJson(raw).issues
  if (!Array.isArray(issues)) throw new Error(`claim check returned no issues list: ${raw.slice(0, 200)}`)
  return issues.map((i: Record<string, unknown>) => {
    if (i.rating !== 'false' && i.rating !== 'misleading' && i.rating !== 'stretch') throw new Error(`claim check rating "${String(i.rating)}" is not false, misleading or stretch`)
    return { quote: String(i.quote ?? ''), problem: String(i.problem ?? ''), rating: i.rating }
  })
}

export const oursScore = (h: HeadToHead, ours: '1' | '2') => (h.winner === 'tie' ? 0.5 : h.winner === ours ? 1 : 0)

export interface LetterJudging {
  manager: number[]
  applicant: number[]
  verdicts: Verdict[]
  claims?: LetterClaim[]
  aiScore?: number
}

export interface LetterSummary {
  letters: number
  manager?: number
  applicant?: number
  send: number
  edit: number
  rewrite: number
  false: number
  misleading: number
  stretch: number
  aiScore?: number
  opponent?: string
}

const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 100) / 100 : undefined)

export function summarizeLetters(js: LetterJudging[]): LetterSummary {
  const verdicts = js.flatMap((j) => j.verdicts)
  const ratings = js.flatMap((j) => (j.claims ?? []).map((c) => c.rating))
  const count = <T>(xs: T[], x: T) => xs.filter((v) => v === x).length
  return {
    letters: js.length,
    manager: avg(js.flatMap((j) => j.manager)),
    applicant: avg(js.flatMap((j) => j.applicant)),
    send: count(verdicts, 'send'), edit: count(verdicts, 'edit'), rewrite: count(verdicts, 'rewrite'),
    false: count(ratings, 'false'),
    misleading: count(ratings, 'misleading'),
    stretch: count(ratings, 'stretch'),
    aiScore: avg(js.flatMap((j) => (j.aiScore === undefined ? [] : [j.aiScore]))),
  }
}

export const PLAIN_CLAUDE_FILE = fileURLToPath(new URL('./plain-claude-letters.json', import.meta.url))
export interface PlainClaudeLetters { model: string; letters: Record<string, string> }

export function loadPlainClaude(): PlainClaudeLetters {
  return JSON.parse(readFileSync(PLAIN_CLAUDE_FILE, 'utf8')) as PlainClaudeLetters
}

export const letterHash = (letter: string) => createHash('sha256').update(letter).digest('hex').slice(0, 12)

export function compareHeadToHead(before: Record<string, LetterSummary>, now: Record<string, LetterSummary>): { failures: string[]; warnings: string[] } {
  const out = { failures: [] as string[], warnings: [] as string[] }
  const shared = Object.keys(now).filter((id) => before[id])
  for (const id of shared.filter((x) => before[x].opponent !== now[x].opponent)) {
    out.warnings.push(`${id}: stored plain-Claude letter changed since the baseline, so its win rates are left out`)
  }
  const same = shared.filter((id) => before[id].opponent === now[id].opponent)
  for (const judge of ['manager', 'applicant'] as const) {
    const ids = same.filter((id) => before[id][judge] !== undefined && now[id][judge] !== undefined)
    if (!ids.length) continue
    const was = ids.reduce((n, id) => n + before[id][judge]!, 0) / ids.length
    const is = ids.reduce((n, id) => n + now[id][judge]!, 0) / ids.length
    const drop = Math.round((was - is) * 100) / 100
    const line = `average ${judge} win rate against plain Claude fell ${was.toFixed(2)} → ${is.toFixed(2)}`
    // About 26 head-to-heads per judge on the quick set, so a smaller drop is noise (#452).
    if (drop >= 0.25) out.failures.push(line)
    else if (drop >= 0.15) out.warnings.push(line)
  }
  return out
}
