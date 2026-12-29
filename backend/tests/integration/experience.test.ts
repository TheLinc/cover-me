import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MOCK_PARSED_RESUME } from '../mock-anthropic'
import { admin, cacheParsedResume, callFunction, createUser, deleteUser, type TestUser, uploadResume, whileDenied } from './helpers'

const pine = { company: 'Harbor & Pine', title: 'Office Manager', did: 'Ran weekly invoicing for 40 clients' }

describe('experience (#680)', () => {
  let user: TestUser

  beforeEach(async () => { user = await createUser() })
  afterEach(() => deleteUser(user))

  const call = (body: unknown) => callFunction('experience', { token: user.token, body })
  const load = (query?: Record<string, string>) => callFunction('experience', { token: user.token, query })

  it('is empty before anything is saved', async () => {
    expect(await (await load()).json()).toEqual({ answers: [], asked: [] })
  })

  it('saves an answer for a free account, encrypted', async () => {
    const res = await call({ type: 'answer', skill: 'QuickBooks', have: true, job: pine })
    const saved = { answers: [{ skill: 'QuickBooks', have: true, jobs: [pine] }], asked: [] }
    expect([res.status, await res.json()]).toEqual([200, saved])
    expect(await (await load()).json()).toEqual(saved)
    const { data } = await admin.from('experience').select('*').eq('user_id', user.id).single()
    expect(data?.data_encrypted).toBeTruthy()
    expect(JSON.stringify(data)).not.toMatch(/QuickBooks|Harbor|invoicing/)
  })

  it('keeps every answer sent at the same moment, on the first save and later ones', async () => {
    for (const group of [['A', 'B', 'C', 'D'], ['E', 'F', 'G', 'H']]) {
      const res = await Promise.all(group.map((skill) => call({ type: 'answer', skill, have: true })))
      expect(res.map((r) => r.status)).toEqual([200, 200, 200, 200])
    }
    expect((await (await load()).json()).answers.map((a: { skill: string }) => a.skill).sort()).toEqual([...'ABCDEFGH'])
  })

  it('never overwrites a record it cannot read', async () => {
    await call({ type: 'answer', skill: 'SAP', have: false })
    await admin.from('experience').update({ data_encrypted: 'AAAA' }).eq('user_id', user.id)
    expect((await load()).status).toBe(500)
    expect((await call({ type: 'answer', skill: 'Excel', have: true })).status).toBe(500)
    const { data } = await admin.from('experience').select('data_encrypted').eq('user_id', user.id).single()
    expect(data?.data_encrypted).toBe('AAAA')
  })

  it('answers 500, not an empty list, when the read fails', async () => {
    await call({ type: 'answer', skill: 'SAP', have: true })
    const [read, write] = await whileDenied('select', 'experience', async () => [await load(), await call({ type: 'answer', skill: 'Excel', have: true })])
    expect([read.status, write.status]).toEqual([500, 500])
    expect((await (await load()).json()).answers).toHaveLength(1)
  })

  it('dates the first repeated skill and the first answer to one, once', async () => {
    const dates = async () => (await admin.from('experience').select('first_asked_at, first_answered_at').eq('user_id', user.id).single()).data
    await call({ type: 'answer', skill: 'Gusto', have: true })
    expect(await dates()).toEqual({ first_asked_at: null, first_answered_at: null })
    await call({ type: 'asked', skills: ['Excel', 'SAP'] })
    await call({ type: 'answer', skill: 'Excel', have: true })
    const first = await dates()
    expect(first?.first_asked_at && first.first_answered_at).toBeTruthy()
    await call({ type: 'answer', skill: 'SAP', have: false })
    expect(await dates()).toEqual(first)
  })

  it('lists the jobs on the saved resume only when asked', async () => {
    await uploadResume(user)
    await cacheParsedResume(user.id, MOCK_PARSED_RESUME)
    expect(await (await load()).json()).not.toHaveProperty('jobs')
    const { jobs, unread } = await (await load({ jobs: '1' })).json()
    expect(jobs.map((j: { company: string }) => j.company)).toEqual(MOCK_PARSED_RESUME.experience.map((e) => e.company))
    expect(unread).toBe(0)
  })

  it('counts a resume it cannot read and still answers', async () => {
    await uploadResume(user)
    await admin.from('resumes').update({ structured_encrypted: 'AAAA' }).eq('user_id', user.id)
    expect(await (await load({ jobs: '1' })).json()).toMatchObject({ jobs: [], unread: 1 })
  })

  it('says when the list is full', async () => {
    for (let i = 0; i < 10; i++) expect((await call({ type: 'answer', skill: 'Excel', have: true, job: { ...pine, company: `Employer ${i}` } })).status).toBe(200)
    const res = await call({ type: 'answer', skill: 'Excel', have: true, job: pine })
    expect([res.status, (await res.json()).code]).toEqual([409, 'FULL'])
  })

  it('refuses a bad change, a huge one and a signed-out call', async () => {
    expect((await call({ type: 'answer', skill: '' })).status).toBe(400)
    expect((await callFunction('experience', { token: user.token, method: 'POST', rawBody: new TextEncoder().encode('{') })).status).toBe(400)
    expect((await call({ type: 'asked', skills: ['x'.repeat(1_000_001)] })).status).toBe(413)
    expect((await callFunction('experience')).status).toBe(401)
  })

  it("never returns another account's answers", async () => {
    await call({ type: 'answer', skill: 'QuickBooks', have: true })
    const other = await createUser()
    try {
      expect(await (await callFunction('experience', { token: other.token })).json()).toEqual({ answers: [], asked: [] })
    } finally {
      await deleteUser(other)
    }
  })
})
