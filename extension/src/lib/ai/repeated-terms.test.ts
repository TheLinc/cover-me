import { describe, expect, test } from 'vitest'
import { coveredKeywords } from './ats-score'
import { candidateText, checkAndRewriteLines, groundTailored, repeatedTerms, summaryJobTerms, termUses } from './resume-grounding'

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

  const run = (tailored: ReturnType<typeof out>, rewrites: Array<{ id: string; text: string }>, prompts: string[] = []) => {
    const replies = ['{"flags": [], "summary": null}', JSON.stringify({ rewrites })]
    return checkAndRewriteLines(tailored, own, '', async (p) => (prompts.push(p), replies.shift()!), undefined, ['Python'])
  }

  test('the line rewrite fixes it from the tailored wording, with no second title check', async () => {
    const prompts: string[] = []
    const summary = 'Analyst who writes Python. Automates reports in Python.'
    const { resume, repair } = await run(out(summary), [{ id: 'summary', text: 'Analyst who writes Python. Automates weekly reports.' }], prompts)
    expect(prompts[1]).toContain('[summary] SUMMARY (problem: uses "Python" 2 times: use it once)')
    expect(resume.summary).toBe('Analyst who writes Python. Automates weekly reports.')
    expect(repair.summary).toBeUndefined()
  })

  test('a term only the posting uses is reworded, so the guard keeps the opening sentence', async () => {
    const prompts: string[] = []
    const posting = 'Data Analyst. UI dashboards, SQL.'
    const jobOnly = summaryJobTerms(posting, candidateText(own), 'Data Analyst')
    expect(jobOnly).toContain('UI')
    const replies = ['{"flags": [], "summary": null}', '{"rewrites": [{"id": "summary", "text": "Data Analyst building dashboards. Automates reports."}]}']
    const { resume, repair } = await checkAndRewriteLines(out('Data Analyst building UI dashboards. Automates reports.'), own, posting, async (p) => (prompts.push(p), replies.shift()!), undefined, [], jobOnly)
    expect(prompts[1]).toContain('names "UI", which the resume doesn\'t')
    expect(repair.summary).toBeUndefined()
    expect(groundTailored(resume, own, candidateText(own), posting, 'Data Analyst').resume.summary).toBe('Data Analyst building dashboards. Automates reports.')
  })

  test('a sentence the applicant wrote stays when the model added the extra use elsewhere', async () => {
    const summary = 'Analyst who writes Python. Teaches Python to every new hire.'
    const mine = { ...own, summary }
    const bullets = [own.experience[0].bullets[0], 'Surveyed 200 students and analyzed answers in Python', own.experience[0].bullets[2]]
    const tailored = { ...out(summary, bullets) }
    expect(Object.keys(flags(tailored, mine, ['Python']))).toEqual(['e0b1'])
    const replies = ['{"flags": [], "summary": null}', '{}']
    const { resume } = await checkAndRewriteLines(tailored, mine, '', async () => replies.shift()!, undefined, ['Python'])
    expect(resume.summary).toBe(summary)
    expect(resume.experience[0].bullets).toEqual(own.experience[0].bullets)
  })

  test('holds the cap when the accuracy check is down', async () => {
    const bullets = [own.experience[0].bullets[0], 'Surveyed 200 students and analyzed answers in Python', own.experience[0].bullets[2]]
    const { resume, repair } = await checkAndRewriteLines(out('Analyst who writes Python. Automates reports in Python.', bullets), own, '', async () => { throw new Error('529') }, undefined, ['Python'])
    expect(repair.checkFailed).toBe(true)
    expect(flags(resume as ReturnType<typeof out>, own, ['Python'])).toEqual({})
  })

  test('a rewrite that fails falls back to the applicant\'s own bullet and a shorter summary', async () => {
    const bullets = [own.experience[0].bullets[0], 'Surveyed 200 students and analyzed answers in Python', own.experience[0].bullets[2]]
    const { resume } = await run(out('Analyst who writes Python. Automates reports in Python. Presents findings.', bullets), [])
    expect(resume.experience[0].bullets).toEqual(own.experience[0].bullets)
    expect(resume.summary).toBe('Analyst who writes Python. Presents findings.')
  })
})
