import { afterEach, describe, expect, it, vi } from 'vitest'
import { appliedAt, dayRange, fetchApplications, fetchList, fromDay, newest, postingHost, queryFromParams, sortApplications, toDay, typedLink, type ApplicationSummary } from './applications'

afterEach(() => vi.unstubAllGlobals())

describe('fetchApplications', () => {
  it('asks for summaries, sends only the parameters that are set, and reads hasMore', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ applications: [], hasMore: true }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    const page = await fetchApplications('https://x.supabase.co', 'at', { q: 'acme eng', from: '2026-10-01T04:00:00.000Z', to: '', limit: 5 })
    expect(page).toEqual({ applications: [], hasMore: true })
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://x.supabase.co/functions/v1/applications?summary=1&q=acme+eng&from=2026-10-01T04%3A00%3A00.000Z&limit=5')
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer at')
  })

  it('treats a missing hasMore as false', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ applications: [] }), { status: 200 })))
    expect(await fetchApplications('https://x.supabase.co', 'at')).toEqual({ applications: [], hasMore: false })
  })

  it('is null when the call fails, so the dashboard still renders', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"error":"Pro only"}', { status: 403 })))
    expect(await fetchApplications('https://x.supabase.co', 'at')).toBeNull()
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('fetch failed') }))
    expect(await fetchApplications('https://x.supabase.co', 'at')).toBeNull()
  })
})

