import { describe, expect, it } from 'vitest'
import { applyChange, type Change, EMPTY, readChange, resumeJobs, skillKey } from '../../supabase/functions/_shared/experience.ts'
import { MOCK_PARSED_RESUME } from '../mock-anthropic'

const pine = { company: 'Harbor & Pine', title: 'Office Manager', did: 'Ran weekly invoicing for 40 clients' }
const dental = { company: 'Lakeside Dental', title: 'Receptionist', did: '' }
const run = (...changes: Change[]) => changes.reduce((e, c) => {
  const r = applyChange(e, c)
  if (r === 'full') throw new Error('full')
  return r.next
}, EMPTY)

describe('answers', () => {
  it('treats another spelling of a Microsoft product as the same skill', () => {
    expect(run(
      { type: 'answer', skill: 'Microsoft Excel', have: true, job: pine },
      { type: 'answer', skill: ' excel ', have: true, job: dental },
    )).toEqual({ answers: [{ skill: 'Microsoft Excel', have: true, jobs: [pine, dental] }], asked: [] })
  })

  it.each([['Excel', 'Excel VBA'], ['Project', 'Microsoft Project'], ['Java', 'JavaScript']])('keeps %s and %s apart', (a, b) => {
    expect(skillKey(a)).not.toBe(skillKey(b))
  })

  it('replaces what they did when the job is the same', () => {
    const e = run(
      { type: 'answer', skill: 'Gusto', have: true, job: pine },
      { type: 'answer', skill: 'Gusto', have: true, job: { ...pine, company: 'harbor & pine', did: 'Moved payroll from paper' } },
    )
    expect(e.answers[0].jobs.map((j) => j.did)).toEqual(['Moved payroll from paper'])
  })

  it('a yes with no job keeps the jobs already saved', () => {
    expect(run({ type: 'answer', skill: 'Gusto', have: true, job: pine }, { type: 'answer', skill: 'Gusto', have: true }).answers[0].jobs).toEqual([pine])
  })

  it('a no clears the jobs, and forgetting it asks again', () => {
    const no = run({ type: 'answer', skill: 'SAP', have: true, job: pine }, { type: 'answer', skill: 'SAP', have: false })
    expect(no).toEqual({ answers: [{ skill: 'SAP', have: false, jobs: [] }], asked: [] })
    expect(applyChange(no, { type: 'forget', skill: 'sap' })).toMatchObject({ next: { answers: [], asked: ['SAP'] } })
  })

  it('forgetting a yes does not ask about it', () => {
    expect(run({ type: 'answer', skill: 'SAP', have: true }, { type: 'forget', skill: 'SAP' })).toEqual(EMPTY)
  })
})

describe('removing a job', () => {
  const excel = (job: typeof pine): Change => ({ type: 'answer', skill: 'Excel', have: true, job })
  const removePine: Change = { type: 'removeJob', skill: 'excel', company: 'harbor & pine', title: pine.title }

  it('forgets the skill with its last job, and not before', () => {
    expect(run(excel(pine), excel(dental), removePine).answers).toEqual([{ skill: 'Excel', have: true, jobs: [dental] }])
    expect(run(excel(pine), removePine)).toEqual(EMPTY)
  })

  it('leaves a skill that never had that job alone', () => {
    expect(run({ type: 'answer', skill: 'Excel', have: true }, removePine).answers).toHaveLength(1)
    expect(run(excel(dental), removePine).answers[0].jobs).toEqual([dental])
  })
})

describe('repeated skills', () => {
  it('puts the newest first, never one already answered, never twice, at most 100', () => {
    const e = run({ type: 'answer', skill: 'SAP', have: false }, { type: 'asked', skills: ['Excel'] }, { type: 'asked', skills: ['Workday', 'sap', 'MS Excel', 'workday'] })
    expect(e.asked).toEqual(['Workday', 'Excel'])
    expect(run({ type: 'asked', skills: Array.from({ length: 130 }, (_, i) => `Skill ${i}`) }).asked).toHaveLength(100)
  })

  it('says when an answer was to one', () => {
    const e = run({ type: 'asked', skills: ['Excel'] })
    expect(applyChange(e, { type: 'answer', skill: 'excel', have: false })).toMatchObject({ answeredAsked: true, next: { asked: [] } })
    expect(applyChange(e, { type: 'answer', skill: 'Gusto', have: true })).toMatchObject({ answeredAsked: false })
  })
})

