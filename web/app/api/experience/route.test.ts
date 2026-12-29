import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const auth = { user: { id: 'u1' } as { id: string } | null }
vi.mock('@/lib/supabase-server', () => ({
  getServerUser: async () => ({
    user: auth.user,
    supabase: { auth: { getSession: async () => ({ data: { session: auth.user ? { access_token: 'at' } : null } }) } },
  }),
}))

const { POST } = await import('./route')

const saved = { answers: [], asked: [] }
const change = { type: 'forget', skill: 'SAP', have: false }
const post = (body = JSON.stringify(change)) => POST(new NextRequest('http://localhost/api/experience', { method: 'POST', body }))

let fetchMock: ReturnType<typeof vi.fn>
beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://x.supabase.co')
  auth.user = { id: 'u1' }
  fetchMock = vi.fn(async () => Response.json(saved))
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('/api/experience', () => {
  it('passes the change on as the signed-in person and returns the new list', async () => {
    const res = await post()
    expect([res.status, await res.json()]).toEqual([200, saved])
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://x.supabase.co/functions/v1/experience')
    expect(init.method).toBe('POST')
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer at')
    expect(JSON.parse(init.body as string)).toEqual(change)
  })

  it("keeps the function's status and code", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ error: 'Full', code: 'FULL' }, { status: 409 }))
    const res = await post()
    expect([res.status, await res.json()]).toEqual([409, { error: 'Full', code: 'FULL' }])
  })

  it('signed out: 401, and nothing is forwarded', async () => {
    auth.user = null
    expect((await post()).status).toBe(401)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each([
    ['cannot be reached', async () => { throw new TypeError('fetch failed') }],
    ['answers with something other than JSON', async () => new Response('<html>', { status: 200 })],
  ])('a function that %s is a 502', async (_name, reply) => {
    fetchMock.mockImplementationOnce(reply)
    expect((await post()).status).toBe(502)
  })

  it('does not exist in production', async () => {
    vi.stubEnv('NEXT_PUBLIC_VERCEL_ENV', 'production')
    expect((await post()).status).toBe(404)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
