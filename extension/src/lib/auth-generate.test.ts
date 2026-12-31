import { afterEach, expect, test, vi } from 'vitest'
import { generateViaBackend } from './auth'

afterEach(() => vi.unstubAllGlobals())

test('generateViaBackend returns the gaps the server found and the job it saved with the letter', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ letter: 'Dear team', thinResume: true, gaps: ['ACLS', 'Epic'], jobId: 'j1' }), { status: 200 })))
  const job = { title: 'Nurse', company: 'Mercy', description: 'x', url: '' }
  await expect(generateViaBackend(job, 'token')).resolves.toEqual({ letter: 'Dear team', thinResume: true, gaps: ['ACLS', 'Epic'], jobId: 'j1' })
})

const ndjson = (lines: unknown[], chunk = 7) => {
  const text = lines.map((l) => (l === '' ? '' : JSON.stringify(l))).join('\n')
  const bytes = new TextEncoder().encode(text)
  return new Response(new ReadableStream({
    start(c) {
      for (let i = 0; i < bytes.length; i += chunk) c.enqueue(bytes.slice(i, i + chunk))
      c.close()
    },
  }), { status: 200, headers: { 'Content-Type': 'application/x-ndjson' } })
}

test('generateViaBackend asks for the progress stream and reports each step and the write step\'s thinking (#519)', async () => {
  const fetch = vi.fn(async () => ndjson([
    '',
    { type: 'step', step: 'write' },
    { type: 'thinking', text: 'Reading the posting for ICU duties. Then the res' },
    { type: 'thinking', text: 'ume. ' },
    '',
    { type: 'step', step: 'check' },
    { type: 'step', step: 'fix' },
    { type: 'done', letter: 'Dear team', gaps: ['ACLS'] },
  ]))
  vi.stubGlobal('fetch', fetch)
  const progress: string[] = []
  const job = { title: 'Nurse', company: 'Mercy', description: 'x', url: '' }
  await expect(generateViaBackend(job, 'token', undefined, undefined, undefined, (p) => progress.push(p))).resolves.toEqual({ letter: 'Dear team', thinResume: undefined, gaps: ['ACLS'] })
  expect((fetch.mock.calls[0] as unknown as [string, RequestInit])[1].headers).toMatchObject({ Accept: 'application/x-ndjson' })
  expect(progress).toEqual(['', 'Planning: Reading the posting for ICU duties.', 'Planning: Then the resume.', 'Checking', 'Fixing'])
})

test('a failure inside the progress stream comes back as that error (#519)', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ndjson([{ type: 'step', step: 'write' }, { type: 'error', error: 'AI generation failed. Please try again.' }])))
  const job = { title: 'Nurse', company: 'Mercy', description: 'x', url: '' }
  await expect(generateViaBackend(job, 'token')).rejects.toThrow('AI generation failed. Please try again.')
})

test('a progress stream that stops before its result fails the letter (#519)', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ndjson([{ type: 'step', step: 'write' }, { type: 'thinking', text: 'Reading the posting. ' }])))
  const job = { title: 'Nurse', company: 'Mercy', description: 'x', url: '' }
  await expect(generateViaBackend(job, 'token')).rejects.toThrow('Invalid response from server. Please try again.')
})
