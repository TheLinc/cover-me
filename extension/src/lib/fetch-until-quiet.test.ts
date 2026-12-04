import { afterEach, expect, test, vi } from 'vitest'
import { fetchUntilQuiet } from './fetch-until-quiet'

afterEach(() => { vi.unstubAllGlobals() })

function stalledFetch(): void {
  vi.stubGlobal('fetch', (_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
    init.signal?.addEventListener('abort', () => reject(init.signal?.reason))
  }))
}

function tricklingFetch(gaps: number[], end: boolean, abortError?: Error): void {
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    const body = new ReadableStream<Uint8Array>({
      async start(controller) {
        init.signal?.addEventListener('abort', () => controller.error(abortError ?? init.signal?.reason))
        for (const gap of gaps) {
          await new Promise((r) => setTimeout(r, gap))
          controller.enqueue(new TextEncoder().encode(' '))
        }
        if (end) {
          controller.enqueue(new TextEncoder().encode('{"ok":true}'))
          controller.close()
        }
      },
    })
    return new Response(body, { status: 200 })
  })
}

test('a call with no answer fails once it has been quiet for the limit', async () => {
  stalledFetch()
  await expect(fetchUntilQuiet('https://x', {}, 50)).rejects.toThrow(/stopped responding/)
})

test('a body that keeps arriving runs past the limit', async () => {
  tricklingFetch([30, 30, 30, 30], true)
  const res = await fetchUntilQuiet('https://x', {}, 60)
  expect(await res.json()).toEqual({ ok: true })
})

test('a body that stops arriving fails once it has been quiet for the limit', async () => {
  tricklingFetch([10], false)
  const res = await fetchUntilQuiet('https://x', {}, 50)
  await expect(res.text()).rejects.toThrow(/stopped responding/)
})

test('a body that stops arriving keeps the plain message where Chrome reads it as "Failed to fetch" (#470)', async () => {
  tricklingFetch([10], false, new TypeError('Failed to fetch'))
  const res = await fetchUntilQuiet('https://x', {}, 50)
  await expect(res.json()).rejects.toThrow(/stopped responding/)
  tricklingFetch([10], false, new TypeError('Failed to fetch'))
  await expect((await fetchUntilQuiet('https://x', {}, 50)).text()).rejects.toThrow(/stopped responding/)
})

test('a 204 answer comes through even though Chrome gives it a body stream (#470)', async () => {
  const answer = { status: 204, statusText: 'No Content', ok: true, headers: new Headers(), body: new ReadableStream() }
  vi.stubGlobal('fetch', async () => answer)
  expect((await fetchUntilQuiet('https://x', {}, 50)).status).toBe(204)
})

test('the status and headers come through', async () => {
  vi.stubGlobal('fetch', async () => new Response('{}', { status: 429, headers: { 'content-type': 'application/x-ndjson' } }))
  const res = await fetchUntilQuiet('https://x', {}, 50)
  expect(res.status).toBe(429)
  expect(res.headers.get('content-type')).toBe('application/x-ndjson')
})

test('a cancel from the caller stops the call, mid-body too', async () => {
  tricklingFetch([10, 10, 10, 10, 10, 10, 10, 10], true)
  const cancel = new AbortController()
  const res = await fetchUntilQuiet('https://x', { signal: cancel.signal }, 1000)
  setTimeout(() => cancel.abort(), 25)
  await expect(res.text()).rejects.toThrow()
  expect(cancel.signal.aborted).toBe(true)
})
