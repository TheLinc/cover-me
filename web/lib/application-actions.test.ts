import { afterEach, describe, expect, it, vi } from 'vitest'
import { addJob, deleteApplication, deleteFile, downloadResume, GONE, importJobs, loadDetail, loadPosting, withoutDeleted } from './application-actions'

const docxMocks = vi.hoisted(() => ({ design: vi.fn(async () => true), coverMe: vi.fn(async () => {}) }))
vi.mock('./pdf/docx-design', () => ({ downloadDesignDocx: docxMocks.design }))
vi.mock('./pdf/resume-docx', () => ({ downloadTailoredResumeDocx: docxMocks.coverMe }))

afterEach(() => vi.unstubAllGlobals())

const detail = { id: 'a1', title: 'T', company: 'C', url: '', createdAt: '2026-10-01T00:00:00Z', stage: 'applied' as const, stageChangedAt: null, coverLetters: [], tailoredResumes: [] }
const summary = (id: string, letters: string[] = []) => ({ ...detail, id, coverLetters: letters.map((l) => ({ id: l, createdAt: '2026-10-01T00:00:00Z' })), tailoredResumes: [] })

describe('importJobs', () => {
  const jobs = [{ title: 'Office Manager', company: 'Harbor & Pine', url: '', stage: 'applied' as const }]
  const answer = (body: object, status = 200) => vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })))

  it('says what happened to each job', async () => {
    answer({ results: ['existing'] })
    expect(await importJobs(jobs)).toEqual(['existing'])
  })
  it('an answer that says nothing about the jobs is a failure, such as from a server without imports yet', async () => {
    answer({ letters: [], tailored: [], failed: [] })
    await expect(importJobs(jobs)).rejects.toThrow()
    answer({ error: 'Pro only' }, 403)
    await expect(importJobs(jobs)).rejects.toThrow('403')
  })
})

describe('addJob', () => {
  const job = { title: 'Office Manager', company: 'Harbor & Pine', url: '', stage: 'applied' as const }
  const answer = (status: number, body: object) => vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })))

  it('says when the job was added, and when the daily limit is reached', async () => {
    answer(200, { ok: true })
    expect(await addJob(job)).toBe('added')
    answer(429, { error: 'Too many jobs added today' })
    expect(await addJob(job)).toBe('limit')
  })

  it('names the job that is already there', async () => {
    answer(409, { error: 'Already in your list', existing: { title: 'Office lead', company: 'Harbor & Pine' } })
    expect(await addJob(job)).toEqual({ title: 'Office lead', company: 'Harbor & Pine' })
  })

  it('throws when nothing was saved', async () => {
    answer(502, { error: 'Could not reach applications' })
    await expect(addJob(job)).rejects.toThrow('502')
  })

  it('stays on the form when refused, so nothing typed is lost', async () => {
    const assign = vi.fn()
    vi.stubGlobal('window', { location: { assign, pathname: '/dashboard/applications' } })
    answer(403, { error: 'Pro only' })
    await expect(Promise.race([addJob(job), new Promise((r) => setTimeout(r, 100))])).rejects.toThrow('403')
    expect(assign).not.toHaveBeenCalled()
  })
})

describe('loadDetail', () => {
  it('fetches an application once and keeps it', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ application: detail }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    expect(await loadDetail(summary('a1'))).toEqual(detail)
    expect(await loadDetail(summary('a1'))).toEqual(detail)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect((fetchMock.mock.calls[0] as unknown[])[0]).toBe('/api/applications?detail=a1')
  })

  it("doesn't keep a failure: the next call tries again", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response('{"error":"x"}', { status: 502 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ application: { ...detail, id: 'a2' } }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    await expect(loadDetail(summary('a2'))).rejects.toThrow()
    expect((await loadDetail(summary('a2'))).id).toBe('a2')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('reports a deleted application as gone', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"error":"Not found"}', { status: 404 })))
    await expect(loadDetail(summary('a5'))).rejects.toThrow(GONE)
  })

  it('rejects an answer without an application, and keeps nothing', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ applications: [] }), { status: 200 })))
    await expect(loadDetail(summary('a4'))).rejects.toThrow()
    await Promise.resolve()
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ application: { ...detail, id: 'a4' } }), { status: 200 })))
    expect((await loadDetail(summary('a4'))).id).toBe('a4')
  })

  it('fetches again when the summary lists different letters or resumes', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ application: { ...detail, id: 'a3' } }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    await loadDetail(summary('a3', ['l1']))
    await loadDetail(summary('a3', ['l1']))
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await loadDetail(summary('a3', ['l2', 'l1']))
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})

