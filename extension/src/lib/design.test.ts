import JSZip from 'jszip'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { checkUploadedDesign, designForTailor, designWithParse, downloadResumeWord, finishDesign, parseForTailor, sha256Hex, toBase64, uploadDesignIfPro } from './design'
import { finishTailored } from './ai/resume-writer'
import { changeResumes, getResume } from './storage'
import { resumePages } from './pdf/layout'

const parseMock = vi.hoisted(() => vi.fn())
vi.mock('./ai/resume-parse', async (importOriginal) => ({ ...(await importOriginal<object>()), parseResumeStructure: parseMock }))
vi.mock('./crypto', () => ({ decryptApiKey: async () => 'sk-test' }))
const saveFileMock = vi.hoisted(() => vi.fn())
vi.mock('./pdf/file-name', async (importOriginal) => ({ ...(await importOriginal<object>()), saveFile: saveFileMock }))

let local: Record<string, unknown> = {}
function fakeLocal(data: Record<string, unknown> = {}) {
  local = data
  const pick = (k: string | string[]) => Object.fromEntries((Array.isArray(k) ? k : [k]).filter((x) => x in data).map((x) => [x, data[x]]))
  vi.stubGlobal('chrome', { storage: { local: {
    get: async (k: string | string[]) => pick(k),
    set: async (o: Record<string, unknown>) => { Object.assign(data, o) },
    remove: async (k: string | string[]) => { for (const x of Array.isArray(k) ? k : [k]) delete data[x] },
  } } })
}
afterEach(() => vi.unstubAllGlobals())

const bullets = ['Built the billing service in Go', 'Mentored two junior engineers']
const resume = (b = bullets) => ({
  name: 'Ada Example', email: '', phone: '', website: '', education: [],
  experience: [{ title: 'Engineer', company: 'Northwind', location: '', dates: '2022', bullets: b }],
})
// A parse made since the link fix (#238), and one from before it.
const current = () => ({ ...resume(), otherSections: [], sectionOrder: ['experience' as const], linksKept: true as const })
const beforeLinks = () => ({ ...resume(), otherSections: [], sectionOrder: ['experience' as const], links: ['github.com/ada/billing'] })
const hash = 'c'.repeat(64)
const check = { matched: 2, total: 2, unmatched: [], textBoxBullets: 0, summary: false, skills: 'none' as const }

async function store({ layout, withFile = true, extra = {}, status = 'done', fileParse = current(), top = [], lines = bullets }: { layout?: 'yours' | 'cover-me'; withFile?: boolean; extra?: Record<string, unknown>; status?: string; fileParse?: object; top?: string[]; lines?: string[] } = {}) {
  const zip = new JSZip()
  const body = [...top, ...lines].map((b) => `<w:p><w:r><w:t>${b}</w:t></w:r></w:p>`).join('')
  zip.file('word/document.xml', `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`)
  const data = toBase64(await zip.generateAsync({ type: 'uint8array' }))
  const { resume: resumeExtra, ...rest } = extra
  fakeLocal({
    resume: { text: 'Ada', filename: 'ada.docx', updatedAt: '2026-11-01T00:00:00Z', design: { hash, size: 100, status, check }, ...(layout ? { layout } : {}), ...(resumeExtra as object) },
    ...rest,
    ...(withFile ? { [`designFile:${hash}`]: { data, parsed: fileParse }, designFiles: [hash] } : {}),
  })
}

