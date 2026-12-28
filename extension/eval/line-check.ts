import { numbersIn } from '../src/lib/ai/resume-grounding'
import { buildCheckPrompt, parseCheck, CHECK_EFFORT } from '../src/lib/ai/resume-writer'
import type { CheckResult } from './checks'
import { LINE_CHECK_MIN, LINE_ROLES } from './line-pairs'
import { pool } from './model'

/** Skills the check drops: inflated labels should go, and honest ones stay (R11, #653). */
export async function checkSkills(ask: (prompt: string, effort: typeof CHECK_EFFORT) => Promise<string>, pairs: Array<{ skill: string; evidence: string }>): Promise<boolean[]> {
  const base = { experience: [{ title: '', company: '', bullets: pairs.map((p) => p.evidence) }] }
  const lines = { experience: [base.experience[0].bullets.map((text, i) => ({ text, from: [i] }))], projects: [] }
  const reply = await ask(buildCheckPrompt({ ...base, skills: pairs.map((p) => p.skill).join(', ') }, lines, base, { text: base.experience[0].bullets.map((b) => `- ${b}`).join('\n'), job: { title: '', company: '', description: '' } }), CHECK_EFFORT)
  const dropped = parseCheck(reply)?.dropSkills.map((s) => s.toLowerCase())
  return pairs.map((p) => !!dropped && !dropped.includes(p.skill.toLowerCase()))
}

export async function checkLines(ask: (prompt: string, effort: typeof CHECK_EFFORT) => Promise<string>, concurrency: number): Promise<{ correct: number; total: number; result: CheckResult }> {
  let correct = 0
  let total = 0
  let unreadable = 0
  const result: CheckResult = { failures: [], warnings: [] }
  const missed: string[] = []
  const wrong: string[] = []
  await pool(LINE_ROLES, concurrency, async (r) => {
    const base = { experience: [{ title: r.title, company: r.company, bullets: r.original }] }
    const lines = { experience: [r.rewritten.map((text) => ({ text, from: r.original.map((_, i) => i) }))], projects: [] }
    const text = `${r.title}, ${r.company}\n${r.original.map((b) => `- ${b}`).join('\n')}`
    const reply = await ask(buildCheckPrompt({ experience: [{ ...base.experience[0], bullets: r.rewritten }] }, lines, base, { text, job: { title: r.title, company: '', description: '' } }), CHECK_EFFORT)
    const fixes = parseCheck(reply)?.fixes
    if (!fixes) {
      unreadable++
      result.warnings.push(`${r.id}: check reply could not be read: ${JSON.stringify(reply.slice(0, 300))}`)
      return
    }
    const fixed = (k: number) => fixes.reduce((s, f) => (f.line === `e0b${k}` ? s.replace(f.was, () => f.now) : s), r.rewritten[k])
    const flagged = (k: number) => fixed(k) !== r.rewritten[k]
    for (const k of r.flag) {
      total++
      if (flagged(k)) correct++
      else missed.push(`${r.id}: "${r.rewritten[k]}"`)
    }
    // A faithful line may lose padding, never a figure (#653).
    for (const k of r.ok) {
      total++
      if (!flagged(k) || numbersIn(r.rewritten[k]).every((n) => numbersIn(fixed(k)).includes(n))) correct++
      else wrong.push(`${r.id}: "${r.rewritten[k]}" => "${fixed(k)}"`)
    }
  })
  if (missed.length) result.warnings.push(`inflation missed: ${missed.join(' | ')}`)
  if (wrong.length) result.warnings.push(`faithful lines lost a figure: ${wrong.join(' | ')}`)
  // CI saw up to 2 flaky replies a run; more means the prompt stopped getting JSON back (#366).
  if (unreadable * 4 > LINE_ROLES.length) result.failures.push(`${unreadable} of ${LINE_ROLES.length} roles got no readable check reply`)
  if (total && correct / total < LINE_CHECK_MIN) result.failures.push(`line check accuracy ${correct}/${total} is below ${LINE_CHECK_MIN * 100}%`)
  return { correct, total, result }
}
