import { afterEach, describe, expect, test, vi } from 'vitest'
import { completeSignIn } from './auth'
import { checkUploadedDesign, sha256Hex } from './design'
import { accountResumeId, syncResume } from './resume-sync'
import { saveUpload } from './resume-file'
import { removeResume, selectResume } from './resumes'
import { clearSession, getResumes, saveSession, updateResume } from './storage'
import type { ResumeData } from '../types'

const session = { access_token: 'at', refresh_token: 'rt', expires_at: 2_000_000_000, user: { id: 'u1', email: 'a@b.co' } }
const hash = (text: string) => sha256Hex(new TextEncoder().encode(text))

function setup(local: Record<string, unknown> | null, remote: Record<string, unknown> | null, { later = remote, postStatus = 200 } = {}) {
  const data: Record<string, unknown> = { session, ...(local ? { resume: local, designFiles: ['f'], 'designFile:f': { data: 'cGRm' } } : {}) }
  const pick = (k: string | string[]) => Object.fromEntries([k].flat().filter((x) => x in data).map((x) => [x, data[x]]))
  vi.stubGlobal('chrome', { storage: { local: {
    get: async (k: string | string[]) => pick(k),
    set: async (o: Record<string, unknown>) => { Object.assign(data, o) },
    remove: async (k: string | string[]) => { for (const x of [k].flat()) delete data[x] },
  } } })
  const uploads: Array<Record<string, unknown>> = []
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method === 'POST') {
      uploads.push(JSON.parse(init.body as string))
      return new Response(postStatus === 409 ? '{"error":"Resume changed"}' : '{}', { status: postStatus })
    }
    const answer = uploads.length ? later : remote
    return new Response(JSON.stringify({ resumes: answer ? [{ id: 's1', selected: true, last_used_at: answer.updated_at, ...answer }] : [] }), { status: 200 })
  }))
  return { data, uploads }
}

afterEach(() => vi.unstubAllGlobals())

describe('syncResume carries the reader version (#401)', () => {
  test('the same text keeps the higher readerVersion and uploads nothing', async () => {
    const { data, uploads } = setup(
      { text: 'same', filename: 'cv.pdf', updatedAt: '2026-10-05T00:00:00Z', readerVersion: 1 },
      { text: 'same', filename: 'cv.pdf', updated_at: '2026-10-01T00:00:00Z', reader_version: 2 },
    )
    await syncResume(session)
    expect(uploads).toEqual([])
    expect(data.resume).toMatchObject({ readerVersion: 2 })
  })

  test("the same text takes the account's upload date when this copy has none", async () => {
    const { data } = setup(
      { text: 'same', filename: 'cv.pdf', updatedAt: '2026-10-05T00:00:00Z' },
      { text: 'same', filename: 'cv.pdf', updated_at: '2026-10-01T00:00:00Z', uploaded_at: '2026-09-30T00:00:00Z' },
    )
    await syncResume(session)
    expect(data.resume).toMatchObject({ uploadedAt: '2026-09-30T00:00:00Z' })
  })

  test('a design check that finishes during the fetch is kept', async () => {
    const { data } = setup(
      { text: 'same', filename: 'cv.docx', updatedAt: '2026-10-05T00:00:00Z', design: { hash: 'f', size: 3, status: 'checking' } },
      { text: 'same', filename: 'cv.docx', updated_at: '2026-10-01T00:00:00Z' },
    )
    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>
    const inner = fetchMock.getMockImplementation()!
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      data.resume = { ...(data.resume as object), design: { hash: 'f', size: 3, status: 'done' } }
      return inner(url, init)
    })
    await syncResume(session)
    expect(data.resume).toMatchObject({ design: { status: 'done' } })
  })

  test('a pulled-down resume carries reader_version and uploaded_at, and no stored file', async () => {
    const { data } = setup(null, { text: 'newer', filename: 'new.pdf', updated_at: '2026-10-01T00:00:00Z', reader_version: 2, uploaded_at: '2026-09-30T00:00:00Z' })
    await syncResume(session)
    expect(data.resume).toEqual({ id: 's1', text: 'newer', filename: 'new.pdf', updatedAt: '2026-10-01T00:00:00Z', lastUsedAt: '2026-10-01T00:00:00Z', readerVersion: 2, uploadedAt: '2026-09-30T00:00:00Z', accountId: 'u1' })
  })

  test('a resume the account lacks goes up with its readerVersion and uploadedAt', async () => {
    const { uploads } = setup(
      { text: 'newer local', filename: 'new.pdf', updatedAt: '2026-10-05T00:00:00Z', readerVersion: 2, uploadedAt: '2026-10-04T00:00:00Z' },
      { text: 'old account copy', filename: 'old.pdf', updated_at: '2026-10-01T00:00:00Z' },
    )
    await syncResume(session)
    expect(uploads).toEqual([{ id: expect.any(String), text: 'newer local', filename: 'new.pdf', readerVersion: 2, uploadedAt: '2026-10-04T00:00:00Z', select: true }])
  })
})

