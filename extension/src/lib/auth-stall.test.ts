import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import * as auth from './auth'
import { callClaude } from './ai/claude'
import { callOpenAI } from './ai/openai'
import { parseResumeStructure } from './ai/resume-parse'
import type { CoverLetter, JobData, TailoredResume } from '../types'

const job: JobData = { title: 'Analyst', company: 'Acme', description: 'Do things', url: 'https://acme.test/job' }
const letter = { id: 'l1', job, letter: 'Dear Acme', createdAt: '2026-01-01T00:00:00Z' } as CoverLetter

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', (_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
    init.signal?.addEventListener('abort', () => reject(init.signal?.reason))
  }))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const calls: [string, () => Promise<unknown>][] = [
  ['signIn', () => auth.signIn('a@b.c', 'pw')],
  ['signUp', () => auth.signUp('a@b.c', 'pw')],
  ['signOut', () => auth.signOut('t')],
  ['generateViaBackend', () => auth.generateViaBackend(job, 't')],
  ['answerViaBackend', () => auth.answerViaBackend('t', { job, question: 'Why?', jobSource: 'page' })],
  ['tailorViaBackend', () => auth.tailorViaBackend(job, 't')],
  ['uploadResumeToBackend', () => auth.uploadResumeToBackend('t', 'resume', 'r.pdf', true)],
  ['uploadDesignFileToBackend', () => auth.uploadDesignFileToBackend('t', 'h', 'AAAA', 'th')],
  ['startBilling', () => auth.startBilling('t', 'checkout')],
  ['saveLetterToBackend', () => auth.saveLetterToBackend('t', letter)],
  ['updateLetterOnBackend', () => auth.updateLetterOnBackend('t', letter)],
  ['uploadLocalHistory', () => auth.uploadLocalHistory('t', [letter], [])],
  ['fetchLettersFromBackend', () => auth.fetchLettersFromBackend('t')],
  ['fetchApplicationsFromBackend', () => auth.fetchApplicationsFromBackend('t')],
  ['saveResumeEditToBackend', () => auth.saveResumeEditToBackend('t', 'id', {} as TailoredResume)],
  ['saveSectionOrderToBackend', () => auth.saveSectionOrderToBackend('t', [], [])],
  ['deleteApplicationFromBackend', () => auth.deleteApplicationFromBackend('t', 'id')],
  ['deleteLetterFromBackend', () => auth.deleteLetterFromBackend('t', 'id')],
  ['callClaude (own key)', () => callClaude('hi', 'key')],
  ['callOpenAI (own key)', () => callOpenAI('hi', 'key')],
  ['parseResumeStructure with Claude (own key)', () => parseResumeStructure('resume', 'claude', 'key')],
  ['parseResumeStructure with OpenAI (own key)', () => parseResumeStructure('resume', 'openai', 'key')],
]

test.each(calls)('%s gives up on a stalled server with a message the user can act on', async (_name, call) => {
  const result = call().then(() => 'resolved', (err: Error) => err.message)
  await vi.advanceTimersByTimeAsync(180_000)
  expect(await result).toMatch(/stopped responding .* Check your internet and try again/)
})

test('fetchFirstMonthOffer leaves the offer out when billing stalls', async () => {
  const result = auth.fetchFirstMonthOffer('t')
  await vi.advanceTimersByTimeAsync(180_000)
  expect(await result).toBeNull()
})
