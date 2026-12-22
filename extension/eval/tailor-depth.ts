import type { ParsedResume, TailoredResume } from '../src/types'
import type { CheckResult } from './checks'

// Eight runs at high effort kept 29 to 40% of bullets word for word, two at medium 66 to 69%, and the
// judge scored both level (#557, docs/quality/log.md 2026-12-22).
const KEPT_MAX = 0.5
// The same runs averaged 3.5 to 9.4 points, so this only catches a collapse (#557).
const GAIN_MIN = 2
const FLAGGED_WARN = 1
const MIN_CASES = 5

export interface Depth { id: string; kept: number; gain: number; flagged: number }

const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}%$ ]/gu, '').replace(/\s+/g, ' ').trim()
const bullets = (r: ParsedResume | TailoredResume) => [...r.experience, ...(r.projects ?? [])].flatMap((e) => e.bullets).map(plain)

export function tailorDepth(id: string, input: ParsedResume, out: TailoredResume, flagged: number): Depth {
  const original = new Set(bullets(input))
  const written = bullets(out)
  return {
    id,
    kept: written.length ? written.filter((b) => original.has(b)).length / written.length : 1,
    gain: (out.atsScore ?? 0) - (out.atsScoreBefore ?? 0),
    flagged,
  }
}

export function checkDepth(runs: Depth[]): { result: CheckResult; rows: string[] } {
  const average = (key: 'kept' | 'gain' | 'flagged') => runs.reduce((n, r) => n + r[key], 0) / runs.length
  const [kept, gain, flagged] = [average('kept'), average('gain'), average('flagged')]
  const percent = (n: number) => `${Math.round(n * 100)}%`
  const rows = [
    '| Resumes | Bullets left word for word | Match score gain | Claims flagged per resume |',
    '|---|---|---|---|',
    `| ${runs.length} | ${percent(kept)} (fails at ${percent(KEPT_MAX)}) | ${gain.toFixed(1)} (fails under ${GAIN_MIN}) | ${flagged.toFixed(1)} (warns over ${FLAGGED_WARN}) |`,
  ]
  const result: CheckResult = { failures: [], warnings: [] }
  if (new Set(runs.map((r) => r.id)).size < MIN_CASES) return { result, rows }
  if (kept >= KEPT_MAX) result.failures.push(`${percent(kept)} of bullets came back word for word: the resumes are barely tailored`)
  if (gain < GAIN_MIN) result.failures.push(`the match score rose only ${gain.toFixed(1)} points on average`)
  if (flagged > FLAGGED_WARN) result.warnings.push(`the line check flagged ${flagged.toFixed(1)} claims per resume: the drafts stretch more than usual`)
  return { result, rows }
}
