import { createHash, randomUUID } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { admin, callFunction, createUser, deleteUser, JOB, mockClaude, RESUME_TEXT, type TestUser } from './helpers'

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex')
const text = (n: number | string) => `${RESUME_TEXT}\nVersion ${n}`
const isParse = (r: { messages: Array<{ content: unknown }> }) => String(r.messages[0].content).startsWith('You are a resume parser')

interface Saved { id: string; text: string; filename: string; name: string | null; selected: boolean; design_hash?: string; updated_at: string }

describe('several resumes on one account (#650)', () => {
  let user: TestUser

  beforeEach(async () => {
    await mockClaude.reset()
    user = await createUser('hosted_pro')
  })
  afterEach(() => deleteUser(user))

  const save = (body: Record<string, unknown>, u = user) => callFunction('resume', { token: u.token, body: { filename: 'cv.docx', ...body } })
  const patch = (body: Record<string, unknown>, u = user) => callFunction('resume', { method: 'PATCH', token: u.token, body })
  const remove = (id: string, u = user) => callFunction('resume', { method: 'DELETE', token: u.token, query: { id } })
  const all = async (u = user) => (await (await callFunction('resume', { token: u.token, query: { all: '1' } })).json()).resumes as Saved[]
  const selected = async () => (await callFunction('resume', { token: user.token })).json() as Promise<{ text: string; updated_at: string }>
  async function add(n: number | string, extra: Record<string, unknown> = {}): Promise<string> {
    const id = randomUUID()
    const res = await save({ id, text: text(n), filename: `${n}.docx`, select: true, ...extra })
    expect(res.status).toBe(200)
    return id
  }
  const sendFile = (textHash: string, hash: string) => callFunction('resume', { token: user.token, query: { file: '1' }, body: { hash, docx: 'UEsDBA==', textHash } })
  const files = async () => ((await admin.from('resume_files').select('hash').eq('user_id', user.id)).data ?? []).map((f) => f.hash as string).sort()

  it('keeps each one, and the newest is selected', async () => {
    const a = await add('nursing', { name: 'Nursing' })
    const b = await add('office')
    expect((await all()).map((r) => [r.id, r.name, r.selected, r.text])).toEqual([[b, null, true, text('office')], [a, 'Nursing', false, text('nursing')]])
    const { data } = await admin.from('resumes').select('name_encrypted').eq('id', a).single()
    expect(data?.name_encrypted).toBeTruthy()
    expect(data?.name_encrypted).not.toContain('Nursing')
  })

  it('refuses a sixth, and of two sent at the same moment saves one', async () => {
    for (const n of [1, 2, 3, 4]) await add(n)
    const both = await Promise.all([5, 6].map((n) => save({ id: randomUUID(), text: text(n), select: true })))
    expect(both.map((r) => r.status).sort()).toEqual([200, 409])
    expect((await both.find((r) => r.status === 409)!.json()).code).toBe('RESUME_LIMIT')
    expect(await all()).toHaveLength(5)
  })

  it('replaces one by its id and leaves the others and the pick alone', async () => {
    const a = await add(1, { name: 'Nursing' })
    const b = await add(2)
    expect((await save({ id: a, text: text('1 again'), filename: 'new.docx' })).status).toBe(200)
    expect((await all()).map((r) => [r.id, r.text, r.filename, r.name, r.selected])).toEqual([
      [b, text(2), '2.docx', null, true], [a, text('1 again'), 'new.docx', 'Nursing', false],
    ])
  })

  it('a resume already saved is selected, not added again', async () => {
    const a = await add(1)
    await add(2)
    const res = await save({ id: randomUUID(), text: text(1), filename: 'renamed.docx', select: true })
    expect((await res.json()).id).toBe(a)
    expect((await all()).map((r) => [r.id === a, r.selected])).toEqual([[true, true], [false, false]])
  })

  it('reads five Word resumes added within a minute', async () => {
    for (const n of [1, 2, 3, 4, 5]) {
      const id = randomUUID()
      expect((await save({ id, text: text(n), parse: 'later' })).status).toBe(200)
      expect((await mockClaude.requests()).filter(isParse)).toHaveLength(n - 1)
      const read = await (await save({ id, text: text(n), parse: true, reread: true, baseTextHash: sha256(text(n)) })).json()
      expect(read.structured?.experience).toBeTruthy()
    }
  })

  it("one that can't be read doesn't hide the others", async () => {
    const a = await add(1)
    const b = await add(2)
    await admin.from('resumes').update({ text_encrypted: 'garbage' }).eq('id', a)
    expect((await all()).map((r) => [r.id, r.text])).toEqual([[b, text(2)], [a, '']])
  })

  it('reading a resume removed meanwhile does not bring it back', async () => {
    const a = await add(1)
    await add(2)
    await remove(a)
    const res = await save({ id: a, text: text(1), parse: true, reread: true, baseTextHash: sha256(text(1)) })
    expect(res.status).toBe(409)
    expect(await all()).toHaveLength(1)
  })

  it('saves a section order to the resume it names, not the selected one', async () => {
    const sectionOrder = ['skills', 'other', 'summary', 'experience', 'education']
    const a = await add(1, { parse: true })
    const b = await add(2, { parse: true })
    expect((await patch({ id: a, sectionOrder, headings: [] })).status).toBe(200)
    const order = async (n: number, id: string) => (await (await save({ id, text: text(n), parse: true, reread: true, baseTextHash: sha256(text(n)) })).json()).structured.sectionOrder
    expect(await order(1, a)).toEqual(sectionOrder)
    expect(await order(2, b)).not.toEqual(sectionOrder)
  })

  it('selecting makes no AI call and uses no generation', async () => {
    const a = await add(1)
    await add(2)
    await expect.poll(async () => (await mockClaude.requests()).filter(isParse).length).toBe(2)
    expect((await patch({ id: a, select: true })).status).toBe(200)
    expect((await selected()).text).toBe(text(1))
    expect(await mockClaude.requests()).toHaveLength(2)
    expect((await admin.from('rate_limits').select('count').eq('user_id', user.id)).data).toEqual([])
  })

  it('renames, and an empty name goes back to the file name', async () => {
    const a = await add(1)
    await patch({ id: a, name: '  Night shifts  ' })
    expect((await all())[0].name).toBe('Night shifts')
    await patch({ id: a, name: '' })
    expect((await all())[0].name).toBeNull()
  })

  it('removing the selected one selects the last one used of the rest', async () => {
    const [a, b, c] = [await add(1), await add(2), await add(3)]
    await patch({ id: a, select: true })
    await patch({ id: c, select: true })
    expect((await remove(c)).status).toBe(200)
    expect((await all()).map((r) => [r.id, r.selected])).toEqual([[a, true], [b, false]])
    expect((await admin.from('resumes').select('id').eq('id', c)).data).toEqual([])
  })

  it('one that only now reached the account was last used when it was uploaded', async () => {
    const used = await add('volunteer')
    await add('school', { select: false, uploadedAt: new Date(Date.now() - 60_000).toISOString() })
    const picked = await add('clinic')
    expect((await remove(picked)).status).toBe(200)
    expect((await all()).find((r) => r.selected)?.id).toBe(used)
  })

  it("can't read, select, rename, replace or delete another account's", async () => {
    const mine = await add(1)
    const other = await createUser()
    try {
      expect(await all(other)).toEqual([])
      expect((await patch({ id: mine, select: true }, other)).status).toBe(404)
      expect((await patch({ id: mine, name: 'x' }, other)).status).toBe(404)
      expect((await remove(mine, other)).status).toBe(404)
      expect((await save({ id: mine, text: text('theirs') }, other)).status).toBe(409)
      for (const fn of ['generate', 'tailor', 'answer']) {
        const res = await callFunction(fn, { token: other.token, body: { job: JOB, question: 'Why us?', resumeId: mine } })
        expect([fn, res.status]).toEqual([fn, 409])
      }
      expect((await all())[0]).toMatchObject({ id: mine, text: text(1), name: null })
    } finally {
      await deleteUser(other)
    }
  })

  describe('the current store version, which sends no id', () => {
    it('uploads over the selected resume only', async () => {
      const a = await add(1)
      const b = await add(2)
      expect((await save({ text: text('from the store version') })).status).toBe(200)
      expect((await all()).map((r) => [r.id, r.text])).toEqual([[b, text('from the store version')], [a, text(1)]])
    })

    it('deletes the selected resume only', async () => {
      const a = await add(1)
      await add(2)
      expect((await callFunction('resume', { method: 'DELETE', token: user.token })).status).toBe(200)
      expect((await all()).map((r) => [r.id, r.selected])).toEqual([[a, true]])
    })

    // It uploads its copy only when that is as new as the date the account sends (syncResume in 1.16.0, #650).
    it("a resume selected on another computer is newer than that version's copy", async () => {
      const a = await add(1)
      await add(2)
      const copy = await selected()
      await patch({ id: a, select: true })
      const now = await selected()
      expect(now.text).toBe(text(1))
      expect(Date.parse(now.updated_at)).toBeGreaterThan(Date.parse(copy.updated_at))
    })
  })

  it('a letter, a tailored resume and an answer use the resume they name, else the selected one', async () => {
    const a = await add('ALPHA')
    await add('BETA')
    await expect.poll(async () => (await mockClaude.requests()).filter(isParse).length).toBe(2)
    for (const [resumeId, has, lacks] of [[a, 'Version ALPHA', 'Version BETA'], [undefined, 'Version BETA', 'Version ALPHA']] as const) {
      for (const fn of ['generate', 'answer']) {
        await mockClaude.reset()
        const res = await callFunction(fn, { token: user.token, body: { job: JOB, question: 'Why us?', resumeId } })
        expect([fn, res.status]).toEqual([fn, 200])
        await res.text()
        const sent = JSON.stringify(await mockClaude.requests())
        expect(sent).toContain(has)
        expect(sent).not.toContain(lacks)
      }
    }
    const res = await callFunction('tailor', { token: user.token, body: { job: JOB, resumeId: a, localId: randomUUID() } })
    expect(res.status).toBe(200)
    await res.text()
    const { applications } = await (await callFunction('applications', { token: user.token })).json()
    expect(applications[0].tailoredResumes[0].resume.source).toMatchObject({ filename: 'ALPHA.docx', resumeId: a })
  })

  it('a removed resume named by a run is refused before it costs anything', async () => {
    const a = await add(1)
    await add(2)
    await remove(a)
    const res = await callFunction('generate', { token: user.token, body: { job: JOB, resumeId: a } })
    expect(res.status).toBe(409)
    expect((await res.json()).code).toBe('RESUME_GONE')
    expect((await admin.from('rate_limits').select('count').eq('user_id', user.id)).data).toEqual([])
  })

  it("a Word file goes with its own resume, and a file goes once nothing uses it", async () => {
    const [h1, h2] = [sha256('file 1'), sha256('file 2')]
    const a = await add(1)
    await sendFile(sha256(text(1)), h1)
    const b = await add(2)
    await sendFile(sha256(text(2)), h2)
    expect(await files()).toEqual([h1, h2].sort())
    expect((await all()).map((r) => [r.id, r.design_hash])).toEqual([[b, h2], [a, h1]])

    const tailored = randomUUID()
    await (await callFunction('tailor', { token: user.token, body: { job: JOB, resumeId: a, localId: tailored, layout: 'yours', sourceHash: h1 } })).text()
    await remove(a)
    await remove(b)
    expect(await files()).toEqual([h1])
    expect((await callFunction('applications', { token: user.token, query: { file: h1 } })).status).toBe(200)
    const { applications } = await (await callFunction('applications', { token: user.token })).json()
    expect(applications[0].tailoredResumes[0].id).toBe(tailored)

    await callFunction('applications', { method: 'DELETE', token: user.token, query: { id: applications[0].id } })
    expect(await files()).toEqual([])
  })
})
