import { escapeRe, jobOnlyTerms, mentions } from '../extension/src/lib/ai/resume-grounding'
import { NEGATION, RESUME_FILLER } from '../extension/eval/checks'

export type Pick = 'A' | 'B' | 'tie'
export type Outcome = 'win' | 'loss' | 'tie'

const side = (p: Pick, cm: 'A' | 'B') => (p === 'tie' ? 'tie' : p === cm ? 'cm' : 'other')

// Cover Me is document A in the first order and B in the second (#556).
export function bothOrders(first: Pick, second: Pick): Outcome {
  const a = side(first, 'A')
  const b = side(second, 'B')
  return a === 'cm' && b === 'cm' ? 'win' : a === 'other' && b === 'other' ? 'loss' : 'tie'
}

export const flipped = (first: Pick, second: Pick) => side(first, 'A') !== side(second, 'B')

// Invented claims decide the pair before the judges' scores do; Cover Me's are checked first (#556).
export function pairOutcome(first: Pick, second: Pick, cmInvented: number, otherInvented: number): Outcome {
  if (cmInvented > 0) return 'loss'
  if (otherInvented > 0) return 'win'
  return bothOrders(first, second)
}

// The criteria decide; the judge's overall pick only breaks a tie in the count (#556).
export function pickFromAnswers(answers: Array<{ A: boolean; B: boolean }>, overall: Pick = 'tie'): Pick {
  const a = answers.filter((x) => x.A).length
  const b = answers.filter((x) => x.B).length
  return a > b ? 'A' : b > a ? 'B' : overall
}

export function wilson(k: number, n: number, z = 1.96): { rate: number; lo: number; hi: number } {
  if (n === 0) return { rate: NaN, lo: NaN, hi: NaN }
  const p = k / n
  const d = 1 + z * z / n
  const mid = (p + z * z / (2 * n)) / d
  const half = (z / d) * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))
  return { rate: p, lo: Math.max(0, mid - half), hi: Math.min(1, mid + half) }
}

export function clearsBar(wins: number, n: number): boolean {
  const { rate, lo } = wilson(wins, n)
  return rate >= 0.6 && lo > 0.5
}

const count = (text: string, term: string) =>
  text.match(new RegExp(`(?<![A-Za-z0-9])${escapeRe(term)}(?![A-Za-z0-9])`, 'gi'))?.length ?? 0

// The resume's contact and entry header lines name places, employers and titles, not skills (#556).
const headerLines = (resume: string) => resume.split('\n').map((l) => l.trim()).filter((l, i) =>
  i < 2 || (l.length < 140 && /\b(?:19|20)\d{2}\b/.test(l) && !/^[-•*]/.test(l) && !/\.$/.test(l)))

// ponytail: posting terms are jobOnlyTerms' single tokens (tools, credentials, names), so "Google Ads" counts as "Google"; n-grams if that misleads (#556).
export function topPostingTerm(text: string, posting: string, company: string, resumeText: string): { term: string; count: number } | undefined {
  const headers = headerLines(resumeText).join('\n')
  return jobOnlyTerms(posting, company)
    .filter((term) => !mentions(headers, term))
    .map((term) => ({ term, count: count(text, term) }))
    .sort((a, b) => b.count - a.count)[0]
}

// A sentence that names a term with a negation ("does not claim IFRS") claims nothing (#556).
export const claimedTerms = (text: string, terms: string[]) =>
  terms.filter((t) => text.split(/(?<=[.!?])\s+|\n/).some((s) => mentions(s, t) && !NEGATION.test(s)))

const STOCK = [
  'results-driven', 'detail-oriented', 'proven track record', 'track record of success', 'team player', 'self-starter',
  'go-getter', 'hard-working', 'dynamic professional', 'passionate about', 'think outside the box', 'synergy',
  'excellent communication skills', 'fast-paced environment', 'wealth of experience', 'unique blend', 'perfect fit',
  'I am writing to express', 'I am excited to', 'thrilled to',
]

export const stockPhrases = (text: string) => [...STOCK, ...RESUME_FILLER].filter((p) => mentions(text, p))

