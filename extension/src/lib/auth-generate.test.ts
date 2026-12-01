import { afterEach, describe, expect, test, vi } from 'vitest'
import { generateViaBackend } from './auth'

const job = { title: 'Clerk', company: 'Acme', description: 'x'.repeat(200), url: 'https://example.com/1' }
const respond = (body: unknown) => vi.stubGlobal('fetch', vi.fn(async () => new Response(
  JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } })))

afterEach(() => vi.unstubAllGlobals())

describe('generateViaBackend', () => {
  test('returns the gaps the server found with the letter', async () => {
    respond({ letter: 'Dear team', thinResume: true, gaps: ['ACLS', 'Epic'] })
    await expect(generateViaBackend(job, 'token')).resolves.toEqual({ letter: 'Dear team', thinResume: true, gaps: ['ACLS', 'Epic'] })
  })

  test('a server without gaps gives none', async () => {
    respond({ letter: 'Dear team' })
    await expect(generateViaBackend(job, 'token')).resolves.toEqual({ letter: 'Dear team', thinResume: false, gaps: [] })
  })
})