describe('loadPosting (#546)', () => {
  it('fetches a posting once and keeps it', async () => {
    const fetchMock = vi.fn(async (_path: string) => new Response(JSON.stringify({ posting: 'Runs the studio.' }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    expect(await loadPosting('p1')).toBe('Runs the studio.')
    expect(await loadPosting('p1')).toBe('Runs the studio.')
    expect(fetchMock.mock.calls.map(([path]) => path)).toEqual(['/api/applications?posting=p1'])
  })

  it('tries again after a failure', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(new Response('{"error":"x"}', { status: 502 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ posting: 'Runs the studio.' }), { status: 200 })))
    await expect(loadPosting('p2')).rejects.toThrow('502')
    expect(await loadPosting('p2')).toBe('Runs the studio.')
  })

  it('reports a deleted application as gone', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"error":"Not found"}', { status: 404 })))
    await expect(loadPosting('p3')).rejects.toThrow(GONE)
  })
})

describe('deleteApplication', () => {
  it('treats 404 as deleted, and other failures as errors', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"error":"Not found"}', { status: 404 })))
    await expect(deleteApplication('a1')).resolves.toBeUndefined()
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"error":"x"}', { status: 502 })))
    await expect(deleteApplication('a1')).rejects.toThrow()
  })
})

describe('deleteFile (#546)', () => {
  it('asks for that file, says whether it was there, and loads the rest again next time', async () => {
    const fetchMock = vi.fn(async (_path: string, _init?: RequestInit) => new Response(JSON.stringify({ application: { ...detail, id: 'f1' } }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    await loadDetail(summary('f1', ['l1']))
    expect(await deleteFile('f1', 'letter', 'l1')).toBe(true)
    await loadDetail(summary('f1', ['l1']))
    expect(fetchMock.mock.calls.map(([path, init]) => [path, init?.method])).toEqual([['/api/applications?detail=f1', undefined], ['/api/applications?letter=l1', 'DELETE'], ['/api/applications?detail=f1', undefined]])

    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 404 })))
    expect(await deleteFile('f1', 'resume', 'r1')).toBe(false)
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 502 })))
    await expect(deleteFile('f1', 'resume', 'r1')).rejects.toThrow('502')
  })
})

describe('withoutDeleted (#546)', () => {
  it('drops a file once its delete is answered, from any answer read after, and leaves other jobs alone', async () => {
    const listed = summary('w1', ['w-l1', 'w-l2'])
    expect(withoutDeleted(listed)).toBe(listed)
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 502 })))
    await expect(deleteFile('w1', 'letter', 'w-l1')).rejects.toThrow()
    expect(withoutDeleted(listed)).toBe(listed)
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 200 })))
    await deleteFile('w1', 'letter', 'w-l1')
    expect(withoutDeleted(listed).coverLetters.map((l) => l.id)).toEqual(['w-l2'])
    const other = summary('w2', ['w-l3'])
    expect(withoutDeleted(other)).toBe(other)
  })
})

describe("downloadResume in the user's design (#131)", () => {
  const hash = 'd'.repeat(64)
  const resume = { name: 'Ada', email: '', phone: '', website: '', experience: [], education: [], sourceHash: hash }
  afterEach(() => { docxMocks.design.mockClear(); docxMocks.coverMe.mockClear() })

  it('fetches the Word file and places the tailored text in it', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ docx: btoa('file'), structured: resume }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    await downloadResume('Engineer', resume, 'design')
    expect((fetchMock.mock.calls[0] as unknown[])[0]).toBe(`/api/applications?file=${hash}`)
    expect(docxMocks.design).toHaveBeenCalledWith(new TextEncoder().encode('file'), resume, resume, 'Engineer')
    expect(docxMocks.coverMe).not.toHaveBeenCalled()
  })

  it('gives the Cover Me Word file when the account has no file for it', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"error":"Not found"}', { status: 404 })))
    await downloadResume('Engineer', resume, 'design')
    expect(docxMocks.coverMe).toHaveBeenCalledWith(resume, 'Engineer')
  })
})
