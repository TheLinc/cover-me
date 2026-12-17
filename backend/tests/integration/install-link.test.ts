import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { admin, callFunction, createUser, deleteUser, mockClaude, mockResend, type TestUser, unsubscribeToken } from './helpers'

const post = (user: TestUser, again: boolean) =>
  callFunction('install-link', { method: 'POST', token: user.token, body: { again } })
const sentTo = async (email: string) => (await mockResend.sent()).filter((e) => e.body.to.includes(email))
const HOUR = 60 * 60_000

describe('install-link', () => {
  let user: TestUser
  beforeEach(async () => {
    await mockClaude.reset()
    user = await createUser()
  })
  afterEach(() => deleteUser(user))

  it('needs a signed-in user', async () => {
    expect((await callFunction('install-link', { method: 'POST', body: { again: false } })).status).toBe(401)
  })

  it('emails the steps and a working unsubscribe link to the account', async () => {
    const res = await post(user, false)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ emailed: true, left: 3 })

    const [email, ...rest] = await sentTo(user.email)
    expect(rest).toEqual([])
    expect(email.body.subject).toBe('Your link to install Cover Me')
    const token = encodeURIComponent(unsubscribeToken(user.id))
    for (const body of [email.body.text, email.body.html!]) {
      const steps = ['Cover Me to Chrome', 'Click the Cover Me icon', 'Sign in', 'Resume tab', 'Open a job posting', 'press Tailor'].map((s) => body.indexOf(s))
      expect(steps, body).not.toContain(-1)
      expect(steps).toEqual([...steps].sort((a, b) => a - b))
      expect(body).toContain(`http://localhost:3000/unsubscribe?token=${token}`)
      expect(body).not.toContain('Settings')
    }
    expect(email.body.text).toContain('http://localhost:3000/install?utm_source=email&utm_medium=install')
    expect(email.body).toMatchObject({ from: 'Cover Me <support@cover-me.dev>', reply_to: 'support@cover-me.dev' })
    expect(email.body.html).toContain('href="http://localhost:3000/install?utm_source=email&amp;utm_medium=install"')
    expect(email.body.html).toContain('src="http://localhost:3000/email/chrome-white.png"')
    expect(email.body.html).toMatch(/<img src="http:\/\/localhost:3000\/email\/computer-scene.png"[^>]+alt="A phone sending/)
    expect(email.body.html).toMatch(/<img src="http:\/\/localhost:3000\/email\/tailored-resume.png"[^>]+alt="Alex Rivera&#39;s resume[^"]+growing qualified leads 38%/)
    expect(email.body.text).toContain('- Owned campaign strategy for email and social, growing qualified leads 38%')
    expect(email.body.headers!['List-Unsubscribe']).toContain(token)
  })

  it('promises no free generations, since the account may be on Pro or a gift trial', async () => {
    await admin.from('users').update({ tier: 'hosted_pro' }).eq('id', user.id)
    await post(user, false)
    const [email] = await sentTo(user.email)
    expect(email.body.text).toContain('Tailoring takes about 30 seconds.')
    for (const body of [email.body.text, email.body.html!]) expect(body).not.toContain('free')
  })

  it('sends once by itself, however often the dashboard asks', async () => {
    const replies = await Promise.all([post(user, false), post(user, false), post(user, false)])
    expect(replies.map((r) => r.status)).toEqual([200, 200, 200])
    await post(user, false)
    expect(await sentTo(user.email)).toHaveLength(1)
  })

  it('sends again three times when asked, then stops', async () => {
    await post(user, false)
    for (const left of [2, 1, 0]) expect(await (await post(user, true)).json()).toEqual({ emailed: true, left })
    const refused = await post(user, true)
    expect(refused.status).toBe(429)
    expect(await refused.json()).toEqual({ error: "That's the most we can send.", left: 0 })
    expect(await sentTo(user.email)).toHaveLength(4)
  })

  it('never goes over the limit when the button is pressed at once on two phones', async () => {
    await Promise.all(Array.from({ length: 8 }, () => post(user, true)))
    expect((await sentTo(user.email)).length).toBeLessThanOrEqual(4)
  })

  it('sends nothing by itself to an account older than a day, but does when asked', async () => {
    await admin.from('users').update({ created_at: new Date(Date.now() - 25 * HOUR).toISOString() }).eq('id', user.id)
    expect(await (await post(user, false)).json()).toEqual({ emailed: false, left: 4 })
    expect(await sentTo(user.email)).toEqual([])
    expect(await (await post(user, true)).json()).toEqual({ emailed: true, left: 3 })
  })

  it('sends nothing to someone who unsubscribed, and says why when asked', async () => {
    await admin.from('users').update({ email_unsubscribed_at: new Date().toISOString() }).eq('id', user.id)
    expect(await (await post(user, false)).json()).toMatchObject({ emailed: false })
    const asked = await post(user, true)
    expect(asked.status).toBe(409)
    expect((await asked.json()).error).toContain('unsubscribed')
    expect(await sentTo(user.email)).toEqual([])
  })

  it('gives the send back when Resend refuses it, and keeps it when Resend does not answer', async () => {
    await mockResend.failNext(500)
    expect((await post(user, false)).status).toBe(502)
    expect(await (await post(user, false)).json()).toEqual({ emailed: true, left: 3 })
    expect(await sentTo(user.email)).toHaveLength(1)

    await mockResend.dropNext()
    expect((await post(user, true)).status).toBe(502)
    expect(await (await post(user, true)).json()).toEqual({ emailed: true, left: 1 })
  })
})
