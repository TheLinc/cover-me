import { createServer } from 'node:http'
import Stripe from 'stripe'
import type { ApplicationDetail } from '../../lib/applications'
import type { FakeApplications } from './applications'
import type { FakeExperience } from './experience'
import { FAKE_URL, USER, WEBHOOK_SECRET } from './session'

const CUSTOMER = 'cus_e2e'
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type' }
const seconds = (iso: string) => Date.parse(iso) / 1000

export type FakeAccount = Awaited<ReturnType<typeof fakeProAccount>>

export async function fakeProAccount(renewsAt: string, application?: ApplicationDetail, plan: 'hosted_pro' | 'hosted_free' = 'hosted_pro') {
  let tier: string = plan
  let cancelFails = false
  let experience: FakeExperience | null = null
  let applications: FakeApplications | null = null
  let customer: string | null = CUSTOMER
  let schedule: { id: string } & Record<string, unknown> | null = null
  const sub = { id: 'sub_e2e', object: 'subscription', customer: CUSTOMER, status: 'active', metadata: {}, trial_end: null,
    pending_update: null as object | null, current_period_end: seconds(renewsAt), cancel_at_period_end: false, cancel_at: null as number | null,
    items: { data: [{ price: { unit_amount: 1500, recurring: { interval: 'month', interval_count: 1 } } }] } }

  const allowance = (limit: number) => ({ kind: tier === 'hosted_pro' ? 'daily' : 'weekly', limit, used: 1, remaining: limit - 1, allowed: true, resets_at: null, pro_daily: limit })
  const answer = ({ pathname: path, searchParams }: URL, body: string): object | null => {
    if (path === '/auth/v1/user') return USER
    if (path === '/rest/v1/users') return { tier, stripe_customer_id: customer, created_at: USER.created_at, product_updates: false }
    if (path === '/rest/v1/rpc/my_generation_allowance') return allowance(tier === 'hosted_pro' ? 25 : 5)
    if (path === '/rest/v1/rpc/my_answer_allowance') return allowance(tier === 'hosted_pro' ? 50 : 5)
    if (path === '/rest/v1/rpc/set_tier_if_newer') {
      tier = JSON.parse(body).p_tier
      return {}
    }
    if (path === '/functions/v1/applications') return searchParams.has('detail') ? { application } : { applications: application ? [application] : [], hasMore: false }
    if (path === '/functions/v1/billing') {
      const { action } = JSON.parse(body)
      if (action === 'portal') return { url: `${FAKE_URL}/stripe-portal` }
      if (action !== 'got-job') return { offer: null }
      if (cancelFails) {
        cancelFails = false
        schedule = null
        return { error: "Your pause was removed, but your plan hasn't ended and will still renew. Please try again." }
      }
      if (sub.status === 'paused') {
        sub.status = 'canceled'
        return { endsAt: null }
      }
      Object.assign(sub, { cancel_at_period_end: true, cancel_at: sub.current_period_end })
      return { endsAt: renewsAt }
    }
    if (path === '/stripe/v1/subscriptions') return { object: 'list', has_more: false, data: [{ ...sub, schedule: searchParams.get('expand[0]') === 'data.schedule' ? schedule : schedule?.id ?? null }] }
    return null
  }

  const server = createServer(async (req, res) => {
    // Kept open, the site would reuse it for the next test's server on this port and get ECONNRESET (#691).
    res.setHeader('connection', 'close')
    let body = ''
    for await (const chunk of req) body += chunk
    if (req.method === 'OPTIONS') return res.writeHead(204, CORS).end()
    const url = new URL(req.url!, FAKE_URL)
    const own = url.pathname === '/functions/v1/experience' ? experience?.reply(req.method!, body)
      : url.pathname === '/functions/v1/applications' ? applications?.reply(req.method!, url.searchParams, body) : undefined
    const reply = own?.body ?? answer(url, body)
    res.writeHead(own?.status ?? (reply ? 200 : 404), { ...CORS, 'content-type': 'application/json' }).end(JSON.stringify(reply ?? { error: `No fake for ${req.url}` }))
  })
  await new Promise<void>((resolve) => server.listen(Number(new URL(FAKE_URL).port), '127.0.0.1', resolve))

  return {
    /** A pause picked in Stripe's portal changes nothing until the paid period ends (#543). */
    schedulePause(pausesAt: string, resumesAt: string) {
      schedule = { id: 'sub_sched_e2e', status: 'active', pause_schedules: [{
        pause: { pause_at: seconds(pausesAt), status: { type: 'scheduled' } },
        resume: { resume_at: seconds(resumesAt), status: { type: 'scheduled' } },
      }] }
    },
    useExperience(fake: FakeExperience) {
      experience = fake
    },
    useApplications(fake: FakeApplications) {
      applications = fake
    },
    removeStripeCustomer() {
      customer = null
    },
    failNextCancel() {
      cancelFails = true
    },
    startPause() {
      sub.status = 'paused'
    },
    declineRestart() {
      sub.pending_update = {}
      schedule = null
    },
    endPause(next: string) {
      Object.assign(sub, { status: 'active', pending_update: null, current_period_end: seconds(next) })
      schedule = null
    },
    stripeEvent(baseURL: string) {
      const payload = JSON.stringify({ id: 'evt_e2e', object: 'event', type: 'customer.subscription.updated', data: { object: { id: sub.id, customer: CUSTOMER } } })
      const signature = Stripe.webhooks.generateTestHeaderString({ payload, secret: WEBHOOK_SECRET })
      return fetch(`${baseURL}/api/stripe-webhook`, { method: 'POST', headers: { 'stripe-signature': signature }, body: payload })
    },
    close: () => new Promise<void>((resolve) => {
      server.close(() => resolve())
      server.closeAllConnections()
    }),
  }
}
