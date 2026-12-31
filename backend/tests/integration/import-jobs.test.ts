import { afterEach, describe, expect, it } from 'vitest'
import { admin, callFunction, createUser, deleteUser, type TestUser } from './helpers'

type Listed = { title: string; company: string; url: string; createdAt: string; stage: string; stageChangedAt: string | null }

const job = (n: number, extra: object = {}) => ({ title: `Office Manager ${n}`, company: 'Harbor & Pine', url: `https://jobs.lever.co/harborpine/${n}`, stage: 'applied', appliedAt: '2026-10-05T14:30:00.000Z', ...extra })
const many = (count: number, from = 0) => Array.from({ length: count }, (_, i) => job(from + i))

describe('importing a list of jobs', () => {
  const users: TestUser[] = []
  afterEach(async () => { for (const u of users.splice(0)) await deleteUser(u) })
  async function user(tier?: 'hosted_free' | 'hosted_pro') {
    const u = await createUser(tier)
    users.push(u)
    return u
  }

  const send = (u: TestUser, jobs: unknown) => callFunction('applications', { token: u.token, query: { import: '1' }, body: { jobs } })
  async function results(u: TestUser, jobs: unknown): Promise<string[]> {
    const res = await send(u, jobs)
    expect(res.status).toBe(200)
    return (await res.json()).results
  }
  const page = async (u: TestUser, query: Record<string, string> = {}) =>
    await (await callFunction('applications', { token: u.token, query: { summary: '1', limit: '200', ...query } })).json() as { applications: Listed[]; hasMore: boolean }
  const total = async (u: TestUser) => (await admin.from('job_applications').select('id', { count: 'exact', head: true }).eq('user_id', u.id)).count
  const tally = (list: string[]) => list.reduce<Record<string, number>>((n, r) => ({ ...n, [r]: (n[r] ?? 0) + 1 }), {})

  it.each(['hosted_free', 'hosted_pro'] as const)('%s: the jobs are in the list with their dates and stages', async (tier) => {
    const u = await user(tier)
    expect(await results(u, [job(1), job(2, { stage: 'closed', url: '', appliedAt: '2026-09-01T12:00:00.000Z' })])).toEqual(['added', 'added'])
    expect((await page(u)).applications).toEqual([
      expect.objectContaining({ title: 'Office Manager 1', company: 'Harbor & Pine', url: 'https://jobs.lever.co/harborpine/1', stage: 'applied', stageChangedAt: null }),
      expect.objectContaining({ title: 'Office Manager 2', url: '', stage: 'closed', stageChangedAt: null, createdAt: expect.stringMatching(/^2026-09-01T12:00/) }),
    ])
  })

  it('the same import twice adds nothing the second time', async () => {
    const u = await user()
    const jobs = [job(1), job(2, { url: '' }), job(3, { url: '', appliedAt: undefined })]
    expect(await results(u, jobs)).toEqual(['added', 'added', 'added'])
    expect(await results(u, jobs)).toEqual(['existing', 'existing', 'existing'])
    expect(await total(u)).toBe(3)
  })

  it('a job deleted from the list can be imported again', async () => {
    const u = await user()
    const jobs = [job(1), job(2, { url: '' })]
    expect(await results(u, jobs)).toEqual(['added', 'added'])
    const { data } = await admin.from('job_applications').select('id').eq('user_id', u.id)
    for (const { id } of data!) expect((await callFunction('applications', { method: 'DELETE', token: u.token, query: { id } })).status).toBe(200)
    expect(await total(u)).toBe(0)
    expect(await results(u, jobs)).toEqual(['added', 'added'])
  })

  it('the same import twice at the same moment leaves one of each job, with and without links', async () => {
    const u = await user()
    const jobs = [...many(40), ...many(40, 100).map((j) => ({ ...j, url: '' }))]
    const both = await Promise.all([results(u, jobs), results(u, jobs)])
    expect(tally(both.flat())).toEqual({ added: 80, existing: 80 })
    expect(await total(u)).toBe(80)
  })

  it('an import and Add a job at the same moment leave one row', async () => {
    const u = await user()
    const [listed] = await Promise.all([results(u, many(30)), callFunction('applications', { token: u.token, query: { add: '1' }, body: job(29) })])
    expect(listed).toHaveLength(30)
    expect(await total(u)).toBe(30)
  })

  it.each([
    ['the same link', job(1), job(1, { title: 'Office lead' })],
    ["the posting's application form", job(1), job(2, { url: 'https://jobs.lever.co/harborpine/1/apply?utm_source=board' })],
    ['a LinkedIn search page and the job page', job(1, { url: 'https://www.linkedin.com/jobs/search/?currentJobId=4100000001' }), job(2, { url: 'https://www.linkedin.com/jobs/view/4100000001/' })],
    ['the same title and company with no link', job(1, { url: '' }), job(1, { url: '' })],
  ])('matches %s, in the list and inside one import, the way Add a job does', async (_, first, second) => {
    const [inList, inImport] = [await user(), await user()]
    expect((await callFunction('applications', { token: inList.token, query: { add: '1' }, body: first })).status).toBe(200)
    expect((await callFunction('applications', { token: inList.token, query: { add: '1' }, body: second })).status).toBe(409)
    expect(await results(inList, [second])).toEqual(['existing'])
    expect(await results(inImport, [first, second])).toEqual(['added', 'repeat'])
  })

  it('one title at one company with a link and without is two jobs, the way Add a job counts them', async () => {
    const u = await user()
    expect(await results(u, [job(1), job(1, { url: '' })])).toEqual(['added', 'added'])
  })

  it('a bad row says why and the rest are still added', async () => {
    const u = await user()
    expect(await results(u, [
      job(1, { url: 'javascript:alert(1)' }),
      job(2, { url: 'data:text/html,hi' }),
      job(3, { url: `https://jobs.lever.co/${'a'.repeat(2_048)}` }),
      job(4, { appliedAt: new Date(Date.now() + 86_400_000).toISOString() }),
      job(5, { appliedAt: 'yesterday' }),
      job(6, { stage: 'saved' }),
      job(7, { title: ' ' }),
      job(8, { company: undefined }),
      job(9, { title: 'a'.repeat(201) }),
      job(10, { title: 'Office\u0000Manager' }),
      null,
      job(11),
    ])).toEqual([
      'Invalid link', 'Invalid link', 'Invalid link', 'Invalid date', 'Invalid date', 'Invalid stage',
      'Invalid title or company', 'Invalid title or company', 'Invalid title or company', 'Invalid title or company', 'Invalid request body', 'added',
    ])
    expect((await page(u)).applications.map((a) => a.title)).toEqual(['Office Manager 11'])
  })

  it.each([
    ['501 jobs', many(501)],
    ['no jobs', []],
    ['something that is not a list', { 0: job(1) }],
    ['a request over the size limit', [job(1, { extra: 'a'.repeat(2_100_000) })]],
  ])('refuses %s and adds nothing', async (_, jobs) => {
    const u = await user()
    expect((await send(u, jobs)).status).toBe(400)
    expect(await total(u)).toBe(0)
  })

  it('500 jobs go in one request well inside the website\'s 10 seconds, and paging finds every one', async () => {
    const u = await user()
    const long = many(500).map((j, i) => ({ ...j, title: 'é'.repeat(200), company: 'é'.repeat(200), url: `${j.url}?q=${'a'.repeat(1_990)}`, ...(i % 2 && { appliedAt: undefined }) }))
    const started = Date.now()
    expect(tally(await results(u, long))).toEqual({ added: 500 })
    const took = Date.now() - started
    console.log(`500 jobs, ${Math.round(JSON.stringify(long).length / 1000)} KB: ${took} ms`)
    expect(took).toBeLessThan(5_000)

    const urls = new Set<string>()
    let before: string | undefined
    for (let n = 0; n < 10; n++) {
      const { applications, hasMore } = await page(u, before ? { before } : {})
      for (const a of applications) urls.add(a.url)
      if (!hasMore) break
      before = applications.at(-1)!.createdAt
    }
    expect(urls.size).toBe(500)
  })

  it('an account can import 500 jobs a day, apart from the 100 it can add by hand, and skipped jobs cost nothing', async () => {
    const [u, other] = [await user(), await user()]
    expect(tally(await results(u, many(400)))).toEqual({ added: 400 })
    expect(tally(await results(u, many(400)))).toEqual({ existing: 400 })
    expect(tally(await results(u, many(150, 400)))).toEqual({ added: 100, limit: 50 })
    expect(await results(u, [job(0), job(999)])).toEqual(['existing', 'limit'])
    expect((await callFunction('applications', { token: u.token, query: { add: '1' }, body: job(999) })).status).toBe(200)
    expect(await results(other, [job(1)])).toEqual(['added'])
  })

  it('two imports at once share the day\'s 500', async () => {
    const u = await user()
    const both = await Promise.all([results(u, many(300)), results(u, many(300, 1_000))])
    expect(tally(both.flat())).toEqual({ added: 500, limit: 100 })
    expect(await total(u)).toBe(500)
  })

  it("nobody can import into another account, and someone else's copy doesn't count", async () => {
    const [mine, theirs] = [await user(), await user()]
    await results(theirs, [job(1), job(2, { url: '' })])
    expect(await results(mine, [job(1, { title: 'Mine', user_id: theirs.id, userId: theirs.id }), job(2, { url: '' })])).toEqual(['added', 'added'])
    expect((await page(theirs)).applications.map((a) => a.title).sort()).toEqual(['Office Manager 1', 'Office Manager 2'])
    expect((await page(mine)).applications.map((a) => a.title).sort()).toEqual(['Mine', 'Office Manager 2'])
    expect((await callFunction('applications', { query: { import: '1' }, body: { jobs: [job(1)] } })).status).toBe(401)
  })
})
