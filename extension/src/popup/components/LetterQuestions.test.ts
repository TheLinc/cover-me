import { describe, expect, test } from 'vitest'
import { detailLine, itemQuestion, openItem, whyLine } from './LetterQuestions'

describe('openItem', () => {
  test('asks about the top missing item the user has not answered', () => {
    expect(openItem(['ACLS', 'Epic'], 'Referred by Jane Chen')).toBe('ACLS')
    expect(openItem(['ACLS', 'Epic'], 'Getting (not held yet): ACLS, expected March 2027')).toBe('Epic')
    expect(openItem(['ACLS'], 'Leave out (never name): acls')).toBeUndefined()
    expect(openItem([], '')).toBeUndefined()
  })
})

describe('itemQuestion', () => {
  test('asks whether the user holds a credential, and whether they have worked with a skill', () => {
    expect(itemQuestion('ACLS', 'Current BLS and ACLS certification required').question).toBe('Do you have ACLS?')
    expect(itemQuestion('Meditech', 'Experience with Meditech charting').question).toBe('Have you worked with Meditech?')
  })

  test('asks nothing about a count of years, which only "No" could answer', () => {
    expect(itemQuestion('5+ years managing a team', '5+ years managing a team').askable).toBe(false)
  })
})

test('a detail answer is saved against the role it describes', () => {
  expect(detailLine({ question: 'What was the result?', role: 'Backend Engineer, Globex' }, ' Cut the nightly run from 4 hours to 40 minutes ')).toBe('Backend Engineer, Globex: Cut the nightly run from 4 hours to 40 minutes')
  expect(detailLine({ question: 'What was the result?', role: 'Backend Engineer, Globex' }, '  ')).toBe('')
})

test('the why-line is labelled for this letter only', () => {
  expect(whyLine('I want to work closer to patients')).toBe('Why this job: I want to work closer to patients')
  expect(whyLine(' ')).toBe('')
})