describe('syncResume finishes a re-read the account never got (#401)', () => {
  const reread = async () => ({
    text: 'read again', filename: 'cv.pdf', updatedAt: '2026-10-01T00:00:00Z', readerVersion: 2, accountId: 'u1',
    file: { id: 'f', size: 3, type: 'pdf' }, rereadFrom: await hash('old reader'),
  })
  const account = { text: 'old reader', filename: 'cv.pdf', updated_at: '2026-10-01T00:00:05Z' }

  test('it goes up as a re-read, and the stored file stays', async () => {
    const { data, uploads } = setup(await reread(), account)
    await syncResume(session)
    expect(uploads).toEqual([{ id: 's1', text: 'read again', filename: 'cv.pdf', readerVersion: 2, reread: true, baseTextHash: await hash('old reader') }])
    expect(data.resume).toMatchObject({ text: 'read again', file: { id: 'f' } })
    expect(data.resume).not.toHaveProperty('rereadFrom')
    expect(data['designFile:f']).toBeDefined()
  })

  test('one the account already has only records the version', async () => {
    const { data, uploads } = setup(await reread(), { ...account, text: 'read again' })
    await syncResume(session)
    expect(uploads).toMatchObject([{ text: 'read again', reread: true }])
    expect(data.resume).not.toHaveProperty('rereadFrom')
  })

  test("refused because the account changed meanwhile, the account's copy wins", async () => {
    const { data } = setup(await reread(), account, { later: { text: 'from another computer', filename: 'b.pdf', updated_at: '2026-10-02T00:00:00Z' }, postStatus: 409 })
    await syncResume(session)
    expect(data.resume).toMatchObject({ text: 'from another computer' })
  })

  test('never goes up plain over another resume, even with a later date', async () => {
    const { data, uploads } = setup({ ...(await reread()), updatedAt: '2026-12-01T00:00:00Z' }, { text: 'from another computer', filename: 'b.pdf', updated_at: '2026-10-02T00:00:00Z' })
    await syncResume(session)
    expect(uploads).toEqual([])
    expect(data.resume).toMatchObject({ text: 'from another computer' })
  })

  test('the account having another resume wins as before', async () => {
    const { data, uploads } = setup(await reread(), { text: 'from another computer', filename: 'b.pdf', updated_at: '2026-10-02T00:00:00Z' })
    await syncResume(session)
    expect(uploads).toEqual([])
    expect(data.resume).toMatchObject({ text: 'from another computer' })
  })
})

