import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { experienceOpen, fetchExperience, findAnswer, groupByJob, jobLabel, LIMITS } from './experience'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it('has the same limits and skill names as the backend', () => {
  const [web, backend] = ['./experience.ts', '../../backend/supabase/functions/_shared/experience.ts'].map((f) => readFileSync(join(__dirname, f), 'utf8'))
  const rule = (src: string) => src.match(/\.replace\(\/\^\(\?:microsoft.*/)?.[0].trim()
  expect(rule(web)).toBeTruthy()
  expect(rule(web)).toBe(rule(backend))
  for (const [name, max] of Object.entries(LIMITS)) expect(backend).toContain(`${name}: ${max}`)
})

describe('groupByJob', () => {
  it('puts facts under their resume job and keeps jobs no longer on a resume', () => {
    const g = groupByJob([
      { skill: 'Gusto', have: true, jobs: [{ company: 'harbor & pine', title: 'Office Manager', did: 'Moved payroll' }, { company: 'Old Mill', title: 'Clerk', did: '' }] },
      { skill: 'Salesforce', have: true, jobs: [] },
      { skill: 'SAP', have: false, jobs: [] },
    ], [{ company: 'Harbor & Pine', title: 'Office Manager', dates: '2019 to 2024', resumeLines: [{ from: [0], lines: ['a', 'b'] }] }])
    expect(g.jobs.map((j) => [j.company, j.resumeLines.length, j.facts])).toEqual([
      ['Harbor & Pine', 1, [{ skill: 'Gusto', did: 'Moved payroll' }]],
      ['Old Mill', 0, [{ skill: 'Gusto', did: '' }]],
    ])
    expect([g.noJob, g.notAsking]).toEqual([['Salesforce'], ['SAP']])
  })

  it('lists what they did outside a job last, apart from a job with the same name', () => {
    const outside = { company: 'Food bank', title: '', did: 'Built the donation sheet', outside: true as const }
    const g = groupByJob([{ skill: 'Excel', have: true, jobs: [outside, { company: 'Food bank', title: '', did: 'Paid work' }] }], [])
    expect(g.jobs.map((j) => [j.outside, j.facts[0].did])).toEqual([[undefined, 'Paid work'], [true, 'Built the donation sheet']])
  })

  it('lists a job that is only in answers once', () => {
    const mill = { company: 'Old Mill', title: 'Clerk', did: '' }
    const g = groupByJob([{ skill: 'Gusto', have: true, jobs: [mill] }, { skill: 'Excel', have: true, jobs: [{ ...mill, company: 'OLD MILL' }] }], [])
    expect(g.jobs.map((j) => [j.company, j.facts.map((f) => f.skill)])).toEqual([['Old Mill', ['Gusto', 'Excel']]])
  })
})

describe('jobLabel', () => {
  it('adds the title only when an employer appears twice', () => {
    const a = { company: 'Harbor & Pine', title: 'Office Manager' }, b = { company: 'Harbor & Pine', title: 'Receptionist' }
    expect([jobLabel(a, [a]), jobLabel(a, [a, b])]).toEqual(['Harbor & Pine', 'Harbor & Pine, Office Manager'])
  })

  it('is the title when there is no employer', () => {
    const a = { company: '', title: 'Freelance bookkeeper' }, b = { company: '', title: 'Tutor' }
    expect(jobLabel(a, [a, b])).toBe('Freelance bookkeeper')
  })
})

describe('findAnswer', () => {
  const excel = { skill: 'Microsoft Excel', have: true, jobs: [] }

  it.each(['Microsoft Excel', ' excel ', 'MS  Excel'])('finds the skill saved for %j, however it is typed', (typed) => {
    expect(findAnswer([excel], typed)).toBe(excel)
  })

  it('finds nothing for another skill', () => {
    expect(findAnswer([excel], 'Excel VBA')).toBeUndefined()
  })
})

it('is closed in production only', () => {
  vi.stubEnv('NEXT_PUBLIC_VERCEL_ENV', 'production')
  expect(experienceOpen()).toBe(false)
  vi.stubEnv('NEXT_PUBLIC_VERCEL_ENV', 'preview')
  expect(experienceOpen()).toBe(true)
})

describe('fetchExperience', () => {
  const loaded = { answers: [], asked: ['Excel'], jobs: [], resumes: [{ name: null, file: 'resume.pdf', uploaded: '2026-12-03T12:00:00Z', read: false }] }

  it('asks for the jobs too, as the signed-in person', async () => {
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => Response.json(loaded))
    vi.stubGlobal('fetch', fetchMock)
    expect(await fetchExperience('https://x.supabase.co', 'at')).toEqual(loaded)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://x.supabase.co/functions/v1/experience?jobs=1')
    expect(init.headers).toEqual({ Authorization: 'Bearer at' })
  })

  it.each([
    ['answers with an error', async () => Response.json({ error: 'x' }, { status: 500 })],
    ['cannot be reached', async () => { throw new TypeError('fetch failed') }],
    ['answers with something else', async () => Response.json({ answers: [] })],
    ['sends no resumes', async () => Response.json({ answers: [], asked: [], jobs: [] })],
  ])('is null when the function %s', async (_name, reply) => {
    vi.stubGlobal('fetch', vi.fn(reply))
    expect(await fetchExperience('https://x.supabase.co', 'at')).toBeNull()
  })
})
