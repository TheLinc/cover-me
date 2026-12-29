import { expect, test } from 'vitest'
import { CASES } from './fixtures'
import { buildResumeJudgePrompt } from './judge'
import type { TailoredResume } from '../src/types'

test('the resume judge sees every fact the resume prints, and no hidden job', () => {
  const c = CASES[0]
  const input = {
    ...c.parsed,
    headline: 'Data Analyst',
    projects: [{ name: 'Bike share', tech: 'Python, dbt', bullets: ['Modeled demand'] }],
    education: [{ institution: 'State College', degree: 'B.S. Statistics', location: '', dates: '2026', bullets: ['GPA 3.7/4.0'] }],
    otherSections: [
      { heading: 'Awards', lines: [], entries: [{ name: 'DAISY Award', subtitle: 'City Hospital', dates: '2023', bullets: ['Nominated by a family'] }] },
      { heading: 'Volunteering', lines: ['Food bank driver'] },
    ],
  }
  const out = { ...input, experience: [{ ...c.parsed.experience[0], company: 'Hidden Cafe', hidden: true }] } as TailoredResume
  const [original, tailored] = buildResumeJudgePrompt(c, input, out).split('TAILORED RESUME (')
  for (const fact of ['Data Analyst', 'Python, dbt', 'GPA 3.7/4.0', 'DAISY Award, City Hospital, 2023', 'Nominated by a family', 'Food bank driver']) {
    expect(original).toContain(fact)
    expect(tailored).toContain(fact)
  }
  expect(tailored).not.toContain('Hidden Cafe')
})
