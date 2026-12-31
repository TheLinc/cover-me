import { createHash, randomUUID } from 'node:crypto'
import { afterEach, describe, expect, it } from 'vitest'
import { admin, callFunction, createUser, deleteUser, type TestUser } from './helpers'

type Listed = { id: string; title: string; company: string; url: string; createdAt: string; stage: string; stageChangedAt: string | null; postingSavedAt?: string }

const JOB = { title: 'Office Manager', company: 'Harbor & Pine', url: 'https://jobs.lever.co/harborpine/1', stage: 'applied' }

describe('adding a job by hand (#661)', () => {
  const users: TestUser[] = []
  afterEach(async () => { for (const u of users.splice(0)) await deleteUser(u) })
  async function user(tier?: 'hosted_free' | 'hosted_pro') {
    const u = await createUser(tier)
    users.push(u)
    return u
  }

  const add = (u: TestUser, job: object) => callFunction('applications', { token: u.token, query: { add: '1' }, body: job })
  const page = async (u: TestUser, query: Record<string, string> = {}) =>
    await (await callFunction('applications', { token: u.token, query: { summary: '1', ...query } })).json() as { applications: Listed[]; hasMore: boolean }

  it.each(['hosted_free', 'hosted_pro'] as const)('%s: the job is in the list with its date and stage', async (tier) => {
    const u = await user(tier)
    const res = await add(u, { ...JOB, appliedAt: '2026-10-05T14:30:00.000Z' })
    expect(res.status).toBe(200)
    const { applications } = await page(u)
    expect(applications).toEqual([expect.objectContaining({ ...JOB, stageChangedAt: null })])
    expect(Date.parse(applications[0].createdAt)).toBe(Date.parse('2026-10-05T14:30:00.000Z'))
  })

  it('works with only a title and company: applied today, no link', async () => {
    const u = await user()
    const before = Date.now()
    expect((await add(u, { title: 'Office Manager', company: 'Harbor & Pine' })).status).toBe(200)
    const [job] = (await page(u)).applications
    expect(job).toMatchObject({ url: '', stage: 'applied' })
    expect(Math.abs(Date.parse(job.createdAt) - before)).toBeLessThan(60_000)
  })

  const posting = async (u: TestUser, id: string) => callFunction('applications', { token: u.token, query: { posting: id } })

  it.each(['hosted_free', 'hosted_pro'] as const)('%s: a pasted description is saved encrypted, and only its owner can read it', async (tier) => {
    const [u, other] = [await user(tier), await user()]
    const description = `Harbor & Pine is hiring.\n\n${'é'.repeat(14_900)}`
    expect((await add(u, { ...JOB, description: `  ${description}\n` })).status).toBe(200)
    const [job] = (await page(u)).applications
    expect(Date.now() - Date.parse(job.postingSavedAt!)).toBeLessThan(60_000)
    expect(await (await posting(u, job.id)).json()).toEqual({ posting: description })
    expect((await posting(other, job.id)).status).toBe(404)
    const { data } = await admin.from('job_applications').select('description_encrypted').eq('id', job.id).single()
    expect(data!.description_encrypted).not.toContain('Harbor')
  })

  it.each([undefined, '', '  \n '])('a description of %j saves the job without one', async (description) => {
    const u = await user()
    expect((await add(u, { ...JOB, description })).status).toBe(200)
    expect((await page(u)).applications[0].postingSavedAt).toBeUndefined()
  })

  it.each([
    ['a javascript: link', { url: 'javascript:alert(1)' }],
    ['a data: link', { url: 'data:text/html,hi' }],
    ['a link over the limit', { url: `https://jobs.lever.co/${'a'.repeat(2_048)}` }],
    ['a link that is not text', { url: 5 }],
    ['a future date', { appliedAt: new Date(Date.now() + 86_400_000).toISOString() }],
    ['a date Postgres cannot hold', { appliedAt: '-100000-01-01T00:00:00.000Z' }],
    ['something that is not a date', { appliedAt: 'yesterday' }],
    ['an unknown stage', { stage: 'hired' }],
    ['a title over the limit', { title: 'a'.repeat(201) }],
    ['a company over the limit', { company: 'a'.repeat(201) }],
    ['a blank title', { title: '  ' }],
    ['no company', { company: undefined }],
    ['a character Postgres cannot store', { title: 'Office\u0000Manager' }],
    ['a description over the limit', { description: 'a'.repeat(15_001) }],
    ['a description that is not text', { description: 5 }],
  ])('refuses %s and adds nothing', async (_, bad) => {
    const u = await user()
    expect((await add(u, { ...JOB, ...bad })).status).toBe(400)
    expect((await page(u)).applications).toEqual([])
  })

  it('refuses a request over the size limit', async () => {
    const u = await user()
    const res = await add(u, { ...JOB, extra: 'a'.repeat(100_000) })
    expect(res.status).toBe(400)
    expect((await page(u)).applications).toEqual([])
  })

  it.each([
    ['the same link', JOB.url, JOB.url],
    ["the posting's application form", JOB.url, `${JOB.url}/apply?utm_source=board`],
    ['a LinkedIn search page and the job page', 'https://www.linkedin.com/jobs/search/?currentJobId=4100000001', 'https://www.linkedin.com/jobs/view/4100000001/'],
  ])('%s: says which job is already there and keeps one row as it was', async (_, first, second) => {
    const u = await user()
    await add(u, { ...JOB, url: first })
    const res = await add(u, { ...JOB, title: 'Office lead', url: second, stage: 'offer' })
    expect(res.status).toBe(409)
    expect((await res.json()).existing).toEqual({ title: 'Office Manager', company: 'Harbor & Pine' })
    expect((await page(u)).applications).toEqual([expect.objectContaining({ ...JOB, url: first })])
  })

  it('the same title and company with no link is the same job, and with a link is another one', async () => {
    const u = await user()
    const { url: _, ...noLink } = JOB
    await add(u, noLink)
    expect((await add(u, noLink)).status).toBe(409)
    expect((await add(u, JOB)).status).toBe(200)
    expect((await page(u)).applications).toHaveLength(2)
  })

  it('two saves of one link at once leave one row', async () => {
    const u = await user()
    const statuses = (await Promise.all([add(u, JOB), add(u, JOB)])).map((r) => r.status)
    expect(statuses.sort()).toEqual([200, 409])
    expect((await page(u)).applications).toHaveLength(1)
  })

  it("someone else's copy of the job doesn't count, and nobody can add to another account", async () => {
    const [mine, theirs] = [await user(), await user()]
    await add(theirs, JOB)
    expect((await add(mine, { ...JOB, title: 'Mine', user_id: theirs.id, userId: theirs.id })).status).toBe(200)
    expect((await page(theirs)).applications.map((a) => a.title)).toEqual(['Office Manager'])
    expect((await page(mine)).applications.map((a) => a.title)).toEqual(['Mine'])
    expect((await callFunction('applications', { query: { add: '1' }, body: JOB })).status).toBe(401)
  })

  it('a letter made later for an added job joins it', async () => {
    const u = await user('hosted_pro')
    await add(u, JOB)
    const res = await callFunction('letters', { token: u.token, body: { id: randomUUID(), job: { title: 'Office Manager', company: 'Harbor & Pine', url: `${JOB.url}/apply` }, letter: 'Dear Harbor & Pine', createdAt: new Date().toISOString() } })
    expect(res.status).toBe(200)
    const { applications } = await page(u)
    expect(applications).toEqual([expect.objectContaining({ url: JOB.url, coverLetters: [expect.anything()] })])
  })

  it('a job added past Applied counts as moved now, so it leads its column', async () => {
    const u = await user()
    await add(u, { ...JOB, stage: 'interviewing', appliedAt: '2026-10-05T14:30:00.000Z' })
    const [job] = (await page(u)).applications
    expect(job.stage).toBe('interviewing')
    expect(Date.now() - Date.parse(job.stageChangedAt!)).toBeLessThan(60_000)
  })

  it('two jobs from the same day both show when the list runs over a page', async () => {
    const u = await user()
    await add(u, { ...JOB, title: 'First', url: 'https://jobs.lever.co/harborpine/1', appliedAt: '2026-10-05T14:30:00.000Z' })
    await add(u, { ...JOB, title: 'Second', url: 'https://jobs.lever.co/harborpine/2', appliedAt: '2026-10-05T14:30:07.120Z' })
    const first = await page(u, { limit: '1' })
    expect(first).toMatchObject({ hasMore: true, applications: [{ title: 'Second' }] })
    expect((await page(u, { limit: '1', before: first.applications[0].createdAt })).applications.map((a) => a.title)).toEqual(['First'])
  })

  it('an account can add 100 jobs a day, and one already in the list costs nothing', async () => {
    const [u, other] = [await user(), await user()]
    const at = (n: number) => ({ ...JOB, url: `https://jobs.lever.co/harborpine/${n}` })
    expect((await add(u, at(1))).status).toBe(200)
    const counter = createHash('sha256').update(`add-job:${u.id}`).digest('hex')
    const { data } = await admin.from('scrape_rate_limits').update({ count: 99 }).match({ ip_hash: counter, window_kind: 'day' }).select('count')
    expect(data).toEqual([{ count: 99 }])
    expect((await add(u, at(100))).status).toBe(200)
    expect((await add(u, at(1))).status).toBe(409)
    expect((await add(u, at(101))).status).toBe(429)
    expect((await add(other, JOB)).status).toBe(200)
  })
})
