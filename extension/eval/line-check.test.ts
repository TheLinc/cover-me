import { describe, expect, it } from 'vitest'
import { checkLines, checkSkills } from './line-check'
import { LINE_ROLES } from './line-pairs'
import { numbersIn } from '../src/lib/ai/resume-grounding'

const SORRY = "Sorry, I can't help with that."
const target = LINE_ROLES[0]
const roleOf = (prompt: string) => LINE_ROLES.find((r) => prompt.includes(r.company))!
const perfect = (prompt: string) =>
  JSON.stringify({ fixes: roleOf(prompt).flag.map((k) => ({ line: `e0b${k}`, was: roleOf(prompt).rewritten[k], now: 'Did the work' })) })

it('keeps a skill unless the check drops it, and keeps none when the reply can\'t be read (#653)', async () => {
  const pairs = [{ skill: 'Excel', evidence: 'Excel reports' }, { skill: 'Meta Ads', evidence: 'Google Ads' }]
  expect(await checkSkills(async () => '{"fixes":[],"dropSkills":["meta ads"]}', pairs)).toEqual([true, false])
  expect(await checkSkills(async () => SORRY, pairs)).toEqual([false, false])
})

describe('checkLines', () => {
  it('warns instead of failing when one role never gets a readable reply', async () => {
    const asked: string[] = []
    const { result, total } = await checkLines(async (prompt) => {
      asked.push(roleOf(prompt).id)
      return roleOf(prompt) === target ? SORRY : perfect(prompt)
    }, 6)
    expect(result.failures).toEqual([])
    expect(result.warnings).toContain(`${target.id}: check reply could not be read: ${JSON.stringify(SORRY)}`)
    expect(asked).toHaveLength(LINE_ROLES.length)
    expect(total).toBe(LINE_ROLES.filter((r) => r !== target).reduce((n, r) => n + r.flag.length + r.ok.length, 0))
  })

  it('scores every labelled line, and padding cut from a faithful one counts as right', async () => {
    const { result, correct, total } = await checkLines(async (prompt) => {
      const { fixes } = JSON.parse(perfect(prompt))
      const r = roleOf(prompt)
      return JSON.stringify({ fixes: [...fixes, ...r.ok.map((k) => ({ line: `e0b${k}`, was: r.rewritten[k], now: `Short: ${numbersIn(r.rewritten[k]).join(' ')}` }))] })
    }, 6)
    expect(result).toEqual({ failures: [], warnings: [] })
    expect(correct).toBe(total)
    expect(total).toBe(LINE_ROLES.reduce((n, r) => n + r.flag.length + r.ok.length, 0))
  })

  it('quotes each unreadable reply on one line, cut to 300 characters', async () => {
    const { result } = await checkLines(async (prompt) => (roleOf(prompt) === target ? `cut off\n${'x'.repeat(500)}` : perfect(prompt)), 6)
    expect(result.warnings).toContain(`${target.id}: check reply could not be read: "cut off\\n${'x'.repeat(292)}"`)
  })

  it('fails when more than a quarter of the roles never get a readable reply', async () => {
    const broken = LINE_ROLES.slice(0, Math.floor(LINE_ROLES.length / 4) + 1)
    const { result } = await checkLines(async (prompt) => (broken.includes(roleOf(prompt)) ? SORRY : perfect(prompt)), 6)
    expect(result.failures).toEqual([`${broken.length} of ${LINE_ROLES.length} roles got no readable check reply`])
  })

  it('passes when up to a quarter of the roles never get a readable reply', async () => {
    const broken = LINE_ROLES.slice(0, Math.floor(LINE_ROLES.length / 4))
    const { result } = await checkLines(async (prompt) => (broken.includes(roleOf(prompt)) ? SORRY : perfect(prompt)), 6)
    expect(result.failures).toEqual([])
  })

  it('still fails when readable replies miss most inflated lines', async () => {
    const { result } = await checkLines(async () => '{"fixes":[]}', 6)
    expect(result.failures).toEqual([expect.stringMatching(/^line check accuracy \d+\/\d+ is below 80%$/)])
  })
})