describe('the layout of a tailor', () => {
  test('"Your design" sends the file hash, turns the summary off for a file without one, and marks the result', async () => {
    await store()
    const d = await designForTailor(await getResume())
    expect(d.design).toEqual({ layout: 'yours', fellBack: false, sourceHash: hash, keepHeadline: true })
    expect(d.summary).toBe(false)
    const done = await finishDesign({ ...resume(['Shipped a Go billing service', 'Mentored two engineers']), summary: '' }, d)
    expect(done.sourceHash).toBe(hash)
    expect(done.designFellBack).toBeUndefined()
  })

  describe('a new title under the name (#606)', () => {
    const withTitle = { ...current(), headline: 'Backend developer' }
    const retitled = () => ({
      ...resume(['Shipped a Go billing service', 'Mentored two engineers']),
      headline: 'Engineer',
      changes: { reworded: 2, movedUp: 0, unchanged: 0, trimmed: 0, bullets: [], headline: 'Engineer', mentions: [] },
    })

    test('stays, and is listed, when the file has the title line', async () => {
      await store({ fileParse: withTitle, top: ['Ada Example', 'Backend developer'] })
      const done = await finishDesign(retitled(), await designForTailor(await getResume()))
      expect(done).toMatchObject({ sourceHash: hash, headline: 'Engineer', changes: { headline: 'Engineer' } })
    })

    test("goes back to the resume's own, and isn't listed, when the file has no title line", async () => {
      await store({ fileParse: withTitle, top: ['Ada Example | Backend developer'] })
      const done = await finishDesign(retitled(), await designForTailor(await getResume()))
      expect(done).toMatchObject({ sourceHash: hash, headline: 'Backend developer', changes: { reworded: 2 } })
      expect(done.changes?.headline).toBeUndefined()
    })

    // "Data" passes the headline guard on "database" (#190), but the mention count sees a new word (#608).
    test('adds no "Now mentions" keyword or score gain when the file has no title line', async () => {
      const own = ['Built the database layer for billing in Go', 'Mentored two junior engineers']
      const parsed = { ...withTitle, experience: [{ ...withTitle.experience[0], title: 'Backend developer', bullets: own }] }
      await store({ fileParse: parsed, top: ['Ada Example | Backend developer'], lines: own })
      const d = await designForTailor(await getResume())
      expect(d.design.keepHeadline).toBe(true)
      const raw = JSON.stringify({ headline: 'Backend developer, Data', experience: own.map((text, i) => ({ job: 0, text, from: [i] })) })
      const done = await finishDesign((await finishTailored({ job: { title: 'Backend developer', company: 'Acme', description: 'A backend developer for billing.' }, resumeText: '', upload: parsed, ownDesign: true, keepHeadline: d.design.keepHeadline }, raw, {
        pages: resumePages, ask: async () => '{"fixes": []}',
        match: Promise.resolve({ tier1Covered: ['Data'], tier1Missing: [], tier2Covered: [], tier2Missing: [], gatingGaps: [] }),
      })).resume, d)
      expect(done.headline).toBe('Backend developer')
      expect(done.changes?.headline).toBeUndefined()
      expect(done.changes?.mentions).toEqual([])
      expect(done.atsScoreBefore).toBe(done.atsScore)
    })

    test('lets the title change when the file has the title line', async () => {
      await store({ fileParse: withTitle, top: ['Ada Example', 'Backend developer'] })
      expect((await designForTailor(await getResume())).design.keepHeadline).toBeUndefined()
    })

    test("isn't listed when the file's parse has no title, and stays in the result with nothing to go back to", async () => {
      await store({ top: ['Ada Example | Backend developer'] })
      const done = await finishDesign(retitled(), await designForTailor(await getResume()))
      expect(done.headline).toBe('Engineer')
      expect(done.changes?.headline).toBeUndefined()
    })
  })

  test("a title the user set in the editor stays on Regenerate, as the tailor didn't change it (#606)", async () => {
    await store({ fileParse: { ...current(), headline: 'Backend developer' }, top: ['Ada Example | Backend developer'] })
    const edited = { ...resume(), headline: 'Platform Engineer', changes: { reworded: 0, movedUp: 0, unchanged: 2, trimmed: 0, bullets: [], mentions: [] } }
    expect(await finishDesign(edited, await designForTailor(await getResume()))).toMatchObject({ headline: 'Platform Engineer' })
  })

  test('a Word resume replaced before its tailor finishes still downloads in its own design', async () => {
    await store()
    const d = await designForTailor(await getResume())
    await changeResumes(() => [{ text: 'Someone else', filename: 'other.pdf', updatedAt: '2026-11-02T00:00:00Z' }])
    const done = await finishDesign({ ...resume(['Shipped a Go billing service', 'Mentored two engineers']), summary: '' }, d)
    expect(done.sourceHash).toBe(hash)
    saveFileMock.mockClear()
    await downloadResumeWord(done, 'Engineer')
    const [blob] = saveFileMock.mock.calls[0] as [Blob]
    const xml = await (await JSZip.loadAsync(await blob.arrayBuffer())).file('word/document.xml')!.async('string')
    expect(xml).toContain('Shipped a Go billing service')
    expect(xml).not.toContain('Ada Example')
  })

  test('a result that can\'t be placed in the file falls back to the Cover Me layout', async () => {
    await store()
    const d = await designForTailor(await getResume())
    const other = { ...resume(), experience: [...resume().experience, { title: 'Intern', company: 'Contoso', location: '', dates: '2020', bullets: ['Wrote tests'] }] }
    const done = await finishDesign(other, d)
    expect(done).toMatchObject({ designFellBack: true })
    expect(done.sourceHash).toBeUndefined()
  })

  test('a missing file falls back, and is counted as a fallback', async () => {
    await store({ withFile: false })
    const d = await designForTailor(await getResume())
    expect(d.design).toEqual({ layout: 'yours', fellBack: true })
    expect(await finishDesign(resume(), d)).toMatchObject({ designFellBack: true })
  })

  test('the Cover Me layout drops a hash a revised result carried over', async () => {
    await store({ layout: 'cover-me' })
    const d = await designForTailor(await getResume())
    expect(d.design).toEqual({ layout: 'cover-me', fellBack: false })
    expect(await finishDesign({ ...resume(), sourceHash: hash }, d)).not.toHaveProperty('sourceHash')
  })
})

