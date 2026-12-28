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

describe('the resume as printed (R7, #653)', () => {
  it('leaves out the jobs and projects marked hidden', () => {
    const job = (title: string) => ({ title, company: 'Acme', location: '', dates: '2020', bullets: ['a'] })
    const r = asPrinted({ name: 'Ada', experience: [job('Clerk'), { ...job('Babysitter'), hidden: true }], projects: [{ name: 'App', bullets: [], hidden: true }] } as unknown as TailoredResume)
    expect(r.experience.map((e) => e.title)).toEqual(['Clerk'])
    expect(r.projects).toEqual([])
  })
})
