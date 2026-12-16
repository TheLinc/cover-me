import { randomUUID } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  admin, callFunction, createUser, deleteUser, JOB, mockClaude, mockPosthog, quotaUsedToday, setQuotaUsedToday, setUsage, type TestUser, uploadResume,
} from './helpers'
import { MOCK_THINKING } from '../mock-anthropic'

describe('generate', () => {
  let user: TestUser | undefined

  beforeEach(() => mockClaude.reset())
  afterEach(async () => {
    await deleteUser(user)
    user = undefined
  })

  it('returns a letter and charges one generation', async () => {
    user = await createUser()
    await uploadResume(user)

    const res = await callFunction('generate', { token: user.token, body: { job: JOB } })
    expect(res.status).toBe(200)
    const { letter } = await res.json()
    expect(letter).toContain('Dear Acme Team')
    expect(await quotaUsedToday(user.id)).toBe(1)

    const [first] = await mockClaude.requests()
    expect(first.model).toMatch(/opus/)
    const [resume, posting] = first.messages[0].content as unknown as Array<{ text: string }>
    expect(resume.text).toContain('Built billing export pipeline')
    expect(posting.text).toContain(JOB.description)
  })

  // Write, check, then fix (the mock letter fails the lint), each sending the
  // resume and posting as the same two cached blocks first (#453).
  it('writes, checks and fixes the letter, with the resume and posting cached for the fix (#558)', async () => {
    user = await createUser()
    await uploadResume(user)
    const recent = ['At Initech I rebuilt the billing export pipeline in TypeScript.']
    const res = await callFunction('generate', { token: user.token, body: { job: JOB, recent } })
    expect((await res.json()).letter).toContain('Dear Acme Team')

    // The mock's fix hands back the draft, style breaks and all, so they get one more pass (#519),
    // and the detail question runs beside the check (#454).
    const requests = await mockClaude.requests()
    expect(requests).toHaveLength(5)
    const blocks = requests.map((r) => r.messages[0].content as unknown as Array<{ text: string; cache_control?: unknown }>)
    const prompts = blocks.map((b) => b[2].text)
    const isCheck = (t: string) => t.includes('Check the cover letter below')
    expect(blocks.map((b) => b.map((x) => !!x.cache_control))).toEqual(prompts.map((t) => (isCheck(t) ? [false, false, false] : [true, true, false])))
    for (const b of blocks) expect(b.slice(0, 2).map((x) => x.text)).toEqual(blocks[0].slice(0, 2).map((x) => x.text))
    expect(blocks[0][2].text).toContain(recent[0])
    expect(prompts.filter(isCheck)).toHaveLength(1)
    expect(prompts.filter((t) => t.includes("Find the posting's main requirement"))).toHaveLength(1)
    expect(prompts.filter((t) => t.includes('OTHER PROBLEMS'))).toHaveLength(2)
    expect(await quotaUsedToday(user.id)).toBe(1)
  })

  it('returns what the posting names that the resume and note leave out', async () => {
    user = await createUser()
    await uploadResume(user)

    const job = { ...JOB, description: `${JOB.description}\nRequirements:\nYou will run our deploys on AWS and our queues on Kafka.` }
    const res = await callFunction('generate', { token: user.token, body: { job, supplemental: 'I ran Kafka at Initech.' } })
    expect(await res.json()).toMatchObject({ thinResume: true, gaps: ['AWS'] })
  })

  describe('updating a letter with the answers under it (#454)', () => {
    const generate = async (u: TestUser) => (await callFunction('generate', { token: u.token, body: { job: JOB } })).json()
    const revise = (u: TestUser, token: string, letter: string, job = JOB) => callFunction('generate', {
      token: u.token,
      body: { job, supplemental: 'Getting (not held yet): ACLS, expected March 2027', revise: { token, letter, answers: ['Getting (not held yet): ACLS, expected March 2027', 'Why this job: I want to work closer to patients'] } },
    })

    it('sends an update token and a detail question with the letter', async () => {
      user = await createUser()
      await uploadResume(user)
      const body = await generate(user)
      expect(body.reviseToken).toMatch(/^[0-9a-f-]{36}$/)
      expect(body.detail).toEqual({ question: expect.stringContaining('What was the result?'), role: expect.any(String) })
    })

    it('edits the letter with the answers and uses no generation', async () => {
      user = await createUser()
      await uploadResume(user)
      const { letter, reviseToken } = await generate(user)
      await mockClaude.reset()
      const res = await revise(user, reviseToken, letter)
      expect(res.status).toBe(200)
      const revised = (await res.json()).letter as string
      expect(revised).not.toBe(letter)
      expect(revised).toContain('ACLS')
      expect(await quotaUsedToday(user.id)).toBe(1)

      const requests = await mockClaude.requests()
      expect(requests).toHaveLength(1)
      const prompt = (requests[0].messages[0].content as unknown as Array<{ text: string }>).map((b) => b.text).join('\n')
      expect(prompt).toContain(letter)
      expect(prompt).toContain('Why this job: I want to work closer to patients')

      const [event] = await mockPosthog.eventsFor('letter_revised', user.id)
      expect(event.properties).toMatchObject({ answered_gap: true, answered_detail: false, has_why_line: true })
    })

    it('rejects a made-up token, and a token used for another posting', async () => {
      user = await createUser()
      await uploadResume(user)
      const { letter, reviseToken } = await generate(user)
      expect((await revise(user, randomUUID(), letter)).status).toBe(403)
      expect((await revise(user, reviseToken, letter, { ...JOB, description: `${JOB.description} Also Rust.` })).status).toBe(403)
    })

    it('allows three updates per letter', async () => {
      user = await createUser()
      await uploadResume(user)
      const { letter, reviseToken } = await generate(user)
      for (let i = 0; i < 3; i++) expect((await revise(user, reviseToken, letter)).status).toBe(200)
      const res = await revise(user, reviseToken, letter)
      expect(res.status).toBe(429)
      expect((await res.json()).error).toMatch(/updated this letter 3 times/)
      expect(await quotaUsedToday(user.id)).toBe(1)
    })
  })

  // Every account's generation is tracked on the board; the letter itself
  // stays in the browser unless the account is Pro (#105).
  it("a free account's letter puts its job on the board once per posting link", async () => {
    user = await createUser()
    await uploadResume(user)

    for (let i = 0; i < 2; i++) {
      const res = await callFunction('generate', { token: user.token, body: { job: JOB } })
      expect((await res.json()).letter).toBeTruthy()
    }

    const res = await callFunction('applications', { token: user.token, query: { summary: '1' } })
    expect(res.status).toBe(200)
    const { applications } = await res.json()
    expect(applications).toHaveLength(1)
    expect(applications[0]).toMatchObject({ title: JOB.title, company: JOB.company, url: JOB.url, stage: 'applied', coverLetters: [] })
  })

  // A Pro letter: generate tracks the job, then the extension saves the letter
  // (letters function), which finds that same application by its link (#105).
  it("a Pro account's letter and its save make one application", async () => {
    user = await createUser('hosted_pro')
    await uploadResume(user)
    const { letter } = await (await callFunction('generate', { token: user.token, body: { job: JOB } })).json()
    const save = await callFunction('letters', { token: user.token, body: { id: randomUUID(), job: JOB, letter, createdAt: new Date().toISOString() } })
    expect(save.status).toBe(200)

    const { applications } = await (await callFunction('applications', { token: user.token, query: { summary: '1' } })).json()
    expect(applications).toHaveLength(1)
    expect(applications[0].coverLetters).toHaveLength(1)
  })

  // The extension's history reads the full list, which lists documents: a job
  // tracked while free, with none on the server, would show there as an empty
  // entry beside the browser's copy of the same letter (#105).
  it('the full list leaves out applications with no documents; the board keeps them', async () => {
    user = await createUser()
    await uploadResume(user)
    await (await callFunction('generate', { token: user.token, body: { job: JOB } })).json()
    await admin.from('users').update({ tier: 'hosted_pro' }).eq('id', user.id)

    const full = await (await callFunction('applications', { token: user.token })).json()
    expect(full.applications).toEqual([])
    const board = await (await callFunction('applications', { token: user.token, query: { summary: '1' } })).json()
    expect(board.applications).toHaveLength(1)
  })

  it('asks Opus 5.5 for the letter and Sonnet 5.5 for the check, with adaptive thinking and server-side fallback (#558)', async () => {
    user = await createUser()
    await uploadResume(user)
    await (await callFunction('generate', { token: user.token, body: { job: JOB } })).json()

    const [first, ...rest] = await mockClaude.requests()
    expect(first.model).toBe('claude-opus-5-5')
    // The detail question reads the write step's cache on Opus, and is a short lookup, so it thinks least (#454).
    const asks = (r: (typeof rest)[number], text: string) => JSON.stringify(r.messages).includes(text)
    const isDetail = (r: (typeof rest)[number]) => asks(r, "Find the posting's main requirement")
    expect(rest.map((r) => r.model)).toEqual(rest.map((r) => (asks(r, 'Check the cover letter below') ? 'claude-sonnet-5-5' : 'claude-opus-5-5')))
    expect(rest.map((r) => r.output_config)).toEqual(rest.map((r) => ({ effort: isDetail(r) ? 'low' : 'medium' })))
    expect(rest.filter(isDetail)).toHaveLength(1)
    // With thinking off, letters cited posting requirements the resume lacks in
    // 26 of 32 eval cases and read more like AI (#519). Thinking counts toward
    // max_tokens, so the limit must leave room for it (#1).
    expect(first.thinking).toEqual({ type: 'adaptive', display: 'summarized' })
    expect(first.stream).toBe(true)
    expect(first.output_config).toEqual({ effort: 'medium' })
    expect(first.max_tokens).toBeGreaterThanOrEqual(8000)
    expect(first.fallbacks).toBe('default')
    expect(first.betaHeader).toBe('server-side-fallback-2026-07-01')
  })

  it("streams each step and the write step's thinking to a client that asks for progress (#519)", async () => {
    user = await createUser()
    await uploadResume(user)
    const res = await callFunction('generate', { token: user.token, body: { job: JOB }, headers: { Accept: 'application/x-ndjson' } })
    expect(res.headers.get('content-type')).toContain('application/x-ndjson')
    const events = (await res.text()).split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l) as Record<string, string>)
    expect(events.filter((e) => e.type === 'step').map((e) => e.step).slice(0, 2)).toEqual(['write', 'check'])
    expect(events.filter((e) => e.type === 'thinking').map((e) => e.text).join('')).toBe(MOCK_THINKING.join(''))
    expect(events.at(-1)).toMatchObject({ type: 'done', letter: expect.stringContaining('Dear Acme Team') })
    expect(await quotaUsedToday(user.id)).toBe(1)
  })

  it('a failure inside the progress stream ends it with the error (#519)', async () => {
    user = await createUser()
    await uploadResume(user)
    await mockClaude.refuseNext()
    const res = await callFunction('generate', { token: user.token, body: { job: JOB }, headers: { Accept: 'application/x-ndjson' } })
    const events = (await res.text()).split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l) as Record<string, string>)
    expect(events.at(-1)).toMatchObject({ type: 'error', error: expect.stringMatching(/Empty response/) })
  })

  // Chrome stops an extension service worker whose fetch() gets no response for
  // 30 s. Headers must arrive before Claude answers, not after (#1).
  it('sends headers before the letter is ready', async () => {
    user = await createUser()
    await uploadResume(user)
    await mockClaude.delayNext(6000)

    const started = Date.now()
    const res = await callFunction('generate', { token: user.token, body: { job: JOB } })
    expect(Date.now() - started).toBeLessThan(4000)
    expect(res.status).toBe(200)
    const { letter } = await res.json()
    expect(Date.now() - started).toBeGreaterThanOrEqual(6000)
    expect(letter).toContain('Dear Acme Team')
  }, 20_000)

  // Headers have already gone out as 200, so a late failure is an { error } body (#1).
  it('keeps the generation when Claude declines the request', async () => {
    user = await createUser()
    await uploadResume(user)
    await mockClaude.refuseNext()
    const res = await callFunction('generate', { token: user.token, body: { job: JOB } })
    expect((await res.json()).error).toMatch(/Empty response/)
    expect(await quotaUsedToday(user.id)).toBe(1)
  })

  it('refunds the generation when the user has no resume', async () => {
    user = await createUser()
    const res = await callFunction('generate', { token: user.token, body: { job: JOB } })
    expect(res.status).toBe(400)
    expect(await quotaUsedToday(user.id)).toBe(0)
  })

  it('refunds the generation when the job description is missing', async () => {
    user = await createUser()
    await uploadResume(user)
    const res = await callFunction('generate', { token: user.token, body: { job: { title: 'Engineer' } } })
    expect(res.status).toBe(400)
    expect(await quotaUsedToday(user.id)).toBe(0)
  })

  it('rejects a job description that is not text before charging or calling Claude', async () => {
    user = await createUser()
    await uploadResume(user)
    const res = await callFunction('generate', { token: user.token, body: { job: { ...JOB, description: [JOB.description] } } })
    expect(res.status).toBe(400)
    expect(await quotaUsedToday(user.id)).toBe(0)
    expect(await mockClaude.requests()).toHaveLength(0)
  })

  it('rejects a body over 1 MB', async () => {
    user = await createUser()
    await uploadResume(user)
    const res = await callFunction('generate', { token: user.token, body: { job: JOB, supplemental: 'x'.repeat(1_000_001) } })
    expect(res.status).toBe(413)
    expect(await quotaUsedToday(user.id)).toBe(0)
  })

  it('a letter cancelled while Claude writes it keeps the charge and saves nothing', async () => {
    user = await createUser()
    await uploadResume(user)
    await mockClaude.reset()
    await mockClaude.delayNext(3000)
    const abort = new AbortController()
    const res = await callFunction('generate', { token: user.token, body: { job: JOB }, signal: abort.signal })
    await res.body!.getReader().read()
    abort.abort()
    await new Promise((r) => setTimeout(r, 6000))
    expect(await mockClaude.requests()).toHaveLength(1)
    expect(await quotaUsedToday(user.id)).toBe(1)
    expect((await admin.from('job_applications').select('id').eq('user_id', user.id)).data).toEqual([])
  })

  it('a letter cancelled while it is checked keeps the charge and saves nothing', async () => {
    user = await createUser()
    await uploadResume(user)
    await mockClaude.reset()
    await mockClaude.delayNext(3000, 2)
    const abort = new AbortController()
    await callFunction('generate', { token: user.token, body: { job: JOB }, signal: abort.signal })
    await vi.waitFor(async () => expect(await mockClaude.requests()).toHaveLength(3), { timeout: 10_000, interval: 100 })
    abort.abort()
    await new Promise((r) => setTimeout(r, 6000))
    expect(await quotaUsedToday(user.id)).toBe(1)
    expect((await admin.from('job_applications').select('id').eq('user_id', user.id)).data).toEqual([])
  })

  it('refunds the generation when Claude fails', async () => {
    user = await createUser()
    await uploadResume(user)
    await mockClaude.failNext(529)
    const res = await callFunction('generate', { token: user.token, body: { job: JOB } })
    expect((await res.json()).error).toMatch(/generation failed/)
    expect(await quotaUsedToday(user.id)).toBe(0)
  })

  it('refuses past the free weekly allowance without calling Claude', async () => {
    user = await createUser()
    await uploadResume(user)
    await setUsage(user.id, [{ daysAgo: 40, count: 10 }, { daysAgo: 0, count: 5 }])

    const res = await callFunction('generate', { token: user.token, body: { job: JOB } })
    expect(res.status).toBe(429)
    const body = await res.json()
    expect(body.error).toContain("You've used this week's 5 free generations")
    expect(body.allowance).toMatchObject({ kind: 'weekly', limit: 5, remaining: 0 })
    expect(await mockClaude.requests()).toHaveLength(0)
    expect(await quotaUsedToday(user.id)).toBe(5)
  })

  // The first-month offer (#213). Unset, the limit message stays as it is.
  describe('first-month offer', () => {
    const COUPON = process.env.STRIPE_FIRST_MONTH_COUPON_ID
    const OFFER = /first month of monthly Pro is discounted at checkout/
    const offerAt = async (userId: string) =>
      (await admin.from('users').select('first_month_offer_at').eq('id', userId).single()).data?.first_month_offer_at as string | null
    const capped = async (extra: Record<string, unknown> = {}) => {
      user = await createUser()
      await uploadResume(user)
      await setUsage(user.id, [{ daysAgo: 40, count: 10 }, { daysAgo: 0, count: 5 }])
      await admin.from('users').update({ first_month_offer_at: new Date(Date.now() - 3_600_000).toISOString(), ...extra }).eq('id', user.id)
      const res = await callFunction('generate', { token: user.token, body: { job: JOB } })
      expect(res.status).toBe(429)
      return (await res.json()).error as string
    }

    it('names the offer in the limit message while it is open', async () => {
      const error = await capped()
      expect(error).toContain("You've used this week's 5 free generations")
      // Available since an hour ago; this refusal is its first showing, so all 7 days are left (#219).
      if (COUPON) expect(error).toContain('Your first month of monthly Pro is discounted at checkout for 7 more days.')
      else expect(error).not.toMatch(OFFER)
      const { data } = await admin.from('users').select('first_month_offer_shown_at').eq('id', user!.id).single()
      if (COUPON) expect(data?.first_month_offer_shown_at).not.toBeNull()
      else expect(data?.first_month_offer_shown_at).toBeNull()
    })

    it('leaves it out for someone who has had a subscription', async () => {
      expect(await capped({ tier_synced_at: new Date(Date.now() - 30 * 86_400_000).toISOString() })).not.toMatch(OFFER)
    })

    it("starts it a day out when a free user takes the week's last generation", async () => {
      user = await createUser()
      await uploadResume(user)
      await setUsage(user.id, [{ daysAgo: 40, count: 10 }, { daysAgo: 0, count: 4 }])
      const res = await callFunction('generate', { token: user.token, body: { job: JOB } })
      expect(res.status).toBe(200)
      await res.text()
      const at = await offerAt(user.id)
      if (!COUPON) return expect(at).toBeNull()
      expect(Date.parse(at!) - Date.now()).toBeGreaterThan(23 * 3_600_000)
      expect(Date.parse(at!) - Date.now()).toBeLessThanOrEqual(24 * 3_600_000 + 60_000) // a minute of clock skew between Docker and the host (#219)
    })

    it('does not start it before the last generation of the week', async () => {
      user = await createUser()
      await uploadResume(user)
      await setUsage(user.id, [{ daysAgo: 40, count: 10 }, { daysAgo: 0, count: 3 }])
      const res = await callFunction('generate', { token: user.token, body: { job: JOB } })
      expect(res.status).toBe(200)
      await res.text()
      expect(await offerAt(user.id)).toBeNull()
    })
  })

  it('counts Pro generations, past the free numbers', async () => {
    user = await createUser('hosted_pro')
    await uploadResume(user)
    await setQuotaUsedToday(user.id, 5)

    const res = await callFunction('generate', { token: user.token, body: { job: JOB } })
    expect(res.status).toBe(200)
    expect(await quotaUsedToday(user.id)).toBe(6)
  })

  it('applies the Pro fair-use cap of 25 a day', async () => {
    user = await createUser('hosted_pro')
    await uploadResume(user)
    await setQuotaUsedToday(user.id, 25)

    const res = await callFunction('generate', { token: user.token, body: { job: JOB } })
    expect(res.status).toBe(429)
    expect((await res.json()).error).toContain("Pro's fair-use limit of 25 generations today")
  })

  it('lets only one of two tabs take the last free slot', async () => {
    user = await createUser()
    await uploadResume(user)
    await setUsage(user.id, [{ daysAgo: 40, count: 10 }, { daysAgo: 0, count: 4 }])

    const [a, b] = await Promise.all([
      callFunction('generate', { token: user.token, body: { job: JOB } }),
      callFunction('generate', { token: user.token, body: { job: JOB } }),
    ])
    expect([a.status, b.status].sort()).toEqual([200, 429])
  })

  // A bad request is rejected before anything is charged, so it gets its real
  // error even when the allowance is used up (#10).
  it('rejects an invalid request with 400 before checking the allowance', async () => {
    user = await createUser()
    await uploadResume(user)
    await setUsage(user.id, [{ daysAgo: 40, count: 10 }, { daysAgo: 0, count: 5 }])
    const res = await callFunction('generate', { token: user.token, body: { job: { title: 'Engineer' } } })
    expect(res.status).toBe(400)
    expect(await quotaUsedToday(user.id)).toBe(5)
  })

  it('counts each letter in PostHog with whether context was added, never the context', async () => {
    user = await createUser()
    await uploadResume(user)
    const res = await callFunction('generate', { token: user.token, body: { job: JOB, supplemental: 'Referred by Jane Chen' } })
    expect(res.status).toBe(200)
    await res.json()

    expect(await mockPosthog.eventsFor('letter_generated', user.id)).toEqual([{
      api_key: 'phc_mock',
      event: 'letter_generated',
      distinct_id: user.id,
      properties: { tier: 'hosted_free', hasContext: true, $process_person_profile: false, $geoip_disable: true },
    }])
  })

  it('an account that opted out of usage counts sends no letter count', async () => {
    user = await createUser()
    await uploadResume(user)
    await admin.from('users').update({ usage_counts_opted_out_at: new Date().toISOString() }).eq('id', user.id)

    const res = await callFunction('generate', { token: user.token, body: { job: JOB } })
    expect(res.status).toBe(200)
    await res.json()
    expect(await mockPosthog.eventsFor('letter_generated', user.id)).toEqual([])
  })
})