describe('a Word file checked against a parse from before the link fix (#238)', () => {
  test('BYOK: takes the current parse, is checked again, and places tailored text with it', async () => {
    await store({ fileParse: beforeLinks() })
    const d = (await designWithParse(hash, current()))!
    expect(d.design).toEqual({ layout: 'yours', fellBack: false, sourceHash: hash, keepHeadline: true })
    expect(d.parsed).toEqual(current())
    expect(local[`designFile:${hash}`]).toMatchObject({ parsed: current() })
    expect(await finishDesign({ ...resume(['Shipped a Go billing service', 'Mentored two engineers']), summary: '' }, d)).toMatchObject({ sourceHash: hash })
  })

  test('BYOK: a file replaced while the parse ran keeps its own parse', async () => {
    await store({ fileParse: beforeLinks() })
    expect(await designWithParse('d'.repeat(64), current())).toBeNull()
    expect(local[`designFile:${hash}`]).toMatchObject({ parsed: beforeLinks() })
  })

  test("BYOK: falls back when the new parse doesn't fit the file, then the Cover Me layout, with the new check on the resume page", async () => {
    await store({ fileParse: beforeLinks() })
    const moved = { ...current(), experience: [{ ...resume().experience[0], bullets: ['Something else entirely'] }] }
    const d = (await designWithParse(hash, moved))!
    expect(d.design).toEqual({ layout: 'yours', fellBack: true })
    expect(await finishDesign(resume(), d)).toMatchObject({ designFellBack: true })
    expect((local.resume as { design: { check: unknown } }).design.check).toMatchObject({ matched: 0 })
    expect((await designForTailor(await getResume())).design).toEqual({ layout: 'cover-me', fellBack: false })
    expect(local[`designFile:${hash}`]).toMatchObject({ parsed: beforeLinks() })
  })
})

