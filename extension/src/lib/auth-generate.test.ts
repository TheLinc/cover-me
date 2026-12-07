import { afterEach, expect, test, vi } from 'vitest'
import { generateViaBackend } from './auth'

afterEach(() => vi.unstubAllGlobals())

test('generateViaBackend returns the gaps the server found with the letter', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ letter: 'Dear team', thinResume: true, gaps: ['ACLS', 'Epic'] }), { status: 200 })))
  const job = { title: 'Nurse', company: 'Mercy', description: 'x', url: '' }
  await expect(generateViaBackend(job, 'token')).resolves.toEqual({ letter: 'Dear team', thinResume: true, gaps: ['ACLS', 'Epic'] })
})
