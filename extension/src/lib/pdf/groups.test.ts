import { describe, expect, it } from 'vitest'
import { asPrinted, bulletParts, joinParts, tidyParts } from './groups'
import type { TailoredResume } from './types'

const entry = { bullets: ['a', 'b', 'c'], groups: [{ heading: 'Payroll', at: 0 }, { heading: 'Training', at: 2 }] }

describe('bullet headings', () => {
  it('splits bullets under their headings and joins them back the same', () => {
    expect(bulletParts(entry)).toEqual([{ heading: 'Payroll', bullets: ['a', 'b'] }, { heading: 'Training', bullets: ['c'] }])
    expect(joinParts(bulletParts(entry))).toEqual(entry)
  })

  it('keeps an entry with no headings as one part', () => {
    expect(joinParts(bulletParts({ bullets: ['a'] }))).toEqual({ bullets: ['a'], groups: undefined })
    expect(bulletParts({})).toEqual([{ heading: '', bullets: [] }])
  })

  it('drops an emptied group, and joins bullets under a cleared heading to the group above', () => {
    const parts = [{ heading: 'Payroll', bullets: ['a', ' '] }, { heading: ' ', bullets: ['b'] }, { heading: 'Training', bullets: [''] }]
    expect(joinParts(tidyParts(parts))).toEqual({ bullets: ['a', 'b'], groups: [{ heading: 'Payroll', at: 0 }] })
  })
})

describe('the resume as printed (R7, R16, #653)', () => {
  const job = (title: string, dates: string) => ({ title, company: 'Acme', location: '', dates, bullets: ['a'] })
  const resume = {
    name: 'Ada', experience: [job('Front Desk Agent', 'Jul 2025 – Present'), job('Sales Associate', 'Nov 2022 – Aug 2023'), { ...job('Babysitter', '2018 – 2020'), hidden: true }],
    projects: [{ name: 'App', bullets: [], hidden: true }],
    otherSections: [{ heading: 'Volunteer', amongJobs: true, lines: ['Church sound booth'], entries: [
      { name: 'Animal Rescue', dates: 'Saturdays since March 2023', bullets: ['b'] },
      { name: 'Mileage Desk', subtitle: 'Senior Rides', dates: 'Jan 2022 – Dec 2022', bullets: ['c'] },
      { name: 'Food drive', bullets: ['d'] },
    ] }],
  } as unknown as TailoredResume

  it('puts dated related work among the jobs by date, labelled, and leaves hidden entries out', () => {
    const r = asPrinted(resume)
    expect(r.experience.map((e) => [e.title, e.company])).toEqual([['Front Desk Agent', 'Acme'], ['Volunteer', 'Animal Rescue'], ['Sales Associate', 'Acme'], ['Mileage Desk (volunteer)', 'Senior Rides']])
    expect(r.projects).toEqual([])
    expect(r.otherSections![0]).toMatchObject({ lines: ['Church sound booth'], entries: [{ name: 'Food drive' }] })
  })

  it('leaves a section alone unless it is marked', () => {
    const r = asPrinted({ ...resume, otherSections: resume.otherSections!.map((s) => ({ ...s, amongJobs: undefined })) })
    expect(r.experience).toHaveLength(2)
    expect(r.otherSections![0].entries).toHaveLength(3)
  })
})