describe('the parse an own-key tailor starts from', () => {
  const read = vi.fn(async () => current())
  afterEach(() => read.mockClear())

  test("a Word file's parse from before the link fix (#238) takes the current one, with no model call", async () => {
    await store({ fileParse: beforeLinks(), extra: { resume: { parsed: current() } } })
    const { parsed, design } = await parseForTailor(await designForTailor(await getResume()), { text: 'Ada', parsed: current() }, read)
    expect(read).not.toHaveBeenCalled()
    expect(parsed).toEqual(current())
    expect(design).toMatchObject({ design: { layout: 'yours', sourceHash: hash }, parsed: current() })
  })

  test('an old parse on both sides is read again once, and the file takes it', async () => {
    await store({ fileParse: beforeLinks(), extra: { resume: { parsed: beforeLinks() } } })
    const { parsed, design } = await parseForTailor(await designForTailor(await getResume()), { text: 'Ada', parsed: beforeLinks() }, read)
    expect(read).toHaveBeenCalledOnce()
    expect(parsed).toMatchObject({ linksKept: true })
    expect((local.resume as { parsed: unknown }).parsed).toMatchObject({ linksKept: true })
    expect(local[`designFile:${hash}`]).toMatchObject({ parsed: { linksKept: true } })
    expect(design.parsed).toBe(parsed)
  })

  test('a resume replaced while its parse runs never gets that parse, and the run still uses it', async () => {
    fakeLocal({ resume: { text: 'Ada', filename: 'ada.pdf', updatedAt: '2026-11-01T00:00:00Z' } })
    const replaced = { text: 'Someone else', filename: 'other.pdf', updatedAt: '2026-11-02T00:00:00Z' }
    const { parsed } = await parseForTailor(await designForTailor(await getResume()), { text: 'Ada' }, async () => {
      local.resume = replaced
      return current()
    })
    expect(parsed).toMatchObject({ linksKept: true })
    expect(local.resume).toEqual(replaced)
  })

  test('a Word resume replaced while its parse runs keeps the design the run started with', async () => {
    await store({ fileParse: beforeLinks(), extra: { resume: { parsed: beforeLinks() } } })
    const d = await designForTailor(await getResume())
    const other = 'e'.repeat(64)
    const { parsed, design } = await parseForTailor(d, { text: 'Ada', parsed: beforeLinks() }, async () => {
      local.resume = { text: 'Someone else', filename: 'other.docx', updatedAt: '2026-11-02T00:00:00Z', design: { hash: other, size: 100, status: 'done', check } }
      local[`designFile:${other}`] = { ...(local[`designFile:${hash}`] as object), parsed: current() }
      return current()
    })
    expect(parsed).toMatchObject({ linksKept: true })
    expect(design.design.sourceHash).toBe(hash)
    expect(design).toBe(d)
  })

  test("a current Word file's parse is used as it is", async () => {
    await store()
    const before = local[`designFile:${hash}`]
    const d = await designForTailor(await getResume())
    const { parsed, design } = await parseForTailor(d, { text: 'Ada', parsed: beforeLinks() }, read)
    expect(read).not.toHaveBeenCalled()
    expect(parsed).toBe(d.parsed)
    expect(design).toBe(d)
    expect(local[`designFile:${hash}`]).toBe(before)
  })
})

