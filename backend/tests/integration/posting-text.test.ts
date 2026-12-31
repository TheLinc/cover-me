import { randomUUID } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { admin, callFunction, createUser, deleteUser, JOB, mockClaude, type TestUser, uploadResume } from './helpers'

const FIRST = 'Harbor & Pine is hiring an office manager for its Portland studio.\n\nThree years in office management.'

describe('the posting text saved with a job (#546)', () => {
  const users: TestUser[] = []
  beforeEach(() => mockClaude.reset())
  afterEach(async () => { for (const u of users.splice(0)) await deleteUser(u) })
  async function user(tier: 'hosted_free' | 'hosted_pro' = 'hosted_free') {
    const u = await createUser(tier)
    users.push(u)
    await uploadResume(u)
    return u
  }

  const generate = async (u: TestUser, description: string, url: string = JOB.url) =>
    expect(await (await callFunction('generate', { token: u.token, body: { job: { ...JOB, url, description } } })).json()).toHaveProperty('letter')
  const summaries = async (u: TestUser) =>
    (await (await callFunction('applications', { token: u.token, query: { summary: '1' } })).json()).applications as { id: string; postingSavedAt?: string }[]
  const posting = (u: TestUser, id: string) => callFunction('applications', { token: u.token, query: { posting: id } })

  it.each(['hosted_free', 'hosted_pro'] as const)('a %s account reads back the posting its letter was written for', async (tier) => {
    const u = await user(tier)
    await generate(u, FIRST)
    const [app] = await summaries(u)
    const res = await posting(u, app.id)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ posting: FIRST })
    expect(Date.now() - Date.parse(app.postingSavedAt!)).toBeLessThan(60_000)
  })

  it('a tailored resume saves the posting too', async () => {
    const u = await user()
    const res = await callFunction('tailor', { token: u.token, body: { job: { ...JOB, description: FIRST } } })
    await res.text()
    const [app] = await summaries(u)
    expect(await (await posting(u, app.id)).json()).toEqual({ posting: FIRST })
  })

  it('a later generation for the same job keeps the first text and date', async () => {
    const u = await user()
    await generate(u, FIRST)
    const [before] = await summaries(u)
    await generate(u, 'The employer rewrote this posting.')
    const after = await summaries(u)
    expect(after).toEqual([before])
    expect(await (await posting(u, before.id)).json()).toEqual({ posting: FIRST })
  })

  it('text first read from an apply page gives way once to the posting, and the date with it (#670)', async () => {
    const u = await user()
    const url = 'https://apply.workable.com/harborpine/j/0A1B2C3D4E/'
    const read = async () => {
      const [app] = await summaries(u)
      return { ...(await (await posting(u, app.id)).json()), savedAt: app.postingSavedAt }
    }
    await generate(u, 'First name. Last name. Upload your resume.', `${url}apply/`)
    const form = await read()
    expect(form.posting).toBe('First name. Last name. Upload your resume.')
    await generate(u, 'First name. Last name. Phone.', `${url}apply/`)
    expect(await read()).toEqual(form)
    await generate(u, FIRST, url)
    const first = await read()
    expect(first.posting).toBe(FIRST)
    expect(Date.parse(first.savedAt)).toBeGreaterThan(Date.parse(form.savedAt))
    await generate(u, 'The employer rewrote this posting.', url)
    expect(await read()).toEqual(first)
    await generate(u, 'First name. Last name. Upload your resume.', `${url}apply/`)
    expect(await read()).toEqual(first)
  })

  it("a description pasted with the apply page's link stays after a generation from the posting (#670)", async () => {
    const u = await user()
    const { title, company, url } = JOB
    await callFunction('applications', { token: u.token, query: { add: '1' }, body: { title, company, url: `${url}/apply`, description: 'My own copy of the posting.' } })
    await generate(u, FIRST)
    const [app, ...more] = await summaries(u)
    expect(more).toEqual([])
    expect(await (await posting(u, app.id)).json()).toEqual({ posting: 'My own copy of the posting.' })
  })

  it('a description pasted when the job was added stays after a later generation (#661)', async () => {
    const u = await user()
    const { title, company, url } = JOB
    await callFunction('applications', { token: u.token, query: { add: '1' }, body: { title, company, url, description: 'My own copy of the posting.' } })
    const before = await summaries(u)
    await generate(u, FIRST)
    expect(await summaries(u)).toEqual(before)
    expect(await (await posting(u, before[0].id)).json()).toEqual({ posting: 'My own copy of the posting.' })
  })

  it('a job saved before postings were kept gets its text, dated then, on the next generation', async () => {
    const u = await user()
    const { data } = await admin.from('job_applications')
      .insert({ user_id: u.id, title: JOB.title, company: JOB.company, url: JOB.url, created_at: '2026-01-05T10:00:00Z' }).select('id').single()
    expect((await summaries(u))[0].postingSavedAt).toBeUndefined()
    expect((await posting(u, data!.id)).status).toBe(404)
    await generate(u, FIRST)
    expect(await (await posting(u, data!.id)).json()).toEqual({ posting: FIRST })
    expect(Date.now() - Date.parse((await summaries(u))[0].postingSavedAt!)).toBeLessThan(60_000)
  })

  it('is stored encrypted, and stays out of the list and the detail', async () => {
    const u = await user('hosted_pro')
    await generate(u, FIRST)
    const { data } = await admin.from('job_applications').select('id, description_encrypted').eq('user_id', u.id).single()
    expect(data!.description_encrypted).toMatch(/^[A-Za-z0-9+/=]{100,}$/)
    for (const query of [{ summary: '1' }, { detail: data!.id as string }] as Record<string, string>[]) {
      const body = await (await callFunction('applications', { token: u.token, query })).text()
      expect(body).not.toContain('Portland')
      expect(body).not.toContain(data!.description_encrypted.slice(0, 16))
    }
  })

  it("another account can't read it, and a bad id is refused", async () => {
    const [owner, other] = [await user(), await user('hosted_pro')]
    await generate(owner, FIRST)
    const [app] = await summaries(owner)
    const res = await posting(other, app.id)
    expect(res.status).toBe(404)
    expect(await res.text()).not.toContain('Portland')
    expect((await posting(owner, randomUUID())).status).toBe(404)
    expect((await posting(owner, 'not-an-id')).status).toBe(400)
  })
})
