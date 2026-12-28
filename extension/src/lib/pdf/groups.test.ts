import { describe, expect, it } from 'vitest'
import { bulletParts, joinParts, tidyParts } from './groups'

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
