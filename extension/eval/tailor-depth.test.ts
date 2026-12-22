import { expect, test } from 'vitest'
import type { ParsedResume, TailoredResume } from '../src/types'
import { checkDepth, tailorDepth } from './tailor-depth'

const resume = (bullets: string[], projects: string[] = []) => ({ experience: [{ bullets }], projects: [{ bullets: projects }] }) as unknown as ParsedResume
const runs = (n: number, depth: { kept: number; gain?: number; flagged?: number }) =>
  Array.from({ length: n }, (_, i) => ({ id: `case-${i}`, gain: 5, flagged: 0, ...depth }))

test('counts a bullet as kept when only its case, punctuation or place changed', () => {
  const input = resume(['Ran weekly payroll for 40 staff.', 'Answered customer calls'], ['Built a rota'])
  const out = { ...resume(['answered customer calls.', 'Ran payroll each week for 40 staff'], ['Built a rota']), atsScore: 60, atsScoreBefore: 52 } as TailoredResume
  expect(tailorDepth('a', input, out, 2)).toEqual({ id: 'a', kept: 2 / 3, gain: 8, flagged: 2 })
})

test('fails a run whose bullets mostly come back unchanged', () => {
  expect(checkDepth(runs(15, { kept: 0.66 })).result.failures).toEqual(['66% of bullets came back word for word: the resumes are barely tailored'])
  expect(checkDepth(runs(15, { kept: 0.4 })).result.failures).toEqual([])
})

test('fails a run that barely raises the match score, and warns on many flagged claims', () => {
  expect(checkDepth(runs(15, { kept: 0.35, gain: 1 })).result.failures).toHaveLength(1)
  expect(checkDepth(runs(15, { kept: 0.35, flagged: 1.3 })).result.warnings).toHaveLength(1)
})

test('makes no call on a handful of cases', () => {
  expect(checkDepth(runs(2, { kept: 1, gain: 0 })).result.failures).toEqual([])
})