describe('fetchList', () => {
  const server = (total: number, fails = -1) => {
    const all = Array.from({ length: total }, (_, i) => ({ id: String(i), createdAt: new Date(Date.UTC(2026, 11, 31) - i).toISOString() }))
    let calls = 0
    const fetchMock = vi.fn(async (address: string) => {
      if (calls++ === fails) return new Response('{}', { status: 500 })
      const params = new URL(address).searchParams
      const from = params.has('before') ? all.findIndex((a) => a.createdAt === params.get('before')) + 1 : 0
      return new Response(JSON.stringify({ applications: all.slice(from, from + 200), hasMore: total > from + 200 }), { status: 200 })
    })
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
  }
  const list = () => fetchList('https://x.supabase.co', 'at', { q: 'harbor', limit: 200 })

  it('loads page after page, so 500 imported jobs all show, each once', async () => {
    const fetchMock = server(700)
    const page = await list()
    expect(page?.hasMore).toBe(false)
    expect(new Set(page?.applications.map((a) => a.id)).size).toBe(700)
    expect(fetchMock.mock.calls.map(([address]) => new URL(address).searchParams.get('q'))).toEqual(Array(4).fill('harbor'))
  })
  it('stops at 1,000 and says there are more', async () => {
    server(1_500)
    const page = await list()
    expect(page).toMatchObject({ hasMore: true })
    expect(page?.applications).toHaveLength(1_000)
  })
  it('asks once for a short list', async () => {
    const fetchMock = server(200)
    expect((await list())?.applications).toHaveLength(200)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
  it('a page that fails fails the load, rather than showing a list with a hole in it', async () => {
    server(700, 2)
    expect(await list()).toBeNull()
  })
})

describe('queryFromParams', () => {
  it('keeps q, from and to, and always asks for the newest 200', () => {
    const p = new URLSearchParams('q=a&from=b&to=c&before=d&stage=offer,closed&interview=1&limit=50&id=x&detail=y')
    expect(queryFromParams(p)).toEqual({ q: 'a', from: 'b', to: 'c', limit: 200 })
  })
})

describe('postingHost', () => {
  it('names the site of a web address, and nothing else', () => {
    expect(postingHost('https://www.jobs.example/123?ref=x')).toBe('jobs.example')
    expect(postingHost('http://careers.acme.test/a')).toBe('careers.acme.test')
    expect(postingHost('javascript:alert(1)')).toBeNull()
    expect(postingHost('')).toBeNull()
    expect(postingHost('not a url')).toBeNull()
  })
})

describe('newest', () => {
  it('picks the latest by createdAt, whatever the order', () => {
    const items = [{ id: 'a', createdAt: '2026-10-01T00:00:00Z' }, { id: 'b', createdAt: '2026-10-03T00:00:00Z' }, { id: 'c', createdAt: '2026-10-02T00:00:00Z' }]
    expect(newest(items)?.id).toBe('b')
    expect(newest([])).toBeUndefined()
  })
})

describe('toDay and fromDay', () => {
  it('turn a picked date into the local YYYY-MM-DD dayRange takes, and back', () => {
    const picked = new Date(2026, 9, 3, 15, 30)
    expect(toDay(picked)).toBe('2026-10-03')
    expect(toDay(undefined)).toBe('')
    expect(fromDay('2026-10-03')).toEqual(new Date(2026, 9, 3))
    expect(fromDay('')).toBeUndefined()
    expect(dayRange(toDay(picked), toDay(picked))).toEqual({ from: new Date(2026, 9, 3).toISOString(), to: new Date(2026, 9, 4).toISOString() })
  })
})

describe('dayRange', () => {
  it('turns local dates into instants, to inclusive of its whole day', () => {
    expect(dayRange('2026-10-03', '2026-10-05')).toEqual({
      from: new Date(2026, 9, 3).toISOString(),
      to: new Date(2026, 9, 6).toISOString(),
    })
  })
  it('allows either side alone', () => {
    expect(dayRange('', '2026-10-05')).toEqual({ to: new Date(2026, 9, 6).toISOString() })
    expect(dayRange('2026-10-03', '')).toEqual({ from: new Date(2026, 9, 3).toISOString() })
    expect(dayRange('', '')).toEqual({})
  })
  it('ignores five-digit years, and keeps two-digit years as typed', () => {
    expect(dayRange('', '275760-09-12')).toEqual({})
    expect(dayRange('10000-01-01', '')).toEqual({})
    expect(dayRange('', '9999-12-31')).toEqual({})
    expect(dayRange('0001-01-01', '')?.from?.startsWith('0000')).not.toBe(true)
    const y99 = new Date(0)
    y99.setFullYear(99, 0, 1)
    y99.setHours(0, 0, 0, 0)
    expect(dayRange('0099-01-01', '')).toEqual({ from: y99.toISOString() })
  })
  it('is null when from is after to', () => {
    expect(dayRange('2026-10-06', '2026-10-05')).toBeNull()
  })
})

describe('sortApplications', () => {
  const app = (id: string, company: string, createdAt: string, stageChangedAt: string | null = null): ApplicationSummary => ({
    id, title: 'Role', company, url: '', createdAt, stage: 'applied', stageChangedAt, coverLetters: [], tailoredResumes: [],
  })
  const list = [
    app('a', 'beta', '2026-10-01T00:00:00Z', '2026-10-20T00:00:00Z'),
    app('b', 'Acme', '2026-10-10T00:00:00Z'),
    app('c', '', '2026-10-05T00:00:00Z', '2026-10-06T00:00:00Z'),
    app('d', 'acme', '2026-10-15T00:00:00Z'),
  ]
  const ids = (sort: Parameters<typeof sortApplications>[1]) => sortApplications(list, sort).map((a) => a.id)

  it('Recently moved: latest stage change first, never-moved cards by when they were applied', () => {
    expect(ids('moved')).toEqual(['a', 'd', 'b', 'c'])
  })

  it('Newest applied and Oldest applied go by the applied date', () => {
    expect(ids('newest')).toEqual(['d', 'b', 'c', 'a'])
    expect(ids('oldest')).toEqual(['a', 'c', 'b', 'd'])
  })

  it('Company A to Z ignores case, puts no company last, and breaks ties newest first', () => {
    expect(ids('company')).toEqual(['d', 'b', 'a', 'c'])
  })

  it('leaves the list it was given alone', () => {
    sortApplications(list, 'newest')
    expect(list.map((a) => a.id)).toEqual(['a', 'b', 'c', 'd'])
  })
})

describe('typedLink', () => {
  it.each([
    ['', ''],
    ['  https://jobs.lever.co/x/1 ', 'https://jobs.lever.co/x/1'],
    ['www.linkedin.com/jobs/view/1', 'https://www.linkedin.com/jobs/view/1'],
    ['careers.example.com:8080/1', 'https://careers.example.com:8080/1'],
  ])('reads %j as %j', (typed, link) => expect(typedLink(typed)).toBe(link))

  it.each(['javascript:alert(1)', 'mailto:pat@example.com', 'pat@example.com', 'Harbor & Pine', 'harborpine'])('refuses %j', (typed) => {
    expect(typedLink(typed)).toBeNull()
  })
})

describe('appliedAt', () => {
  const now = new Date(2026, 11, 30, 15, 4, 5, 678)

  it("leaves today to the server, whose clock can't be ahead of itself", () => {
    expect(appliedAt('2026-12-30', now)).toBeUndefined()
  })

  it('puts the time of day on an earlier date, so two jobs from one day differ', () => {
    expect(new Date(appliedAt('2026-10-05', now)!)).toEqual(new Date(2026, 9, 5, 15, 4, 5, 678))
  })
})