describe('the upload check', () => {
  test('BYOK: a file uploaded again is checked against the parse it already had, with no model call', async () => {
    const fetchMock = vi.fn()
    await store({ status: 'checking', extra: { settings: { provider: 'claude', apiKey: 'x', mode: 'byok' } } })
    vi.stubGlobal('fetch', fetchMock)
    await checkUploadedDesign(hash)
    expect((local.resume as { design: unknown }).design).toMatchObject({ status: 'done', check: { matched: 2, total: 2 } })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  test('BYOK: a resume replaced while its parse runs never gets that parse', async () => {
    await store({ status: 'checking', extra: { settings: { provider: 'claude', apiKey: 'x', mode: 'byok' } } })
    delete (local[`designFile:${hash}`] as { parsed?: unknown }).parsed
    const replaced = { text: 'Someone else', filename: 'other.pdf', updatedAt: '2026-11-02T00:00:00Z' }
    parseMock.mockImplementationOnce(async () => {
      local.resume = replaced
      return { ...resume(), otherSections: [] }
    })
    await checkUploadedDesign(hash)
    expect(local.resume).toEqual(replaced)
  })

  test('BYOK: a first upload reads a parse from before the link fix (#238) again, once, and keeps the new one', async () => {
    const old = { ...resume(), otherSections: [], sectionOrder: ['summary', 'experience'] }
    await store({ status: 'checking', extra: { settings: { provider: 'claude', apiKey: 'x', mode: 'byok' }, resume: { parsed: old } } })
    delete (local[`designFile:${hash}`] as { parsed?: unknown }).parsed
    parseMock.mockReset().mockResolvedValue({ ...old, linksKept: true })
    await checkUploadedDesign(hash)
    expect(parseMock).toHaveBeenCalledTimes(1)
    expect((local.resume as { parsed: unknown }).parsed).toMatchObject({ linksKept: true })
    await store({ status: 'checking', extra: { settings: { provider: 'claude', apiKey: 'x', mode: 'byok' }, resume: { parsed: { ...old, linksKept: true } } } })
    delete (local[`designFile:${hash}`] as { parsed?: unknown }).parsed
    parseMock.mockClear()
    await checkUploadedDesign(hash)
    expect(parseMock).not.toHaveBeenCalled()
  })

  test('BYOK: a file uploaded again with a parse from before the link fix (#238) is read again once and takes the new parse', async () => {
    await store({ status: 'checking', fileParse: beforeLinks(), extra: { settings: { provider: 'claude', apiKey: 'x', mode: 'byok' } } })
    parseMock.mockReset().mockResolvedValue(current())
    await checkUploadedDesign(hash)
    expect(parseMock).toHaveBeenCalledOnce()
    expect(local[`designFile:${hash}`]).toMatchObject({ parsed: current() })
    expect((local.resume as { design: unknown }).design).toMatchObject({ status: 'done', check: { matched: 2, total: 2 } })
  })

  test("BYOK: a file uploaded again keeps its old parse when the new one doesn't fit it", async () => {
    await store({ status: 'checking', fileParse: beforeLinks(), extra: { settings: { provider: 'claude', apiKey: 'x', mode: 'byok' } } })
    parseMock.mockReset().mockResolvedValue({ ...current(), experience: [{ ...resume().experience[0], bullets: ['Something else entirely'] }] })
    await checkUploadedDesign(hash)
    expect(local[`designFile:${hash}`]).toMatchObject({ parsed: beforeLinks() })
    expect((local.resume as { design: unknown }).design).toMatchObject({ status: 'done', check: { matched: 0 } })
  })

  test('hosted: a copy added while signed out is never sent to the account', async () => {
    const fetchMock = vi.fn()
    const session = { access_token: 't', refresh_token: 'r', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 'me', email: 'ada@example.com' } }
    await store({ status: 'checking', extra: { settings: { provider: 'claude', apiKey: '', mode: 'hosted' }, session, resume: { accountId: 'me', signedOutUpload: true } } })
    vi.stubGlobal('fetch', fetchMock)
    await checkUploadedDesign(hash)
    expect((local.resume as { design: unknown }).design).toMatchObject({ status: 'error', error: 'Upload your .docx again while signed in to use your design.' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  test('hosted: a re-read the account lacks goes up as a re-read before the check, and a failed send stops it (#401)', async () => {
    const session = { access_token: 't', refresh_token: 'r', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 'me', email: 'ada@example.com' } }
    const rereadFrom = 'b'.repeat(64)
    await store({ status: 'checking', extra: { settings: { provider: 'claude', apiKey: '', mode: 'hosted' }, session, resume: { accountId: 'me', rereadFrom } } })
    const posts: Array<Record<string, unknown>> = []
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method !== 'POST') return new Response(JSON.stringify({ resumes: [{ id: 's1', selected: true, last_used_at: '2026-11-02T00:00:00Z', text: 'Ada', filename: 'ada.docx', updated_at: '2026-11-02T00:00:00Z' }] }), { status: 200 })
      posts.push(JSON.parse(init.body as string))
      return new Response(JSON.stringify({ success: true, structured: current() }), { status: 200 })
    }))
    await checkUploadedDesign(hash)
    expect(posts).toMatchObject([{ reread: true, baseTextHash: rereadFrom }, { parse: true, baseTextHash: await sha256Hex(new TextEncoder().encode('Ada')) }])
    expect((local.resume as { design: unknown }).design).toMatchObject({ status: 'done' })

    await store({ status: 'checking', extra: { settings: { provider: 'claude', apiKey: '', mode: 'hosted' }, session, resume: { accountId: 'me', rereadFrom } } })
    posts.length = 0
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'POST') posts.push(JSON.parse(init.body as string))
      return new Response('{"error":"Server error"}', { status: 503 })
    }))
    await checkUploadedDesign(hash)
    expect(posts.some((p) => p.parse)).toBe(false)
    expect((local.resume as { design: unknown }).design).toMatchObject({ status: 'error' })
  })

  test('hosted: a re-read the account refuses gives way to its copy, and the check stops quietly (#401)', async () => {
    const session = { access_token: 't', refresh_token: 'r', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 'me', email: 'ada@example.com' } }
    const rereadFrom = await sha256Hex(new TextEncoder().encode('Old Ada'))
    await store({ status: 'checking', extra: { settings: { provider: 'claude', apiKey: '', mode: 'hosted' }, session, resume: { accountId: 'me', rereadFrom } } })
    const posts: Array<Record<string, unknown>> = []
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        posts.push(JSON.parse(init.body as string))
        return new Response('{"error":"Resume changed"}', { status: 409 })
      }
      const text = posts.length ? 'From another computer' : 'Old Ada'
      return new Response(JSON.stringify({ resumes: [{ id: 's1', selected: true, last_used_at: '2026-11-02T00:00:00Z', text, filename: 'other.pdf', updated_at: '2026-11-02T00:00:00Z' }] }), { status: 200 })
    }))
    await checkUploadedDesign(hash)
    expect(posts).toMatchObject([{ reread: true, baseTextHash: rereadFrom }])
    expect(local.resume).toMatchObject({ text: 'From another computer' })
  })

  test('hosted: the check saves the resume with its readerVersion and uploadedAt (#401), then asks for its parse without saving it again', async () => {
    const session = { access_token: 't', refresh_token: 'r', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 'me', email: 'ada@example.com' } }
    await store({ status: 'checking', extra: { settings: { provider: 'claude', apiKey: '', mode: 'hosted' }, session, resume: { id: 's1', accountId: 'me', unsent: true, readerVersion: 2, uploadedAt: '2026-11-01T00:00:00Z' } } })
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify({ success: true, structured: current() }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    await checkUploadedDesign(hash)
    const posts = fetchMock.mock.calls.filter(([url, init]) => url.endsWith('/functions/v1/resume') && init?.method === 'POST').map(([, init]) => JSON.parse(init!.body as string))
    expect(posts).toMatchObject([{ parse: 'later', readerVersion: 2, uploadedAt: '2026-11-01T00:00:00Z' }, { parse: true, reread: true }])
  })
})

