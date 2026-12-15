import { afterEach, expect, test, vi } from 'vitest'
import { generateViaBackend, reviseViaBackend } from './auth'

afterEach(() => vi.unstubAllGlobals())

test('generateViaBackend returns the gaps the server found with the letter', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ letter: 'Dear team', thinResume: true, gaps: ['ACLS', 'Epic'] }), { status: 200 })))
  const job = { title: 'Nurse', company: 'Mercy', description: 'x', url: '' }
  await expect(generateViaBackend(job, 'token')).resolves.toEqual({ letter: 'Dear team', thinResume: true, gaps: ['ACLS', 'Epic'] })
})

test('generateViaBackend returns the detail question and the update token (#454)', async () => {
  const detail = { question: 'What was the result?', role: 'Office Manager, Northwind' }
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ letter: 'Dear team', gaps: [], detail, reviseToken: 'tok-1' }), { status: 200 })))
  const job = { title: 'Nurse', company: 'Mercy', description: 'x', url: '' }
  await expect(generateViaBackend(job, 'token')).resolves.toMatchObject({ detail, reviseToken: 'tok-1' })
})

test('reviseViaBackend sends the token, letter and answers, and returns the new letter (#454)', async () => {
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify({ letter: 'Dear team, updated' }), { status: 200 }))
  vi.stubGlobal('fetch', fetchMock)
  const job = { title: 'Nurse', company: 'Mercy', description: 'x', url: '' }
  await expect(reviseViaBackend(job, 'token', 'About you', { token: 'tok-1', letter: 'Dear team', answers: ['Has: ACLS'] })).resolves.toBe('Dear team, updated')
  expect(JSON.parse(fetchMock.mock.calls[0][1].body as string)).toEqual({ job, supplemental: 'About you', revise: { token: 'tok-1', letter: 'Dear team', answers: ['Has: ACLS'] } })
})

test('a refused update shows the server\'s reason, not a limit prompt (#454)', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: "You've updated this letter 3 times. Write a new one to change it again." }), { status: 429 })))
  const job = { title: 'Nurse', company: 'Mercy', description: 'x', url: '' }
  await expect(reviseViaBackend(job, 'token', undefined, { token: 'tok-1', letter: 'Dear team', answers: ['Has: ACLS'] })).rejects.toThrow("You've updated this letter 3 times")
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
