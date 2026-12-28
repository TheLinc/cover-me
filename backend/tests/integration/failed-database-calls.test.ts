import { createHash, randomUUID } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { admin, callFunction, createUser, deleteUser, JOB, mockClaude, mockSentry, mockStripe, RESUME_TEXT, type TestUser, uploadResume, whileDenied, whileSql } from './helpers'

const A = 'a'.repeat(64)
const B = 'b'.repeat(64)
const uploadFile = (user: TestUser, hash: string) =>
  callFunction('resume', { token: user.token, query: { file: '1' }, body: { hash, docx: Buffer.from(hash).toString('base64') } })
const storedHashes = async (user: TestUser) =>
  ((await admin.from('resume_files').select('hash').eq('user_id', user.id)).data ?? []).map((r) => r.hash).sort()
const reported = (fn: string, where: string) => vi.waitFor(async () => {
  const reports = (await mockSentry.reports()).filter((r) => r.event.tags.edge_function === fn)
  expect(reports.map((r) => r.event.exception.values[0].value)).toContainEqual(expect.stringContaining(where))
}, { timeout: 5_000, interval: 100 })

describe('a failed database read', () => {
  let user: TestUser | undefined

  beforeEach(() => mockClaude.reset())
  afterEach(async () => {
    await deleteUser(user)
    user = undefined
  })

  it("deletes none of a Pro account's saved Word files", async () => {
    user = await createUser('hosted_pro')
    await uploadResume(user)
    expect((await uploadFile(user, A)).status).toBe(200)
    expect((await callFunction('tailor', { token: user.token, body: { job: JOB, layout: 'yours', sourceHash: A } })).status).toBe(200)

    const res = await whileDenied('select', 'tailored_resumes', () => uploadFile(user!, B))

    expect(res.status).toBe(200)
    expect(await storedHashes(user)).toEqual([A, B])
    await reported('resume', 'Used Word files read')
  })

  it('starts no second Stripe customer or checkout', async () => {
    user = await createUser()
    expect((await admin.from('users').update({ stripe_customer_id: 'cus_existing' }).eq('id', user.id)).error).toBeNull()

    const res = await whileDenied('select', 'users', () => callFunction('billing', { token: user!.token, body: { action: 'checkout' } }))

    expect(res.status).toBe(500)
    expect((await mockStripe.calls()).map((c) => c.path)).toEqual([])
    const { data } = await admin.from('users').select('stripe_customer_id').eq('id', user.id).single()
    expect(data?.stripe_customer_id).toBe('cus_existing')
    await reported('billing', 'Account read')
  })

  it.each([
    ['saving a Word file', 'resumes', (u: TestUser) => uploadFile(u, A)],
    ['re-reading the resume file', 'resumes', (u: TestUser) => callFunction('resume', {
      token: u.token,
      body: { text: 'Other text', reread: true, baseTextHash: createHash('sha256').update(RESUME_TEXT).digest('hex') },
    })],
    ['saving the section order', 'resumes', (u: TestUser) => callFunction('resume', { method: 'PATCH', token: u.token, body: { sectionOrder: [] } })],
    ['opening a Word file', 'resume_files', (u: TestUser) => callFunction('applications', { token: u.token, query: { file: A } })],
    ['opening an application', 'resume_files', async (u: TestUser) => {
      const { data } = await admin.from('job_applications').insert({ user_id: u.id, company: 'Acme' }).select('id').single()
      return callFunction('applications', { token: u.token, query: { detail: data!.id } })
    }],
    ['choosing emails at sign-up', 'users', (u: TestUser) => callFunction('email-preferences', { method: 'PATCH', token: u.token, body: { product_updates: true, source: 'signup' } })],
  ])('answers 500 to %s', async (_, table, send) => {
    user = await createUser('hosted_pro')
    await uploadResume(user)
    expect((await whileDenied('select', table, () => send(user!))).status).toBe(500)
  })
})

describe('a failed database write', () => {
  let user: TestUser | undefined

  beforeEach(() => mockClaude.reset())
  afterEach(async () => {
    await deleteUser(user)
    user = undefined
  })

  it("leaves a Pro account's unused Word files and reports it", async () => {
    user = await createUser('hosted_pro')
    await uploadResume(user)
    expect((await uploadFile(user, A)).status).toBe(200)

    const res = await whileDenied('delete', 'resume_files', () => uploadFile(user!, B))

    expect(res.status).toBe(200)
    expect(await storedHashes(user)).toEqual([A, B])
    await reported('resume', 'Unused Word files delete')
  })

  it("keeps a saved job's old logo and reports it", async () => {
    user = await createUser()
    await uploadResume(user)
    const generate = async (logo: string) =>
      expect(await (await callFunction('generate', { token: user!.token, body: { job: { ...JOB, logo } } })).json()).toHaveProperty('letter')
    await generate('https://images.example.com/old.png')

    await whileDenied('update', 'job_applications', () => generate('https://images.example.com/new.png'))

    const { data } = await admin.from('job_applications').select('logo').eq('user_id', user.id).single()
    expect(data?.logo).toBe('https://images.example.com/old.png')
    await reported('generate', 'Job application logo')
  })

  it('reports a gift link that stays used after its checkout failed', async () => {
    user = await createUser()
    const code = `test-${randomUUID()}`
    expect((await admin.from('trial_codes').insert({ code, note: 'test batch', expires_at: new Date(Date.now() + 86_400_000).toISOString() })).error).toBeNull()
    await mockStripe.setState({ subscriptionError: { status: 500, code: 'api_error' } })

    try {
      const res = await whileSql(
        `alter table public.trial_codes add constraint test_release_fails check (redeemed_by is not null or code <> '${code}') not valid`,
        'alter table public.trial_codes drop constraint test_release_fails',
        () => callFunction('billing', { token: user!.token, body: { action: 'redeem', code } }),
      )

      expect(res.status).toBe(502)
      const { data } = await admin.from('trial_codes').select('redeemed_by').eq('code', code).single()
      expect(data?.redeemed_by).toBe(user.id)
      await reported('billing', 'Gift link release')
    } finally {
      await admin.from('trial_codes').delete().eq('code', code)
    }
  })
})