describe('syncResume and the links edited in Settings (#473)', () => {
  test("a signed-out copy that loses to the account's copy takes its edited links with it", async () => {
    const { data } = setup(
      { text: 'theirs', filename: 'cv.pdf', updatedAt: '2026-10-05T00:00:00Z', signedOutUpload: true },
      { text: 'mine', filename: 'cv.pdf', updated_at: '2026-10-01T00:00:00Z' },
    )
    data.profileLinks = { linkedin: 'linkedin.com/in/someone-else' }
    await syncResume(session)
    expect(data.resume).toMatchObject({ text: 'mine' })
    expect(data.profileLinks).toBeUndefined()
  })

  test('links typed with no resume here are dropped on sign-in, since another account may have typed them', async () => {
    const { data } = setup(null, null)
    data.profileLinks = { linkedin: 'linkedin.com/in/last-account' }
    await completeSignIn(session)
    expect(data.session).toEqual(session)
    expect(data.profileLinks).toBeUndefined()
  })

  test("another account's copy takes its edited links with it", async () => {
    const { data } = setup(
      { text: 'theirs', filename: 'cv.pdf', updatedAt: '2026-10-05T00:00:00Z', accountId: 'other' },
      { text: 'mine', filename: 'cv.pdf', updated_at: '2026-10-01T00:00:00Z' },
    )
    data.profileLinks = { linkedin: 'linkedin.com/in/other' }
    await syncResume(session)
    expect(data.resume).toMatchObject({ text: 'mine' })
    expect(data.profileLinks).toBeUndefined()
  })

  test("the account's own copy keeps its edited links", async () => {
    const { data } = setup(
      { text: 'same', filename: 'cv.pdf', updatedAt: '2026-10-05T00:00:00Z', accountId: 'u1' },
      { text: 'same', filename: 'cv.pdf', updated_at: '2026-10-01T00:00:00Z' },
    )
    data.profileLinks = { linkedin: 'linkedin.com/in/pat' }
    await syncResume(session)
    expect(data.profileLinks).toEqual({ linkedin: 'linkedin.com/in/pat' })
  })
})

// The account as the resume function keeps it, for flows that cross several requests (#650).
function fakeAccount(saved: Array<Record<string, unknown>>, local: Record<string, unknown> = {}) {
  const data: Record<string, unknown> = Object.assign(local, { session })
  vi.stubGlobal('chrome', { storage: { local: {
    get: async (k: string | string[]) => Object.fromEntries([k].flat().filter((x) => x in data).map((x) => [x, data[x]])),
    set: async (o: Record<string, unknown>) => { Object.assign(data, o) },
    remove: async (k: string | string[]) => { for (const x of [k].flat()) delete data[x] },
  } } })
  const rows = saved.map((r, i) => ({ updated_at: '2026-11-01T00:00:00Z', last_used_at: '2026-11-01T00:00:00Z', selected: i === 0, filename: `${r.id}.pdf`, ...r }) as Record<string, unknown>)
  const calls: string[] = []
  const select = (id: unknown) => rows.forEach((r) => {
    r.selected = r.id === id
    if (r.selected) r.last_used_at = new Date(Date.now() + 60_000).toISOString()
  })
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    const body = init?.body ? JSON.parse(init.body as string) : {}
    if (!init?.method) return reply({ resumes: structuredClone(rows) })
    calls.push(`${init.method} ${body.id ?? url.split('id=')[1]}`)
    if (init.method === 'DELETE') {
      rows.splice(rows.findIndex((r) => r.id === url.split('id=')[1]), 1)
      return reply({ success: true })
    }
    let row = rows.find((r) => r.id === body.id)
    if (init.method === 'POST') {
      row ??= rows.find((r) => r.text === body.text)
      if (!row && rows.length >= 5) return reply({ error: 'full', code: 'RESUME_LIMIT' }, 409)
      if (!row) rows.push(row = { id: body.id, selected: false, updated_at: '2026-12-01T00:00:00Z', last_used_at: '2026-12-01T00:00:00Z' })
      Object.assign(row, { text: body.text, filename: body.filename })
    }
    if (row && 'name' in body) row.name = body.name || null
    if (row && body.select) select(row.id)
    return row ? reply({ success: true, id: row.id }) : reply({ error: 'Not found' }, 404)
  }))
  return { rows, calls, data }
}
const here = (id: string, extra: Partial<ResumeData> = {}): ResumeData => ({ id, text: `text ${id}`, filename: `${id}.pdf`, updatedAt: '2026-11-01T00:00:00Z', lastUsedAt: '2026-11-01T00:00:00Z', accountId: 'u1', ...extra })
const there = (id: string, extra: Record<string, unknown> = {}) => ({ id, text: `text ${id}`, ...extra })
function webLocks() {
  const last = new Map<string, Promise<unknown>>()
  return { request: (name: string, run: () => Promise<unknown>) => {
    const next = (last.get(name) ?? Promise.resolve()).then(run, run)
    last.set(name, next.catch(() => {}))
    return next
  } }
}
const ids = async () => (await getResumes()).map((r) => r.id)

