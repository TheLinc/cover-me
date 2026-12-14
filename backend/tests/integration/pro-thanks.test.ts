import { randomUUID } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { admin, callFunction, createUser, deleteUser, mockClaude, mockResend, mockStripe, type SentEmail, type TestUser } from './helpers'

let nextIp = 1
const freshIp = () => `203.0.113.${nextIp++ % 250}`
const thank = (sessionId: unknown, ip = freshIp()) => callFunction('pro-thanks', { body: { session_id: sessionId }, headers: { 'cf-connecting-ip': ip } })

async function sentTo(email: string): Promise<SentEmail[]> {
  return (await mockResend.sent()).filter((e) => e.body.to.includes(email))
}

describe('pro-thanks', () => {
  const users: TestUser[] = []
  const codes: string[] = []

  async function checkout(user: TestUser, { status = 'complete', metadata = {} as Record<string, string> } = {}) {
    const id = `cs_test_${randomUUID().replaceAll('-', '')}`
    await mockStripe.setState({ sessions: { [id]: { status, metadata: { supabase_user_id: user.id, ...metadata } } } })
    return id
  }

  async function newUser() {
    const user = await createUser()
    users.push(user)
    return user
  }

  beforeEach(async () => {
    await mockClaude.reset()
  })
  afterEach(async () => {
    await admin.from('trial_codes').delete().in('code', codes.splice(0))
    for (const u of users.splice(0)) await deleteUser(u)
  })

  it('thanks a new subscriber once, and only for a real completed checkout', async () => {
    const user = await newUser()
    const session = await checkout(user)

    await step('A completed checkout gets one email from the developer, with the plan limits and a plain-text part', async () => {
      expect((await thank(session)).status).toBe(200)
      const [email, ...rest] = await sentTo(user.email)
      expect(rest).toEqual([])
      expect(email.authorization).toBe('Bearer re_mock')
      expect(email.body).toMatchObject({
        from: 'Lincoln from Cover Me <lincoln@cover-me.dev>',
        reply_to: 'lincoln@cover-me.dev',
        subject: 'Thanks for upgrading to Cover Me Pro',
      })
      expect(email.body.text).toBe(`Hi,

Thanks for upgrading. I'm Lincoln, I build Cover Me, and replies to this email come straight to me.

Here's what Pro gives you:

- Up to 25 letters or tailored resumes a day, instead of 5 a week
- Up to 50 answers a day to application questions
- Every letter and resume saved in History on your dashboard, on any computer

To change your plan, update your card or cancel, go to Settings: http://localhost:3000/dashboard/settings

One question if you have a minute: what kind of job are you applying for? It helps me decide what to fix and build next. If anything breaks or looks wrong, reply here.

Lincoln
`)
      expect(email.body.html).toContain('<li>Up to 25 letters or tailored resumes a day, instead of 5 a week</li>')
      expect(email.body.html).toContain('<a href="http://localhost:3000/dashboard/settings">')
      expect(email.body.html).not.toMatch(/<img|<table/)
    })

    await step('The same checkout event again sends nothing', async () => {
      expect((await thank(session)).status).toBe(200)
      expect(await sentTo(user.email)).toHaveLength(1)
    })

    await step('A second checkout by the same user sends nothing', async () => {
      expect((await thank(await checkout(user))).status).toBe(200)
      expect(await sentTo(user.email)).toHaveLength(1)
    })
  })

  it('thanks an upgrade from a gift trial, but not the gift trial alone', async () => {
    const user = await newUser()

    await step('Redeeming a gift trial sends nothing', async () => {
      const code = `test-${randomUUID()}`
      codes.push(code)
      const { error } = await admin.from('trial_codes').insert({ code, note: 'test batch', expires_at: new Date(Date.now() + 86_400_000).toISOString() })
      if (error) throw new Error(`insert code failed: ${error.message}`)
      expect((await callFunction('billing', { token: user.token, body: { action: 'redeem', code } })).status).toBe(200)
      expect(await sentTo(user.email)).toEqual([])
    })

    await step('Upgrading from the gift trial sends the email', async () => {
      const session = await checkout(user, { metadata: { gift_trial_subscription: 'sub_gift' } })
      expect((await thank(session)).status).toBe(200)
      const [email] = await sentTo(user.email)
      expect(email.body.subject).toBe('Thanks for upgrading to Cover Me Pro')
    })
  })

  it('sends nothing for a checkout that is not complete or that Stripe does not know', async () => {
    const user = await newUser()
    expect((await thank(await checkout(user, { status: 'open' }))).status).toBe(200)
    expect((await thank('cs_test_unknown')).status).toBe(200)
    expect((await thank('not a session')).status).toBe(400)
    expect((await thank(undefined)).status).toBe(400)
    expect(await sentTo(user.email)).toEqual([])
    const { data } = await admin.from('users').select('pro_thanks_sent_at').eq('id', user.id).single()
    expect(data?.pro_thanks_sent_at).toBeNull()
  })

  it('refuses a caller over the IP limit before asking Stripe', async () => {
    // The limit counts per calendar minute, so all 11 calls must land in one (#26).
    const left = 60_000 - (Date.now() % 60_000)
    if (left < 15_000) await new Promise((r) => setTimeout(r, left + 500))
    const ip = freshIp()
    for (let i = 0; i < 10; i++) expect((await thank('cs_test_unknown', ip)).status).toBe(200)
    const before = (await mockStripe.calls()).length
    expect((await thank('cs_test_unknown', ip)).status).toBe(429)
    expect((await mockStripe.calls()).length).toBe(before)
  })

  it('sends nothing more when Resend never answered, since the email may have gone out', async () => {
    const user = await newUser()
    const session = await checkout(user)
    await mockResend.dropNext()
    expect((await thank(session)).status).toBe(502)
    expect((await thank(session)).status).toBe(200)
    expect(await sentTo(user.email)).toEqual([])
  })

  it('tries again on the next event when Resend refused the email', async () => {
    const user = await newUser()
    const session = await checkout(user)
    await mockResend.failNext(422)
    expect((await thank(session)).status).toBe(502)
    expect(await sentTo(user.email)).toEqual([])

    expect((await thank(session)).status).toBe(200)
    expect(await sentTo(user.email)).toHaveLength(1)
  })
})

async function step(name: string, run: () => Promise<void>) {
  try {
    await run()
  } catch (err) {
    if (err instanceof Error) err.message = `${name}: ${err.message}`
    throw err
  }
}