describe('limits', () => {
  it('is full at 500 answers, but can still change one', () => {
    const e = run(...Array.from({ length: 500 }, (_, i): Change => ({ type: 'answer', skill: `Skill ${i}`, have: true })))
    expect(applyChange(e, { type: 'answer', skill: 'One more', have: true })).toBe('full')
    expect(applyChange(e, { type: 'answer', skill: 'Skill 3', have: false })).not.toBe('full')
  })

  it('is full at 10 jobs on one skill, but can still change one', () => {
    const at = (i: number): Change => ({ type: 'answer', skill: 'Excel', have: true, job: { ...pine, company: `Employer ${i}` } })
    const e = run(...Array.from({ length: 10 }, (_, i) => at(i)))
    expect(applyChange(e, at(10))).toBe('full')
    expect(applyChange(e, at(3))).not.toBe('full')
  })
})

describe('reading a change', () => {
  it.each([
    null, [], {}, { type: 'other', skill: 'x' }, { type: 'answer', skill: '  ', have: true }, { type: 'answer', skill: 'x' },
    { type: 'answer', skill: 'x'.repeat(81), have: true },
    { type: 'answer', skill: 'x', have: true, job: 'Harbor & Pine' },
    { type: 'answer', skill: 'x', have: true, job: { company: '', title: '', did: 'y' } },
    { type: 'answer', skill: 'x', have: true, job: { ...pine, company: 'y'.repeat(121) } },
    { type: 'answer', skill: 'x', have: true, job: { ...pine, did: 'y'.repeat(201) } },
    { type: 'removeJob', skill: 'x', company: '', title: '' },
    { type: 'asked', skills: 'Excel' },
  ])('refuses %j', (v) => expect(readChange(v)).toBeNull())

  it('turns line breaks into spaces, so a typed fact stays one line', () => {
    expect(readChange({ type: 'answer', skill: 'Excel', have: true, job: { ...pine, did: 'Built\nreports ' } })).toMatchObject({ job: { did: 'Built reports' } })
  })

  it('ignores the job on a no', () => {
    expect(readChange({ type: 'answer', skill: 'SAP', have: false, job: pine })).toEqual({ type: 'answer', skill: 'SAP', have: false })
  })

  it('drops repeated skills that are empty or too long and keeps the rest', () => {
    expect(readChange({ type: 'asked', skills: [' Excel ', '', 7, 'x'.repeat(81), 'SAP'] })).toEqual({ type: 'asked', skills: ['Excel', 'SAP'] })
  })
})

describe('resume jobs', () => {
  it('lists each job once, the picked resume first', () => {
    const r = (bullets: string[]) => ({ ...MOCK_PARSED_RESUME, experience: [{ title: 'Office Manager', company: 'Harbor & Pine', location: '', dates: '2019 to 2024', bullets }] })
    expect(resumeJobs([r(['Picked']), r(['Other'])])).toEqual([{ company: 'Harbor & Pine', title: 'Office Manager', dates: '2019 to 2024', lines: ['Picked'] }])
  })

  it('makes a messy parse safe to show and save', () => {
    const messy = [null, { company: null, title: 'x'.repeat(150), dates: null, bullets: null }, { company: null, title: '', dates: '', bullets: [] }, { company: 'Old\n Mill', title: '', dates: '', bullets: ['Filed', 7, ' '] }]
    expect(resumeJobs([{ experience: messy as never }])).toEqual([
      { company: '', title: 'x'.repeat(120), dates: '', lines: [] },
      { company: 'Old Mill', title: '', dates: '', lines: ['Filed'] },
    ])
  })

  it('lists only jobs that can be saved, even one cut at a space', () => {
    const [job] = resumeJobs([{ experience: [{ company: `${'x'.repeat(119)} y`, title: '', dates: '', bullets: [] }] }])
    expect(readChange({ type: 'answer', skill: 'Excel', have: true, job: { ...job, did: '' } })).toMatchObject({ job: { company: job.company } })
  })
})