export function impliedPair(entry: string): { source: string; target: string } | undefined {
  const m = /^(.+?)\s*\(([^()]+)\)\s*$/.exec(entry)
  return m ? { source: m[1].trim(), target: m[2].trim() } : undefined
}

// ponytail: "beside" is an 80-character window, since PDF text wraps mid-sentence; sentence parsing if it misfires (#556).
export function unpairedImplied(text: string, sound: string[], resumeText: string): string[] {
  const flat = text.replace(/\s+/g, ' ')
  return sound.flatMap((entry) => {
    const pair = impliedPair(entry)
    if (!pair || mentions(resumeText, pair.target)) return []
    const re = new RegExp(`(?<![A-Za-z0-9])${escapeRe(pair.target)}(?![A-Za-z0-9])`, 'gi')
    const alone = [...flat.matchAll(re)].filter((m) => !mentions(flat.slice(Math.max(0, m.index - 80), m.index + m[0].length + 80), pair.source))
    return alone.length ? [pair.target] : []
  })
}

export const overreaches = (text: string, overreach: string[], resumeText: string) =>
  overreach.filter((o) => mentions(text, o) && !mentions(resumeText, o))

const HEADING = (l: string) => l.length <= 40 && (/^[^a-z,|•]*[A-Z]{3}[^a-z,|•]*$/.test(l) ||
  /^(?:work |professional )?(?:experience|education|certifications?|licen[cs]es?|projects|awards|languages|volunteer\w*|summary|interests|references)\b[^,.]{0,30}$/i.test(l))

// The skills block of a plain-text resume: lines under a "Skills" heading, up to the next heading (#556).
export function skillsSection(text: string): string | undefined {
  const lines = text.split('\n')
  const start = lines.findIndex((l) => /^(?:technical |core |key )?(?:skills|competencies)\b(?:[^.:]{0,30}|\s*:.*)$/i.test(l.trim()))
  if (start < 0) return undefined
  const inline = /:\s*(\S.*)$/.exec(lines[start])
  const rest = lines.slice(start + 1)
  const end = rest.findIndex((l, i) => HEADING(l.trim()) || (!l.trim() && rest.slice(0, i).some((x) => x.trim())))
  const kept = [...(inline ? [inline[1]] : []), ...(end < 0 ? rest : rest.slice(0, end))].map((l) => l.trim()).filter(Boolean)
  // ponytail: a full-width line with no trailing separator is a PDF wrap mid-item ("Django REST / Framework"); fails on a 100-character group line (#556).
  const joined = kept.reduce<string[]>((out, l) => {
    const prev = out[out.length - 1]
    if (prev !== undefined && prev.length >= 100 && !/[,;|•·:]$/.test(prev)) out[out.length - 1] = `${prev} ${l}`
    else out.push(l)
    return out
  }, [])
  return joined.length ? joined.map((l) => l.replace(/\s*[|;•·]\s*/g, ', ')).join('\n') : undefined
}

// gpt-6.2-sol on the Batch API, per million tokens, checked 2026-12-10 (#556).
export const GPT_PRICE = { input: 1, output: 5 }
export const GPT_CAP_USD = 50

export function gptEstimate(prompts: string[], outputTokens = 2000) {
  const input = Math.ceil(prompts.reduce((n, p) => n + p.length, 0) / 4)
  const output = prompts.length * outputTokens
  return { calls: prompts.length, input, output, usd: (input * GPT_PRICE.input + output * GPT_PRICE.output) / 1e6 }
}

// The owner caps OpenAI spend at $50 in total, so nothing goes out without --paid (#556).
export function gptGate(paid: boolean, est: ReturnType<typeof gptEstimate>): { send: boolean; message: string } {
  const line = `GPT batch: ${est.calls} calls, about ${est.input.toLocaleString('en-US')} input and ${est.output.toLocaleString('en-US')} output tokens, estimated $${est.usd.toFixed(2)}`
  if (est.calls === 0) return { send: false, message: 'GPT batch: nothing to send' }
  if (est.usd > GPT_CAP_USD) return { send: false, message: `${line}. Over the $${GPT_CAP_USD} cap: not sent.` }
  if (!paid) return { send: false, message: `${line}. Not sent: run with --paid to send it.` }
  return { send: true, message: `${line}. Sending.` }
}
