import { describe, expect, test } from 'vitest'
import { buildLineCheckPrompt, buildLineRewritePrompt, statedYears, withStatedYears, yearCounts } from './resume-grounding'

const parsed = {
  experience: [{ title: 'Maintenance Electrician', company: 'Simcoe Foods', bullets: ['Repair PowerFlex drives on six packaging lines; 3 years without a recordable incident.'] }],
  certifications: ['309A, 10 years in good standing'],
}
const resume = (summary: string, before = '') => `Kevin Doucette
kevin@email.com | (555) 705-2214
${before}
SUMMARY
${summary}

EXPERIENCE
Maintenance Electrician — Simcoe Foods (Jun 2021 – Present)
- Repair PowerFlex drives on six packaging lines; 3 years without a recordable incident.`

describe('the year count a resume states (R3)', () => {
  test('reads digits, words, plus signs and decades', () => {
    expect(yearCounts('nine years; 9+ years; 12 yrs; twenty-five years; 15-year record; over a decade; two decades')).toEqual([9, 9, 12, 25, 15, 10, 20])
  })

  test('takes the summary sentence as written, across wrapped lines', () => {
    expect(statedYears(resume('Licensed 309A electrician with nine years in the trade, the last four\nmaintaining production lines. Documents every repair.'), parsed))
      .toBe('Licensed 309A electrician with nine years in the trade, the last four maintaining production lines.')
  })

  test('ignores career breaks, job lengths, and counts the parse already holds', () => {
    expect(statedYears(resume('Bookkeeper returning after a five-year career break.'), parsed)).toBe('')
    expect(statedYears(resume('Electrician who documents every repair.', '309A, 10 years in good standing\nSimcoe Foods for a total of 4 years 2 months'), parsed)).toBe('')
    expect(statedYears(resume('Electrician who documents every repair.'), parsed)).toBe('')
  })

  test('a version the candidate edited decides', () => {
    const text = resume('Electrician with nine years in the trade.')
    expect(withStatedYears(parsed, text).statedYears).toBe('Electrician with nine years in the trade.')
    const edited = { ...parsed, editedAt: '2026-12-16', summary: 'Electrician. Ten years in the trade.' }
    expect(withStatedYears(parsed, text, edited).statedYears).toBe('Ten years in the trade.')
    expect(withStatedYears(parsed, text, { ...edited, summary: 'Electrician.' }).statedYears).toBeUndefined()
    expect(withStatedYears(parsed, text, { ...edited, editedAt: undefined, hasEdits: true }).statedYears).toContain('nine years')
  })

  test('the accuracy check and its rewrite keep a stated count and still reject any other', () => {
    const own = { ...parsed, statedYears: 'Electrician with nine years in the trade.' }
    const out = { ...parsed, summary: 'Electrician with nine years in the trade.' }
    const rewrite = (o: typeof parsed) => buildLineRewritePrompt(o, out, new Map([['summary', 'x']]), '', new Map())
    expect(buildLineCheckPrompt(own, out)).toContain('Flag any other count of years')
    expect(buildLineCheckPrompt(parsed, out)).toContain('Flag any count of years of experience in the summary.')
    expect(rewrite(own)).toContain("The candidate's own summary: Electrician with nine years in the trade.")
    expect(rewrite(own)).not.toContain('leave out counts of years')
    expect(rewrite(parsed)).toContain('leave out counts of years')
  })
})
