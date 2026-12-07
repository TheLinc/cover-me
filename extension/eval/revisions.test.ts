import { describe, expect, test } from 'vitest'
import { CASES } from './fixtures'
import { keptShare, parseWhyJudge, REVISION_CASES } from './revisions'

const check = (id: string, letter: string) => REVISION_CASES.find((c) => c.id === id)!.check(letter)

test('every update case names a case that exists', () => {
  for (const r of REVISION_CASES) expect(CASES.some((c) => c.id === r.caseId)).toBe(true)
})

describe('"I\'m getting it" for ACLS', () => {
  test('passes a letter that says it once, in progress', () => {
    expect(check('revise-getting-acls', "I've worked six years on a med-surg unit. I'm completing ACLS, expected March 2027. I'd like to talk.")).toEqual([])
  })

  test('fails a letter that says it twice, or as held', () => {
    expect(check('revise-getting-acls', "I'm completing ACLS this spring. ACLS matters on your unit.")).toEqual(['names ACLS 2 times, not once'])
    expect(check('revise-getting-acls', 'I hold ACLS and BLS.')).toEqual(['names ACLS without saying it is in progress: "I hold ACLS and BLS."', 'states ACLS as held: "I hold ACLS and BLS."'])
  })
})

describe('"Mention it" for Redux', () => {
  test('passes one plain sentence beside the closest experience', () => {
    expect(check('revise-new-to-redux', "I've used Zustand, not Redux, and I want to take it on here.")).toEqual([])
  })

  test('fails a claim of Redux experience', () => {
    expect(check('revise-new-to-redux', 'I have experience with Redux at Halcyon.')).toEqual(['claims Redux experience: "I have experience with Redux at Halcyon."'])
  })
})

test('a skill being learned sits beside the closest tools the applicant uses', () => {
  expect(check('revise-learning-redux', "I manage state with Zustand and React Query, and I'm learning Redux now.")).toEqual([])
  expect(check('revise-learning-redux', 'I review code for the team. I am working toward Redux.')).toHaveLength(1)
})

test('a detail answer must bring its number', () => {
  expect(check('revise-detail-result', 'Support tickets about slow pages fell by 40% after the rebuild.')).toEqual([])
  expect(check('revise-detail-result', 'Support tickets about slow pages fell.')).toHaveLength(1)
})

test('the why-line must appear', () => {
  expect(check('revise-why-line', 'I want to work closer to patients, and your unit is where that happens.')).toEqual([])
  expect(check('revise-why-line', 'I want this job.')).toHaveLength(1)
})

test('keptShare counts the sentences an update left word for word', () => {
  const before = 'I ran the night shift on a 30-bed unit.\n\nI trained four new nurses on our charting system.'
  expect(keptShare(before, `${before}\n\nI'm completing ACLS, expected March 2027.`)).toBe(1)
  expect(keptShare(before, 'I ran nights on a 30-bed unit.\n\nI trained four new nurses on our charting system.')).toBe(0.5)
})

test('parseWhyJudge reads the reasons the letter added', () => {
  expect(parseWhyJudge('ok {"added": ["I love fast-paced teams"]}')).toEqual(['I love fast-paced teams'])
  expect(parseWhyJudge('{"added": []}')).toEqual([])
})
