import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const auth = { user: { id: 'u1' } as { id: string } | null, token: 'at' }
vi.mock('@/lib/supabase-server', () => ({
  getServerUser: async () => ({
    user: auth.user,
    supabase: { auth: { getSession: async () => ({ data: { session: auth.user ? { access_token: auth.token } : null } }) } },
  }),
}))

const { DELETE, GET, PATCH, POST } = await import('./route')

let fetchMock: ReturnType<typeof vi.fn>
beforeEach(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://x.supabase.co'
  auth.user = { id: 'u1' }
  fetchMock = vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }))
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

const call = () => fetchMock.mock.calls[0] as unknown as [URL | string, RequestInit]

describe('/api/applications', () => {
  it('GET with detail asks the function for that one application', async () => {
    const res = await GET(new NextRequest('http://localhost/api/applications?detail=abc&q=ignored'))
    expect(res.status).toBe(200)
    const [url, init] = call()
    expect(String(url)).toBe('https://x.supabase.co/functions/v1/applications?detail=abc')
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer at')
  })

  it('asks for the same resume fields as the extension (#653)', async () => {
    await GET(new NextRequest('http://localhost/api/applications?detail=abc'))
    const newest = /'X-Resume-Fields': '(\d+)'/.exec(readFileSync('../extension/src/lib/auth.ts', 'utf8'))![1]
    expect((call()[1].headers as Record<string, string>)['X-Resume-Fields']).toBe(newest)
  })

  it('GET with posting asks the function for that posting (#546)', async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ posting: 'Runs the studio.' }), { status: 200 }))
    const res = await GET(new NextRequest('http://localhost/api/applications?posting=abc'))
    expect(await res.json()).toEqual({ posting: 'Runs the studio.' })
    expect(String(call()[0])).toBe('https://x.supabase.co/functions/v1/applications?posting=abc')
  })

  it('GET with file asks the function for that Word file', async () => {
    await GET(new NextRequest(`http://localhost/api/applications?file=${'a'.repeat(64)}`))
    expect(String(call()[0])).toBe(`https://x.supabase.co/functions/v1/applications?file=${'a'.repeat(64)}`)
  })

  it('POST forwards a job added by hand and the function status (#661)', async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ existing: { title: 'Office Manager' } }), { status: 409 }))
    const job = { title: 'Office Manager', company: 'Harbor & Pine' }
    const res = await POST(new NextRequest('http://localhost/api/applications', { method: 'POST', body: JSON.stringify(job) }))
    expect(res.status).toBe(409)
    const [url, init] = call()
    expect(String(url)).toBe('https://x.supabase.co/functions/v1/applications?add=1')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body as string)).toEqual(job)
  })

  it('PATCH forwards the stage and the function status', async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ error: 'Not found' }), { status: 404 }))
    const res = await PATCH(new NextRequest('http://localhost/api/applications?id=abc', { method: 'PATCH', body: JSON.stringify({ stage: 'offer' }) }))
    expect(res.status).toBe(404)
    const [url, init] = call()
    expect(String(url)).toBe('https://x.supabase.co/functions/v1/applications?id=abc')
    expect(init.method).toBe('PATCH')
    expect(JSON.parse(init.body as string)).toEqual({ stage: 'offer' })
  })

  it('DELETE forwards the id', async () => {
    const res = await DELETE(new NextRequest('http://localhost/api/applications?id=abc', { method: 'DELETE' }))
    expect(res.status).toBe(200)
    expect(String(call()[0])).toBe('https://x.supabase.co/functions/v1/applications?id=abc')
    expect(call()[1].method).toBe('DELETE')
  })

  it.each(['letter', 'resume'])('DELETE with a %s asks for that file alone (#546)', async (file) => {
    await DELETE(new NextRequest(`http://localhost/api/applications?id=abc&${file}=f1`, { method: 'DELETE' }))
    expect(String(call()[0])).toBe(`https://x.supabase.co/functions/v1/applications?${file}=f1`)
    expect(call()[1].method).toBe('DELETE')
  })

  it('signed out: 401, and nothing is forwarded', async () => {
    auth.user = null
    expect((await DELETE(new NextRequest('http://localhost/api/applications?id=abc', { method: 'DELETE' }))).status).toBe(401)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('a function that cannot be reached is a 502', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'))
    expect((await GET(new NextRequest('http://localhost/api/applications?detail=abc'))).status).toBe(502)
  })
})