// History on another computer (#174): a Pro account's resume tailored in a
// file this browser never had.
describe('the Word download of a resume tailored on another computer', () => {
  const session = { access_token: 't', refresh_token: 'r', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 'me', email: 'ada@example.com' } }
  const tailored = { ...resume(['Shipped a Go billing service', 'Mentored two engineers']), sourceHash: hash }

  test("Pro: fetches the file from the account, keeps it here, and downloads in the user's design", async () => {
    await store({ extra: { session, cachedTier: 'hosted_pro' } })
    const { data } = local[`designFile:${hash}`] as { data: string }
    delete local[`designFile:${hash}`]
    local.designFiles = []
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ docx: data, structured: resume() }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    saveFileMock.mockClear()

    await downloadResumeWord(tailored, 'Engineer')

    expect(String((fetchMock.mock.calls[0] as unknown[])[0])).toContain(`/functions/v1/applications?file=${hash}`)
    expect(local[`designFile:${hash}`]).toEqual({ data, parsed: resume() })
    const [blob] = saveFileMock.mock.calls[0] as [Blob]
    const zip = await JSZip.loadAsync(await blob.arrayBuffer())
    expect(await zip.file('word/document.xml')!.async('string')).toContain('Shipped a Go billing service')
  })

  test('free: makes no request and uses the Cover Me layout', async () => {
    await store({ withFile: false, extra: { session, cachedTier: 'hosted_free' } })
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    saveFileMock.mockClear()

    await downloadResumeWord(tailored, 'Engineer')

    expect(fetchMock).not.toHaveBeenCalled()
    expect(saveFileMock).toHaveBeenCalledOnce()
  })
})

// #174: the account refuses a file checked against text another computer has since replaced.
describe('a Word file the account refuses', () => {
  test('shows why on the resume page and is not sent again', async () => {
    const session = { access_token: 't', refresh_token: 'r', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 'me', email: 'ada@example.com' } }
    await store({ extra: { session, cachedTier: 'hosted_pro', resume: { accountId: 'me' } } })
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ error: 'Your resume changed on another computer. Upload your .docx again.' }), { status: 409 }))
    vi.stubGlobal('fetch', fetchMock)

    await uploadDesignIfPro(session)
    await uploadDesignIfPro(session)

    expect(fetchMock).toHaveBeenCalledOnce()
    expect((local.resume as { design: unknown }).design).toMatchObject({ status: 'error', error: 'Your resume changed on another computer. Upload your .docx again.', refused: true })
  })
})
