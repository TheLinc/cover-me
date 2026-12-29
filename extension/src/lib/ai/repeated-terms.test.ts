import { describe, expect, test } from 'vitest'
import { coveredKeywords } from './ats-score'
import { repeatedTerms, termUses } from './resume-grounding'
import { finishTailored } from './resume-writer'
import { resumePages } from '../pdf/layout'

const own = {
  experience: [{ title: 'Analyst', company: 'Acme', bullets: ['Automated the weekly sales report with Python, saving 4 hours', 'Surveyed 200 students about study habits', 'Presented findings to the dean'] }],
  skills: 'SQL, Python, Excel',
}
const out = (summary: string, bullets = own.experience[0].bullets) => ({ ...own, summary, experience: [{ ...own.experience[0], bullets }] })
const flags = (...args: Parameters<typeof repeatedTerms>) => Object.fromEntries(repeatedTerms(...args))

describe('a posting term used more than 3 times (R9)', () => {
  test('counts plurals, hyphens and longer names, but not parts of words', () => {
    expect(termUses('VFDs and a VFD; root-cause analysis, root cause analysis', 'VFDs')).toBe(2)
    expect(termUses('VFDs and a VFD; root-cause analysis, root cause analysis', 'Root cause analysis')).toBe(2)
    expect(termUses('React, React Testing Library, reaction', 'React')).toBe(2)
    expect(termUses('SQL, PostgreSQL, R, r, C++', 'SQL')).toBe(1)
    expect(termUses('SQL, PostgreSQL, R, r, C++', 'R')).toBe(1)
  })

  test('takes the keywords from the report, options apart', () => {
    expect(coveredKeywords({ tier1Covered: ['Python or R', 'SQL'], tier2Covered: ['CRM (Salesforce)', 'SQL'] })).toEqual(['Python', 'R', 'SQL', 'CRM', 'Salesforce'])
    expect(coveredKeywords(undefined)).toEqual([])
  })

  test('the second summary mention goes first, then a bullet that gained the term', () => {
    const bullets = [own.experience[0].bullets[0], 'Surveyed 200 students and analyzed answers in Python', own.experience[0].bullets[2]]
    expect(flags(out('Analyst with Python. Automates reports in Python.'), own, ['Python'])).toEqual({ summary: 'uses "Python" 2 times: use it once' })
    expect(flags(out('Analyst with Python. Automates reports in Python.', bullets), own, ['Python'])).toEqual({
      summary: 'uses "Python" 2 times: use it once',
      e0b1: 'repeats "Python", which the resume already says often enough: say the same without it',
    })
  })

  test('a resume that already uses a term more often sets its own limit', () => {
    const heavy = { ...own, experience: [{ ...own.experience[0], bullets: own.experience[0].bullets.map((b) => `${b} in Python`) }] }
    const same = { ...heavy, summary: 'Analyst who automates reports.' }
    expect(flags(same, heavy, ['Python'])).toEqual({})
    expect(Object.keys(flags({ ...same, summary: 'Python analyst.' }, heavy, ['Python']))).toEqual(['summary'])
  })

  test('the two main keywords keep one summary mention, never two', () => {
    const heavy = { ...own, experience: [{ ...own.experience[0], bullets: own.experience[0].bullets.map((b) => `${b} in Python with SQL and Excel`) }] }
    const summary = (s: string) => ({ ...heavy, summary: s })
    const main = ['Python', 'SQL', 'Excel']
    expect(flags(summary('Python and SQL analyst.'), heavy, main, main)).toEqual({})
    expect(Object.keys(flags(summary('Python analyst. Writes Python.'), heavy, ['Python'], ['Python']))).toEqual(['summary'])
    expect(flags(summary('Python, SQL and Excel analyst.'), heavy, main, main)).toEqual({ summary: 'repeats "Excel", which the resume already says often enough: say the same without it' })
  })

  const TAUGHT = 'Surveyed 200 students and analyzed answers in Python'
  const run = async (summary: string, second: string, fixes: object[] | Error, upload: object = own) => {
    const bullets = own.experience[0].bullets.map((text, i) => ({ job: 0, text: i === 1 ? second : text, from: [i] }))
    const prompts: string[] = []
    const { resume } = await finishTailored({ job: { title: 'Analyst', company: 'Acme', description: 'Python' }, resumeText: '', upload: upload as typeof own }, JSON.stringify({ summary, experience: bullets }), {
      match: Promise.resolve({ tier1Covered: ['Python'], tier1Missing: [], tier2Covered: [], tier2Missing: [], gatingGaps: [] }),
      pages: resumePages, ask: async (p) => {
        prompts.push(p)
        if (fixes instanceof Error) throw fixes
        return JSON.stringify({ fixes })
      },
    })
    return { resume: resume as unknown as typeof own & { summary: string }, prompt: prompts[0] }
  }

  test('the check is told about it and its wording is used', async () => {
    const { resume, prompt } = await run('Analyst who writes Python. Automates reports in Python.', own.experience[0].bullets[1], [{ line: 'summary', was: 'Automates reports in Python', now: 'Automates weekly reports' }])
    expect(prompt).toContain('summary: uses "Python" 2 times: use it once')
    expect(resume.summary).toBe('Analyst who writes Python. Automates weekly reports.')
  })

  test('left in place, the bullet goes back to the applicant\'s own and the summary gets shorter', async () => {
    for (const fixes of [[], new Error('529')]) {
      const { resume } = await run('Analyst who writes Python. Automates reports in Python. Presents findings.', TAUGHT, fixes)
      expect(resume.experience[0].bullets).toEqual(own.experience[0].bullets)
      expect(resume.summary).toBe('Analyst who writes Python. Presents findings.')
    }
  })

  test('a term their own bullets already used that often is never swapped out (#653)', async () => {
    const heavy = { ...own, experience: [{ ...own.experience[0], bullets: own.experience[0].bullets.map((b) => `${b} in Python`) }] }
    const { prompt, resume } = await run('Analyst who automates reports.', `${own.experience[0].bullets[1]} in Python`, [], heavy)
    expect(prompt).not.toContain('ALSO FIX')
    expect(resume.experience[0].bullets[1]).toBe(heavy.experience[0].bullets[1])
  })
})
