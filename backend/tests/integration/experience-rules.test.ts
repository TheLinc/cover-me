import { describe, expect, it } from 'vitest'
import { applyChange, type Change, EMPTY, readChange, resumeJobs, skillKey } from '../../supabase/functions/_shared/experience.ts'

const pine = { company: 'Harbor & Pine', title: 'Office Manager', did: 'Ran weekly invoicing for 40 clients' }
const dental = { company: 'Lakeside Dental', title: 'Receptionist', did: '' }
const foodBank = { company: 'Food bank volunteer', title: '', did: 'Built the donation sheet', outside: true as const }
const run = (...changes: Change[]) => changes.reduce((e, c) => {
  const r = applyChange(e, c)
  if (r === 'full') throw new Error('full')
  return r.next
}, EMPTY)

describe('answers', () => {
  it('treats another spelling of a Microsoft product as the same skill', () => {
    expect(run(
      { type: 'answer', skill: 'Microsoft Excel', have: true, jobs: [pine] },
      { type: 'answer', skill: ' excel ', have: true, jobs: [dental] },
    )).toEqual({ answers: [{ skill: 'Microsoft Excel', have: true, jobs: [pine, dental] }], asked: [] })
  })

  it.each([['Excel', 'Excel VBA'], ['Project', 'Microsoft Project'], ['Java', 'JavaScript']])('keeps %s and %s apart', (a, b) => {
    expect(skillKey(a)).not.toBe(skillKey(b))
  })

  it('replaces what they did when the job is the same', () => {
    const e = run(
      { type: 'answer', skill: 'Gusto', have: true, jobs: [pine] },
      { type: 'answer', skill: 'Gusto', have: true, jobs: [{ ...pine, company: 'harbor & pine', did: 'Moved payroll from paper' }] },
    )
    expect(e.answers[0].jobs.map((j) => j.did)).toEqual(['Moved payroll from paper'])
  })

  it('a yes with no job keeps the jobs already saved', () => {
    expect(run({ type: 'answer', skill: 'Gusto', have: true, jobs: [pine] }, { type: 'answer', skill: 'Gusto', have: true }).answers[0].jobs).toEqual([pine])
  })

  it('saves several places at once and drops the ones no longer picked', () => {
    const e = run(
      { type: 'answer', skill: 'Gusto', have: true, jobs: [pine, dental] },
      { type: 'answer', skill: 'Gusto', have: true, jobs: [{ ...dental, did: 'Ran payroll' }, foodBank], drop: [{ company: 'harbor & pine', title: pine.title }] },
    )
    expect(e.answers[0].jobs).toEqual([{ ...dental, did: 'Ran payroll' }, foodBank])
  })

  it('keeps the skill when every place is dropped', () => {
    expect(run({ type: 'answer', skill: 'Gusto', have: true, jobs: [pine] }, { type: 'answer', skill: 'Gusto', have: true, drop: [pine] }).answers).toEqual([{ skill: 'Gusto', have: true, jobs: [] }])
  })

  it('keeps a job and something outside a job apart when they share a name', () => {
    const job = { company: foodBank.company, title: '', did: 'Paid work' }
    const both: Change = { type: 'answer', skill: 'Excel', have: true, jobs: [job, foodBank] }
    expect(run(both).answers[0].jobs).toEqual([job, foodBank])
    expect(run(both, { type: 'removeJob', skill: 'Excel', company: foodBank.company, title: '', outside: true }).answers[0].jobs).toEqual([job])
  })

  it('a no clears the jobs, and forgetting it asks again', () => {
    const no = run({ type: 'answer', skill: 'SAP', have: true, jobs: [pine] }, { type: 'answer', skill: 'SAP', have: false })
    expect(no).toEqual({ answers: [{ skill: 'SAP', have: false, jobs: [] }], asked: [] })
    expect(applyChange(no, { type: 'forget', skill: 'sap', have: false })).toMatchObject({ next: { answers: [], asked: ['SAP'] } })
  })

  it('forgetting a yes does not ask about it', () => {
    expect(run({ type: 'answer', skill: 'SAP', have: true }, { type: 'forget', skill: 'SAP', have: true })).toEqual(EMPTY)
  })

  it('forgets only the answer the page was showing, not a newer one', () => {
    const yes = run({ type: 'answer', skill: 'SAP', have: true })
    expect(applyChange(yes, { type: 'forget', skill: 'SAP', have: false })).toMatchObject({ next: yes })
    const placed = run({ type: 'answer', skill: 'SAP', have: true, jobs: [pine] })
    expect(applyChange(placed, { type: 'forget', skill: 'SAP', have: true })).toMatchObject({ next: placed })
  })

  it('keeps the saved line when a place comes without one, and clears it when it comes empty', () => {
    const saved: Change = { type: 'answer', skill: 'Gusto', have: true, jobs: [pine] }
    const again = (did?: string): Change => ({ type: 'answer', skill: 'Gusto', have: true, jobs: [{ company: pine.company, title: pine.title, did }] })
    expect(run(saved, again()).answers[0].jobs).toEqual([pine])
    expect(run(saved, again('')).answers[0].jobs).toEqual([{ ...pine, did: '' }])
    expect(run(again()).answers[0].jobs).toEqual([{ ...pine, did: '' }])
  })
})

describe('removing a job', () => {
  const excel = (job: typeof pine): Change => ({ type: 'answer', skill: 'Excel', have: true, jobs: [job] })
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
    const at = (i: number): Change => ({ type: 'answer', skill: 'Excel', have: true, jobs: [{ ...pine, company: `Employer ${i}` }] })
    const e = run(...Array.from({ length: 10 }, (_, i) => at(i)))
    expect(applyChange(e, at(10))).toBe('full')
    expect(applyChange(e, at(3))).not.toBe('full')
  })
})

