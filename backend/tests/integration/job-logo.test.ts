import { randomUUID } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { callFunction, createUser, deleteUser, JOB, mockClaude, type TestUser, uploadResume } from './helpers'

const LOGO = 'https://images.example.com/acme/logo.png'

describe("the employer's logo on a saved job", () => {
  const users: TestUser[] = []
  beforeEach(() => mockClaude.reset())
  afterEach(async () => { for (const u of users.splice(0)) await deleteUser(u) })
  async function user(tier: 'hosted_free' | 'hosted_pro' = 'hosted_free') {
    const u = await createUser(tier)
    users.push(u)
    return u
  }

  // The 200 goes out before the letter is written; the body ends once the job is saved (#649).
  const generate = async (u: TestUser, logo: unknown) =>
    expect(await (await callFunction('generate', { token: u.token, body: { job: { ...JOB, logo } } })).json()).toHaveProperty('letter')
  const summaries = async (u: TestUser) =>
    (await (await callFunction('applications', { token: u.token, query: { summary: '1' } })).json()).applications as { logo?: string }[]

  it('generating a letter keeps the logo, and the dashboard summary returns it', async () => {
    const u = await user()
    await uploadResume(u)
    await generate(u, LOGO)
    expect((await summaries(u)).map((a) => a.logo)).toEqual([LOGO])
  })

  // Signed-in LinkedIn logo addresses expire within weeks (#427).
  it('generating again for the same posting replaces the logo with the fresh one', async () => {
    const u = await user()
    await uploadResume(u)
    await generate(u, LOGO)
    await generate(u, `${LOGO}?e=2`)
    expect((await summaries(u)).map((a) => a.logo)).toEqual([`${LOGO}?e=2`])
  })

  it("syncing an older letter from another browser keeps the newer logo (#427)", async () => {
    const u = await user('hosted_pro')
    await uploadResume(u)
    await generate(u, `${LOGO}?fresh`)
    const old = { id: randomUUID(), job: { ...JOB, logo: `${LOGO}?expired` }, letter: 'Dear Acme Team', createdAt: new Date(Date.now() - 30 * 86_400_000).toISOString() }
    expect((await callFunction('applications', { token: u.token, body: { letters: [old], tailored: [] } })).status).toBe(200)
    expect((await summaries(u)).map((a) => a.logo)).toEqual([`${LOGO}?fresh`])
  })

  it('syncing a letter fills in the logo of a job saved without one (#427)', async () => {
    const u = await user('hosted_pro')
    await uploadResume(u)
    await generate(u, undefined)
    const synced = { id: randomUUID(), job: { ...JOB, logo: LOGO }, letter: 'Dear Acme Team', createdAt: new Date(Date.now() - 86_400_000).toISOString() }
    expect((await callFunction('applications', { token: u.token, body: { letters: [synced], tailored: [] } })).status).toBe(200)
    expect((await summaries(u)).map((a) => a.logo)).toEqual([LOGO])
  })

  it.each([
    ['an http address', 'http://images.example.com/logo.png'],
    ['a script', 'javascript:alert(1)'],
    ['an address over 2,048 characters', `${LOGO}?${'x'.repeat(2048)}`],
    ['something other than text', { url: LOGO }],
  ])('keeps no logo for %s', async (_, logo) => {
    const u = await user()
    await uploadResume(u)
    await generate(u, logo)
    const apps = await summaries(u)
    expect(apps).toHaveLength(1)
    expect(apps[0].logo).toBeUndefined()
  })

  it("a Pro account's saved letter and its uploaded history keep the logo, and its history returns it", async () => {
    const u = await user('hosted_pro')
    const save = await callFunction('letters', { token: u.token, body: { id: randomUUID(), job: { ...JOB, logo: LOGO }, letter: 'Dear Acme Team', createdAt: new Date().toISOString() } })
    expect(save.status).toBe(200)
    const other = { title: 'Office Manager', company: 'Harbor & Pine', url: 'https://jobs.example.com/harbor/7', logo: `${LOGO}?harbor` }
    const upload = await callFunction('applications', { token: u.token, body: { letters: [{ id: randomUUID(), job: other, letter: 'Dear Harbor & Pine', createdAt: new Date().toISOString() }], tailored: [] } })
    expect(upload.status).toBe(200)

    const full = (await (await callFunction('applications', { token: u.token })).json()).applications as { url: string; logo?: string }[]
    expect(Object.fromEntries(full.map((a) => [a.url, a.logo]))).toEqual({ [JOB.url]: LOGO, [other.url]: other.logo })
  })
})
