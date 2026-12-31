import { afterEach, expect, test, vi } from 'vitest'
import { fetchSavedJobs } from './auth'

const row = (id: string, createdAt: string) => ({ id, title: 'Clerk', company: 'Harbor & Pine', url: '', createdAt, coverLetters: [], tailoredResumes: [] })

afterEach(() => vi.unstubAllGlobals())

function pages(...bodies: unknown[]) {
  const fetchMock = vi.fn(async (_url: string) => new Response(JSON.stringify(bodies.shift()), { status: 200 }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

// Two jobs can share a created_at, so a page that starts after the last one would skip the second (#682).
test('reads every page, and starts each one so that a job with the same time as the last is not skipped', async () => {
  const fetchMock = pages(
    { applications: [row('a', '2026-12-02T10:00:00.123456+00:00'), row('b', '2026-12-01T10:00:00.123456+00:00')], hasMore: true },
    { applications: [row('b', '2026-12-01T10:00:00.123456+00:00'), row('c', '2026-12-01T10:00:00.123456+00:00')], hasMore: false },
  )
  expect((await fetchSavedJobs('at')).map((j) => j.id)).toEqual(['a', 'b', 'c'])
  const asked = fetchMock.mock.calls.map(([url]) => new URL(url, 'https://x.example').searchParams)
  expect(asked[0].get('summary')).toBe('1')
  expect(asked[0].get('before')).toBeNull()
  expect(asked[1].get('before')).toBe('2026-12-01T10:00:00.124Z')
})

test.each([
  ['no list', [{}]],
  ['no word on whether there is more', [{ applications: [] }]],
  ['a page that adds nothing new', [{ applications: [row('a', '2026-12-02')], hasMore: true }, { applications: [row('a', '2026-12-02')], hasMore: true }]],
])('an answer with %s is an error, not an account without those jobs', async (_, bodies) => {
  pages(...bodies)
  await expect(fetchSavedJobs('at')).rejects.toThrow('Invalid response from server.')
})

test('a refusal is an error', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{"error":"Invalid token"}', { status: 500 })))
  await expect(fetchSavedJobs('at')).rejects.toThrow('Invalid token')
})
