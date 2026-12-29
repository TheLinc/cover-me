import { afterEach, expect, test, vi } from 'vitest'
import type { ParsedResume } from '../../types'
import { generateCoverLetter } from './index'
import { parseResumeStructure } from './resume-parse'
import { tailorResume } from './resume-tailor'

const JOB = { title: 'Office Manager', company: 'Acme', description: 'Run the front office.', url: 'https://example.com/job' }
const PARSED = {
  name: 'Sam Lee', email: 'sam@example.com', phone: '', website: '',
  experience: [{ title: 'Office Lead', company: 'Initech', location: '', dates: '2020 – Present', bullets: ['Ran the front desk'] }],
  education: [], skills: '', otherSections: [], sectionOrder: ['experience'],
} as unknown as ParsedResume

afterEach(() => { vi.unstubAllGlobals() })

function stalledProvider(): { calls: () => number } {
  let calls = 0
  vi.stubGlobal('fetch', (_url: string, init: RequestInit) => {
    calls++
    return new Promise((_resolve, reject) => {
      if (init.signal?.aborted) reject(init.signal.reason)
      init.signal?.addEventListener('abort', () => reject(init.signal?.reason))
    })
  })
  return { calls: () => calls }
}

async function cancelDuring(run: (signal: AbortSignal) => Promise<unknown>, first = 1): Promise<number> {
  const provider = stalledProvider()
  const cancel = new AbortController()
  const done = run(cancel.signal)
  await vi.waitFor(() => expect(provider.calls()).toBe(first))
  cancel.abort()
  await expect(done).rejects.toThrow()
  await new Promise((r) => setTimeout(r, 20))
  return provider.calls()
}

test.each(['claude', 'openai'] as const)('Cancel stops an own-key %s letter at its first call', async (provider) => {
  expect(await cancelDuring((signal) => generateCoverLetter(JOB, 'Sam Lee, office lead', provider, 'sk-test', undefined, undefined, signal))).toBe(1)
})

test.each(['claude', 'openai'] as const)('Cancel stops an own-key %s tailor at its first two calls, the resume and the match', async (provider) => {
  expect(await cancelDuring((signal) => tailorResume({ job: JOB, resumeText: 'Sam Lee', parsed: PARSED }, provider, 'sk-test', undefined, signal), 2)).toBe(2)
})

test.each(['claude', 'openai'] as const)('Cancel stops an own-key %s resume read', async (provider) => {
  expect(await cancelDuring((signal) => parseResumeStructure('Sam Lee, office lead', provider, 'sk-test', signal))).toBe(1)
})
