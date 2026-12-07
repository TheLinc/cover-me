import { describe, expect, test } from 'vitest'
import { detailLine, openItem, questionCount, whyLine } from './LetterQuestions'

describe('openItem', () => {
  test('asks about the top missing item the user has not answered', () => {
    expect(openItem(['ACLS', 'Epic'], 'Referred by Jane Chen')).toBe('ACLS')
    expect(openItem(['ACLS', 'Epic'], 'Getting (not held yet): ACLS, expected March 2027')).toBe('Epic')
    expect(openItem(['ACLS'], 'Leave out (never name): acls')).toBeUndefined()
    expect(openItem([], '')).toBeUndefined()
  })
})

describe('questionCount', () => {
  test('counts the missing item, the detail question and the why-line', () => {
    expect(questionCount('ACLS', { question: 'What was the result?', role: 'Nurse, Mercy' })).toBe(3)
    expect(questionCount('ACLS', undefined)).toBe(2)
  })

  test('is zero when there is nothing to ask, so no panel shows for the why-line alone', () => {
    expect(questionCount(undefined, undefined)).toBe(0)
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
