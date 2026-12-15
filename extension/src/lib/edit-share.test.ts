import { expect, test } from 'vitest'
import { changedShare } from './edit-share'

const LETTER = 'I ran the night desk for six years. Could we talk about your intake work? Thank you for your time.'

test('an untouched letter, or one with only spacing changed, is 0', () => {
  expect(changedShare(LETTER, LETTER)).toBe(0)
  expect(changedShare(LETTER, LETTER.replace(/ /g, '\n'))).toBe(0)
})

test('a letter rewritten from scratch is 100', () => {
  expect(changedShare(LETTER, 'Hello, please find my resume attached.')).toBe(100)
  expect(changedShare(LETTER, '')).toBe(100)
})

test('changing two words of twenty rounds to 10', () => {
  expect(changedShare(LETTER, LETTER.replace('night desk', 'day shift'))).toBe(10)
})

test('cutting the last sentence counts the words removed', () => {
  expect(changedShare(LETTER, LETTER.replace(' Thank you for your time.', ''))).toBe(30)
})