describe('reading a change', () => {
  it.each([
    null, [], {}, { type: 'other', skill: 'x' }, { type: 'answer', skill: '  ', have: true }, { type: 'answer', skill: 'x' },
    { type: 'answer', skill: 'x'.repeat(81), have: true },
    { type: 'answer', skill: 'x', have: true, jobs: 'Harbor & Pine' },
    { type: 'answer', skill: 'x', have: true, jobs: [pine, 'Harbor & Pine'] },
    { type: 'answer', skill: 'x', have: true, jobs: [pine], drop: pine },
    { type: 'answer', skill: 'x', have: true, jobs: [{ company: '', title: '', did: 'y' }] },
    { type: 'answer', skill: 'x', have: true, jobs: [{ ...pine, company: 'y'.repeat(121) }] },
    { type: 'answer', skill: 'x', have: true, jobs: [{ ...pine, did: 'y'.repeat(201) }] },
    { type: 'removeJob', skill: 'x', company: '', title: '' },
    { type: 'forget', skill: 'x' },
    { type: 'asked', skills: 'Excel' },
  ])('refuses %j', (v) => expect(readChange(v)).toBeNull())

  it('turns line breaks into spaces, so a typed fact stays one line', () => {
    expect(readChange({ type: 'answer', skill: 'Excel', have: true, jobs: [{ ...pine, did: 'Built\nreports ' }] })).toMatchObject({ jobs: [{ did: 'Built reports' }] })
  })

  it('keeps the outside mark only when it is true', () => {
    const read = (outside: unknown) => readChange({ type: 'answer', skill: 'Excel', have: true, jobs: [{ ...foodBank, outside }] })
    expect(read(true)).toMatchObject({ jobs: [foodBank] })
    expect(read('yes')).toEqual({ type: 'answer', skill: 'Excel', have: true, jobs: [{ company: foodBank.company, title: '', did: foodBank.did }], drop: [] })
  })

  it('ignores the jobs on a no', () => {
    expect(readChange({ type: 'answer', skill: 'SAP', have: false, jobs: [pine] })).toEqual({ type: 'answer', skill: 'SAP', have: false })
  })

  it('drops repeated skills that are empty or too long and keeps the rest', () => {
    expect(readChange({ type: 'asked', skills: [' Excel ', '', 7, 'x'.repeat(81), 'SAP'] })).toEqual({ type: 'asked', skills: ['Excel', 'SAP'] })
  })
})

describe('resume jobs', () => {
  const pine = (bullets: string[], dates = '2019 to 2024') => ({ title: 'Office Manager', company: 'Harbor & Pine', location: '', dates, bullets })
  const dental = { title: 'Receptionist', company: 'Lakeside Dental', location: '', dates: '2016 to 2019', bullets: ['Checked in patients'] }

  it("lists a job on two resumes once, with each resume's own lines, the picked one first", () => {
    expect(resumeJobs([{ experience: [pine(['Picked'])] }, { experience: [pine(['Other'], '2019 to now'), dental] }])).toEqual([
      { company: 'Harbor & Pine', title: 'Office Manager', dates: '2019 to 2024', resumeLines: [{ from: [0], lines: ['Picked'] }, { from: [1], lines: ['Other'] }] },
      { company: 'Lakeside Dental', title: 'Receptionist', dates: '2016 to 2019', resumeLines: [{ from: [1], lines: ['Checked in patients'] }] },
    ])
  })

  it('takes the dates from another resume when the picked one has none', () => {
    expect(resumeJobs([{ experience: [pine([], '')] }, { experience: [pine([])] }])[0].dates).toBe('2019 to 2024')
  })

  it('shows the same lines on two resumes once, naming both', () => {
    expect(resumeJobs([{ experience: [dental] }, { experience: [pine(['Ran it'])] }, { experience: [dental] }])[0].resumeLines).toEqual([{ from: [0, 2], lines: ['Checked in patients'] }])
  })

  it('keeps every line when one resume lists the same job twice', () => {
    expect(resumeJobs([{ experience: [pine(['First']), pine(['Second'])] }])[0].resumeLines).toEqual([{ from: [0], lines: ['First', 'Second'] }])
  })

  it("skips a resume that isn't read yet without moving the others' numbers", () => {
    expect(resumeJobs([null, { experience: [dental] }])[0].resumeLines[0].from).toEqual([1])
  })

  it('makes a messy parse safe to show and save', () => {
    const messy = [null, { company: null, title: 'x'.repeat(150), dates: null, bullets: null }, { company: null, title: '', dates: '', bullets: [] }, { company: 'Old\n Mill', title: '', dates: '', bullets: ['Filed', 7, ' '] }]
    expect(resumeJobs([{ experience: messy }])).toEqual([
      { company: '', title: 'x'.repeat(120), dates: '', resumeLines: [] },
      { company: 'Old Mill', title: '', dates: '', resumeLines: [{ from: [0], lines: ['Filed'] }] },
    ])
  })

  it('lists only jobs that can be saved, even one cut at a space', () => {
    const [job] = resumeJobs([{ experience: [{ company: `${'x'.repeat(119)} y`, title: '', dates: '', bullets: [] }] }])
    expect(readChange({ type: 'answer', skill: 'Excel', have: true, jobs: [{ ...job, did: '' }] })).toMatchObject({ jobs: [{ company: job.company }] })
  })
})
