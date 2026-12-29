import { expect, test } from 'vitest'
import { yearCounts } from './resume-grounding'

test('year counts are read from digits, words, plus signs and decades (R3)', () => {
  expect(yearCounts('nine years; 9+ years; 12 yrs; twenty-five years; 15-year record; over a decade; two decades')).toEqual([9, 9, 12, 25, 15, 10, 20])
  expect(yearCounts('ten (10) years; 2.5 years')).toEqual([10, 2.5])
})
