import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { admin, callFunction, createUser, deleteUser, JOB, mockClaude, mockSentry, mockStripe, type TestUser, uploadResume, whileReadFails } from './helpers'

const A = 'a'.repeat(64)
const B = 'b'.repeat(64)
const uploadFile = (user: TestUser, hash: string) =>
  callFunction('resume', { token: user.token, query: { file: '1' }, body: { hash, docx: Buffer.from(hash).toString('base64') } })
const storedHashes = async (user: TestUser) =>
  ((await admin.from('resume_files').select('hash').eq('user_id', user.id)).data ?? []).map((r) => r.hash).sort()
const reported = (fn: string, where: string) => vi.waitFor(async () => {
  const reports = (await mockSentry.reports()).filter((r) => r.event.tags.function === fn)
  expect(reports.map((r) => r.event.exception.values[0].value)).toContainEqual(expect.stringContaining(where))
}, { timeout: 5_000, interval: 100 })

// A failed read used to look the same as "no rows" (#624).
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
    await callFunction('tailor', { token: user.token, body: { job: JOB, layout: 'yours', sourceHash: A } })

    const res = await whileReadFails('tailored_resumes', () => uploadFile(user!, B))

    expect(res.status).toBe(200)
    expect(await storedHashes(user)).toEqual([A, B])
    await reported('resume', 'Used Word files read')
  })

  it('starts no second Stripe customer or checkout', async () => {
    user = await createUser()
    await admin.from('users').update({ stripe_customer_id: 'cus_existing' }).eq('id', user.id)

    const res = await whileReadFails('users', () => callFunction('billing', { token: user!.token, body: { action: 'checkout' } }))

    expect(res.status).toBe(500)
    expect((await mockStripe.calls()).map((c) => c.path)).toEqual([])
    const { data } = await admin.from('users').select('stripe_customer_id').eq('id', user.id).single()
    expect(data?.stripe_customer_id).toBe('cus_existing')
    await reported('billing', 'Account read')
  })
})
