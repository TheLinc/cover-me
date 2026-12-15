import { expect, test } from 'vitest'
import type { CoverJob } from '../types'
import { changedShare, letterChanged } from './edit-share'

const LETTER = 'I ran the night desk for six years. Could we talk about your intake work? Thank you for your time.'

test('an untouched letter, or one with only spacing changed, is 0', () => {
  expect(changedShare(LETTER, LETTER)).toBe(0)
  expect(changedShare(LETTER, LETTER.replace(/ /g, '\n'))).toBe(0)
})

test('a letter rewritten from scratch is 100', () => {
  expect(changedShare(LETTER, 'Hello, please find my resume attached.')).toBe(100)
  expect(changedShare(LETTER, '')).toBe(100)
})

test('changing one word of twenty still counts, as 10', () => {
  expect(changedShare(LETTER, LETTER.replace('night', 'day'))).toBe(10)
})

test('changing two words of twenty is 10', () => {
  expect(changedShare(LETTER, LETTER.replace('night desk', 'day shift'))).toBe(10)
})

test('cutting the last sentence counts the words removed', () => {
  expect(changedShare(LETTER, LETTER.replace(' Thank you for your time.', ''))).toBe(30)
})

const run = (letter: string, createdAt: string): CoverJob => ({ id: 'r', status: 'done', job: { title: 'Clerk', company: 'Acme', description: '', url: '' }, letter, createdAt, startedAt: 0 })

test('compares against the run that made the letter shown', () => {
  expect(letterChanged(run(LETTER, 't1'), 't1', LETTER.replace('night desk', 'day shift'))).toBe(10)
})

test('a newer run than the letter shown, or none, sends no number', () => {
  expect(letterChanged(run('Hello, please find my resume attached.', 't2'), 't1', LETTER)).toBeUndefined()
  expect(letterChanged(undefined, 't1', LETTER)).toBeUndefined()
})