describe('syncResume with several resumes (#650)', () => {
  test('a second computer gets every resume, its name and the pick', async () => {
    fakeAccount([there('b', { name: 'Events' }), there('a')])
    await syncResume(session)
    expect(await getResumes()).toMatchObject([{ id: 'b', name: 'Events', text: 'text b', accountId: 'u1' }, { id: 'a' }])
  })

  test('signing in keeps both sides, and a resume on both counts once', async () => {
    const { rows } = fakeAccount([there('a'), there('b')], { resume: here('x', { accountId: undefined, unsent: true }), otherResumes: [here('y', { accountId: undefined, unsent: true, text: 'text b' })] })
    await syncResume(session)
    expect((await ids()).sort()).toEqual(['a', 'b', 'x'])
    expect(rows.map((r) => r.id)).toEqual(['a', 'b', 'x'])
  })

  test('what does not fit stays here, and the account keeps its own and its pick', async () => {
    const { rows } = fakeAccount(['a', 'b', 'c', 'd'].map((id) => there(id)), {
      resume: here('x', { accountId: undefined, unsent: true, unsentPick: true, lastUsedAt: '2026-12-05T00:00:00Z' }),
      otherResumes: [here('y', { accountId: undefined, unsent: true })],
    })
    await syncResume(session)
    expect(rows).toHaveLength(5)
    expect((await getResumes()).filter((r) => r.unsent).map((r) => r.id)).toEqual(['y'])
    expect(await ids()).toHaveLength(6)
  })

  test('with no room at all, the selected one is one the account has', async () => {
    const { calls } = fakeAccount(['a', 'b', 'c', 'd', 'e'].map((id) => there(id)), { resume: here('x', { unsent: true, unsentPick: true, lastUsedAt: '2026-12-05T00:00:00Z' }) })
    await syncResume(session)
    expect(calls).toEqual([])
    expect((await ids())[0]).toBe('a')
    expect(await ids()).toHaveLength(6)
  })

  test('the latest pick wins, on whichever side it was made', async () => {
    const { rows } = fakeAccount([there('a', { last_used_at: '2026-11-05T00:00:00Z' }), there('b')], { resume: here('b', { unsentPick: true, lastUsedAt: '2026-11-06T00:00:00Z' }), otherResumes: [here('a')] })
    await syncResume(session)
    expect(rows.find((r) => r.selected)!.id).toBe('b')
    expect((await getResumes())[0]).not.toMatchObject({ unsentPick: true })

    fakeAccount([there('a', { last_used_at: '2026-11-07T00:00:00Z' }), there('b')], { resume: here('b', { unsentPick: true, lastUsedAt: '2026-11-06T00:00:00Z' }), otherResumes: [here('a')] })
    await syncResume(session)
    expect(await ids()).toEqual(['a', 'b'])
  })

  test("a second pick right after the first is kept, whatever the server's clock says", async () => {
    const { rows } = fakeAccount([there('c'), there('a'), there('b')], { resume: here('c'), otherResumes: [here('a'), here('b')], session })
    for (const id of ['a', 'b']) {
      await selectResume((await getResumes()).find((r) => r.id === id)!)
      await syncResume(session)
    }
    expect(rows.find((r) => r.selected)!.id).toBe('b')
    expect((await ids())[0]).toBe('b')
  })

  test('one resume the server refuses does not hold up the others', async () => {
    const { rows } = fakeAccount([], { resume: here('big', { unsent: true }), otherResumes: [here('n', { unsent: true })] })
    const answer = globalThis.fetch
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => String(init?.body).includes('text big') ? new Response('{"error":"Resume text too large (max 100 KB)"}', { status: 413 }) : answer(url, init)))
    await expect(syncResume(session)).rejects.toThrow('too large')
    expect(rows.map((r) => r.id)).toEqual(['n'])
  })

  test('a Word check that saves its resume during a sync does not lose it', async () => {
    const held = new Map<string, Promise<unknown>>()
    vi.stubGlobal('navigator', { locks: { request: (name: string, run: () => Promise<unknown>) => {
      const next = (held.get(name) ?? Promise.resolve()).catch(() => {}).then(run)
      held.set(name, next)
      return next
    } } })
    const word = here('w', { unsent: true, unsentPick: true, design: { hash: 'h', size: 1, status: 'checking', checkedAt: new Date().toISOString() } })
    const { rows } = fakeAccount([there('a')], { resume: word, otherResumes: [here('a')], session, settings: { provider: 'claude', apiKey: '', mode: 'hosted' }, 'designFile:h': { data: 'eA==' } })
    const answer = globalThis.fetch
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      const res = await answer(url, init)
      if (!init?.method) await new Promise((r) => setTimeout(r, 50))
      return res
    }))
    await Promise.all([syncResume(session), checkUploadedDesign('h')])
    expect(rows.map((r) => r.id)).toContain('w')
    expect(await ids()).toContain('w')
  })

  test('a run is not stopped by another resume the server refuses', async () => {
    fakeAccount([], { resume: here('n', { unsent: true }), otherResumes: [here('big', { unsent: true })] })
    const answer = globalThis.fetch
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => String(init?.body).includes('text big') ? new Response('{"error":"too large"}', { status: 413 }) : answer(url, init)))
    const [n, big] = await getResumes()
    expect(await accountResumeId(session, n)).toBe('n')
    await expect(accountResumeId(session, big)).rejects.toThrow('too long')
  })

  test('a resume uploaded after signing out during a sync stays', async () => {
    const { data } = fakeAccount([there('a')], { resume: here('a'), session })
    const answer = globalThis.fetch
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      const res = await answer(url, init)
      await clearSession()
      await saveUpload(new File(['x'], 'x.txt'), 'mine')
      return res
    }))
    await expect(syncResume(session)).rejects.toThrow('Signed out')
    expect(data.resume).toMatchObject({ text: 'mine' })
  })

  test('a sync that was waiting when the person signed out does nothing', async () => {
    const { data } = fakeAccount([there('a')], { resume: here('a'), session })
    const answer = globalThis.fetch
    let signedOut = false
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      const res = await answer(url, init)
      if (!signedOut) {
        signedOut = true
        await clearSession()
        await saveUpload(new File(['x'], 'x.txt'), 'mine')
      }
      return res
    }))
    vi.stubGlobal('navigator', { locks: webLocks() })
    const done = await Promise.allSettled([syncResume(session), syncResume(session)])
    expect(done.map((d) => d.status)).toEqual(['rejected', 'rejected'])
    expect(data.resume).toMatchObject({ text: 'mine' })
  })

  test("a sync for one person leaves alone what the next person signed in with", async () => {
    const next = { ...session, user: { id: 'u2', email: 'c@d.co' } }
    const theirs = here('b', { accountId: 'u2', unsent: true })
    const { calls, data } = fakeAccount([there('a')], { resume: theirs })
    data.session = next
    await expect(syncResume(session)).rejects.toThrow('Signed out')
    expect(await getResumes()).toEqual([theirs])
    expect(calls).toEqual([])
  })

  test("a template someone else picked while signed out doesn't stay on the account's resume", async () => {
    fakeAccount([there('a')], { resume: here('a', { text: 'theirs', signedOutUpload: true, look: { template: 'modern' } }), session })
    await syncResume(session)
    const [r] = await getResumes()
    expect(r).toMatchObject({ text: 'text a' })
    expect(r!.look).toBeUndefined()
  })

  test("an account resume that can't be read isn't sent back empty", async () => {
    const { calls } = fakeAccount([there('a', { text: '' }), there('b')], { session })
    await syncResume(session)
    await syncResume(session)
    expect(calls).toEqual([])
  })

  test("a resume the account can't read is kept here and sent again", async () => {
    const { rows } = fakeAccount([there('a', { text: '' }), there('b')], { resume: here('a'), otherResumes: [here('b')] })
    await syncResume(session)
    expect(rows.map((r) => r.text)).toEqual(['text a', 'text b'])
  })

  test('replacing a resume from before this version, before its first sync, replaces the one in the account', async () => {
    const { rows } = fakeAccount([there('a')], { resume: { text: 'text a', filename: 'a.pdf', updatedAt: '2026-11-01T00:00:00Z', accountId: 'u1' }, session })
    await saveUpload(new File(['x'], 'new.txt'), 'version 2', { replace: (await getResumes())[0] })
    await syncResume(session)
    expect(rows).toMatchObject([{ id: 'a', text: 'version 2', filename: 'new.txt' }])
    expect(await getResumes()).toMatchObject([{ id: 'a', text: 'version 2' }])
  })

  test('links typed while signed out stay when that person adds another resume', async () => {
    const { data } = fakeAccount([], { resume: here('a'), session })
    await clearSession()
    await saveUpload(new File(['x'], 'x.txt'), 'first')
    data.profileLinks = { linkedin: 'linkedin.com/in/dana' }
    await saveUpload(new File(['y'], 'y.txt'), 'second')
    expect(data.profileLinks).toBeDefined()
  })

  test('one removed or replaced on another computer is removed or replaced here', async () => {
    fakeAccount([there('a', { text: 'newer a' })], { resume: here('b'), otherResumes: [here('a')] })
    await syncResume(session)
    expect(await getResumes()).toMatchObject([{ id: 'a', text: 'newer a' }])
  })

  test('one replaced on another computer keeps the template and layout picked here', async () => {
    fakeAccount([there('a', { text: 'newer a' })], { resume: here('a', { layout: 'cover-me', look: { template: 'compact' } }) })
    await syncResume(session)
    expect(await getResumes()).toMatchObject([{ text: 'newer a', layout: 'cover-me', look: { template: 'compact' } }])
  })

  test('a replacement and a name made here go up to that resume only', async () => {
    const { rows, calls } = fakeAccount([there('a'), there('b'), there('c')], { resume: here('a'), otherResumes: [here('b', { text: 'version 2', unsent: true }), here('c', { name: 'Events', unsentName: true })] })
    await syncResume(session)
    expect(calls).toEqual(['POST b', 'PATCH c'])
    expect(rows).toMatchObject([{ text: 'text a', selected: true }, { text: 'version 2' }, { text: 'text c', name: 'Events' }])
    await syncResume(session)
    expect(calls).toHaveLength(2)
  })

  test("a resume added while signed out never reaches the account, and goes once it has one", async () => {
    const { calls, data } = fakeAccount([], { resume: here('s', { signedOutUpload: true }), profileLinks: { linkedin: 'linkedin.com/in/other' } })
    await syncResume(session)
    expect(calls).toEqual([])
    expect(await ids()).toEqual(['s'])

    fakeAccount([there('a')], data)
    await syncResume(session)
    expect(await ids()).toEqual(['a'])
    expect(data.profileLinks).toBeUndefined()
  })

  describe('on a shared computer, after A signed out', () => {
    const word = (name: string, ...bytes: number[]) => new File([new Uint8Array(bytes)], name)
    async function signedOut(local: Record<string, unknown>) {
      const account = fakeAccount(local.resume ? [there('a')] : [], { ...local, session })
      await clearSession()
      return account
    }
    const seenByA = async ({ rows, calls }: ReturnType<typeof fakeAccount>) => {
      await saveSession(session)
      await syncResume(session)
      expect(calls).toEqual([])
      expect(JSON.stringify(rows)).not.toContain('stranger')
    }

    test("someone replacing A's resume leaves the one in A's account", async () => {
      const account = await signedOut({ resume: here('a') })
      await saveUpload(new File(['x'], 'x.txt'), 'stranger', { replace: (await getResumes())[0] })
      await seenByA(account)
      expect((await getResumes()).map((r) => r.text)).toEqual(['text a'])
    })

    test('uploading the same Word file twice still keeps it out of the account', async () => {
      const account = await signedOut({ resume: here('a') })
      await saveUpload(word('x.docx', 1), 'stranger')
      await saveUpload(word('x.docx', 1), 'stranger')
      await updateResume((r) => !!r.design, (r) => ({ ...r, design: { ...r.design!, status: 'error' } }))
      await seenByA(account)
    })

    test("removing A's resume first does not let the next one in", async () => {
      const account = await signedOut({ resume: here('a') })
      await removeResume((await getResumes())[0]!)
      await saveUpload(word('x.pdf', 1), 'stranger')
      await seenByA(account)
    })

    test('nor does A having had no resume here', async () => {
      const account = await signedOut({})
      await saveUpload(word('x.pdf', 1), 'stranger')
      await seenByA(account)
    })
  })

  test('a re-read waiting to be sent goes up once when a second resume is added first', async () => {
    const { rows, data } = fakeAccount([there('a', { text: 'as read before' })], { resume: { text: 'as read now', filename: 'a.pdf', updatedAt: '2026-11-02T00:00:00Z', accountId: 'u1', rereadFrom: await hash('as read before') }, session })
    await saveUpload(new File(['x'], 'b.txt'), 'second')
    await syncResume(session)
    expect(rows.map((r) => r.text)).toEqual(['as read now', 'second'])
    expect(data.otherResumes).toMatchObject([{ id: 'a', text: 'as read now' }])
  })

  test('a re-read the account keeps refusing is an error, not an endless retry', async () => {
    fakeAccount([there('a', { text: 'as read before' })], { resume: here('a', { text: 'as read now', rereadFrom: await hash('as read before') }) })
    const answer = globalThis.fetch
    const posts = vi.fn()
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method !== 'POST') return answer(url, init)
      posts()
      if (posts.mock.calls.length > 5) throw new Error('endless')
      return new Response('{"error":"Resume changed"}', { status: 409 })
    }))
    await expect(syncResume(session)).rejects.toThrow('Resume changed')
    expect(posts).toHaveBeenCalledTimes(2)
  })

  test('links typed with no resume anywhere stay through a sync', async () => {
    const { data } = fakeAccount([], { profileLinks: { linkedin: 'linkedin.com/in/dana' } })
    await syncResume(session)
    expect(data.profileLinks).toBeDefined()
  })

  test("another account's resumes are never uploaded", async () => {
    const { calls } = fakeAccount([], { resume: here('t', { accountId: 'other', unsent: true }), otherResumes: [here('u', { accountId: 'other' }), here('mine', { unsent: true })] })
    await syncResume(session)
    expect(calls).toEqual(['POST mine'])
    expect(await ids()).toEqual(['mine'])
  })

  test('a list that fails to load removes nothing', async () => {
    fakeAccount([], { resume: here('a'), otherResumes: [here('b')] })
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"error":"Failed to read resumes"}', { status: 500 })))
    await expect(syncResume(session)).rejects.toThrow()
    expect(await ids()).toEqual(['a', 'b'])
  })

  test('removing one here removes it from the account', async () => {
    const { rows, data } = fakeAccount([there('a'), there('b')], { resume: here('a'), otherResumes: [here('b')], session })
    await removeResume((await getResumes())[1]!)
    expect(rows.map((r) => r.id)).toEqual(['a'])
    expect(data.otherResumes).toEqual([])
  })

  test('a failed removal keeps the resume', async () => {
    fakeAccount([there('a')], { resume: here('a'), session })
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 500 })))
    await expect(removeResume((await getResumes())[0]!)).rejects.toThrow("Couldn't remove this resume")
    expect(await ids()).toEqual(['a'])
  })

  test('a run names a resume the account has, sending a new one first', async () => {
    const { calls } = fakeAccount([there('a')], { resume: here('n', { unsent: true, unsentPick: true, lastUsedAt: '2026-12-05T00:00:00Z', design: { hash: 'h', size: 1, status: 'checking', checkedAt: new Date().toISOString() } }), otherResumes: [here('a')] })
    expect(await accountResumeId(session, (await getResumes())[1])).toBe('a')
    expect(calls).toEqual([])
    expect(await accountResumeId(session, (await getResumes())[0])).toBe('n')
    expect(calls).toEqual(['POST n'])
  })
})
