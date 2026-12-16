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

  test('ignores job headers and other sections above the first bullet', () => {
    const job = { experience: [{ title: 'Registered Nurse', company: 'Mercy Hospital', bullets: ['Triage 20 patients a shift in the emergency department.'] }] }
    const text = (...top: string[]) => `Ana Ruiz\n${top.join('\n')}\n- Triage 20 patients a shift in the emergency department.`
    expect(statedYears(text('Registered Nurse, Mercy Hospital, 4 years'), job)).toBe('')
    expect(statedYears(text('Registered Nurse', 'Mercy Hospital', 'Jan 2019 - Jan 2024 · 5 yrs'), job)).toBe('')
    expect(statedYears(text('Technical Skills: Python 5 years, SQL 3 years', 'Work Experience'), job)).toBe('')
    expect(statedYears(text('EDUCATION', 'Bachelor of Architecture, 5-year program, Ohio State', 'EXPERIENCE'), job)).toBe('')
    expect(statedYears(text('EXPERIENCE', 'Promoted to charge nurse after two years on the unit.'), job)).toBe('')
    expect(statedYears(text('SKILLS', 'Triage, 3 years of telemetry work', 'PROFESSIONAL SUMMARY', 'Nurse with 12 years at Mercy Hospital.', 'EXPERIENCE'), job)).toBe('Nurse with 12 years at Mercy Hospital.')
  })

  test('reads the other ways people write it', () => {
    for (const s of ['Nurse with ten (10) years of ICU experience.', 'Nurse (12 years) moving to the ICU.', 'Nurse with 20 + years in care.', 'Nurse with 12 combined years in care.', 'Nurse with 2.5 years in care.', '12 years nursing.']) expect(statedYears(resume(s), parsed)).toBe(s)
    expect(statedYears(resume('Nurse with 12\u00a0years in care.'), parsed)).toBe('Nurse with 12 years in care.')
    expect(statedYears(resume('Registered nurse with more than 12\nyears of ICU experience.'), parsed)).toBe('Registered nurse with more than 12 years of ICU experience.')
    expect(yearCounts('ten (10) years; 2.5 years')).toEqual([10, 2.5])
  })

  test('a version the candidate edited decides', () => {
    const text = resume('Electrician with nine years in the trade.')
    expect(withStatedYears(parsed, text).statedYears).toBe('Electrician with nine years in the trade.')
    const edited = { ...parsed, editedAt: '2026-12-16', summary: 'Electrician. Ten years in the trade.' }
    expect(withStatedYears(parsed, text, edited).statedYears).toBe('Ten years in the trade.')
    expect(withStatedYears(parsed, text, { ...edited, summary: 'Electrician.' }).statedYears).toBeUndefined()
    expect(withStatedYears(parsed, text, { ...edited, editedAt: undefined, hasEdits: true, summary: 'Electrician.' }).statedYears).toBeUndefined()
    expect(withStatedYears(parsed, text, { ...edited, summary: '' }).statedYears).toContain('nine years')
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
