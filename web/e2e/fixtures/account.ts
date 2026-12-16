import { createServer, type Server } from 'node:http'
import type { BrowserContext } from '@playwright/test'
import Stripe from 'stripe'
import { FAKE_URL, WEBHOOK_SECRET } from './services'

const USER = { id: '00000000-0000-0000-0000-000000000543', aud: 'authenticated', email: 'pat@example.com', created_at: '2026-10-12T15:00:00Z' }
const CUSTOMER = 'cus_e2e'
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
const seconds = (iso: string) => Date.parse(iso) / 1000

export interface FakeAccount {
  signIn(context: BrowserContext, baseURL: string): Promise<void>
  /** What a pause picked in Stripe's portal does to the subscription: nothing until the paid period ends (#543). */
  schedulePause(pausesAt: string, resumesAt: string): void
  startPause(): void
  endPause(renewsAt: string): void
  /** Sends the signed event Stripe sends when a subscription changes. */
  stripeEvent(baseURL: string): Promise<Response>
  close(): Promise<void>
}

/** One Pro subscriber, with Supabase, Stripe and the Edge Functions faked around them. */
export async function fakeProAccount(renewsAt: string): Promise<FakeAccount> {
  let tier = 'hosted_pro'
  let schedule: object | null = null
  const sub = { id: 'sub_e2e', object: 'subscription', customer: CUSTOMER, status: 'active', metadata: {}, trial_end: null,
    current_period_end: seconds(renewsAt), cancel_at_period_end: false, cancel_at: null as number | null,
    items: { data: [{ price: { unit_amount: 1500, recurring: { interval: 'month', interval_count: 1 } } }] } }

  const allowance = (limit: number) => ({ kind: tier === 'hosted_pro' ? 'daily' : 'weekly', limit, used: 1, remaining: limit - 1, allowed: true, resets_at: null, pro_daily: limit })
  const answer = (path: string, body: string): object | null => {
    if (path === '/auth/v1/user') return USER
    if (path === '/rest/v1/users') return { tier, stripe_customer_id: CUSTOMER, created_at: USER.created_at, product_updates: false }
    if (path === '/rest/v1/rpc/my_generation_allowance') return allowance(tier === 'hosted_pro' ? 25 : 5)
    if (path === '/rest/v1/rpc/my_answer_allowance') return allowance(tier === 'hosted_pro' ? 50 : 5)
    if (path === '/rest/v1/rpc/set_tier_if_newer') {
      tier = JSON.parse(body).p_tier
      return {}
    }
    if (path === '/functions/v1/applications') return { applications: [], hasMore: false }
    if (path === '/functions/v1/billing') {
      if (JSON.parse(body).action !== 'got-job') return { offer: null }
      Object.assign(sub, { cancel_at_period_end: true, cancel_at: sub.current_period_end })
      return { endsAt: renewsAt }
    }
    if (path === '/stripe/v1/subscriptions') return { object: 'list', has_more: false, data: [{ ...sub, schedule }] }
    return null
  }

  const server: Server = createServer(async (req, res) => {
    let body = ''
    for await (const chunk of req) body += chunk
    if (req.method === 'OPTIONS') return res.writeHead(204, CORS).end()
    const reply = answer(new URL(req.url!, FAKE_URL).pathname, body)
    res.writeHead(reply ? 200 : 404, { ...CORS, 'content-type': 'application/json' }).end(JSON.stringify(reply ?? { error: `No fake for ${req.url}` }))
  })
  await new Promise<void>((resolve) => server.listen(Number(new URL(FAKE_URL).port), '127.0.0.1', resolve))

  return {
    async signIn(context, baseURL) {
      const session = { access_token: 'token', refresh_token: 'token', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: USER }
      const ref = new URL(FAKE_URL).hostname.split('.')[0]
      await context.addCookies([{ name: `sb-${ref}-auth-token`, value: `base64-${Buffer.from(JSON.stringify(session)).toString('base64url')}`, url: baseURL }])
    },
    schedulePause(pausesAt, resumesAt) {
      schedule = { id: 'sub_sched_e2e', status: 'active', pause_schedules: [{
        pause: { pause_at: seconds(pausesAt), status: { type: 'scheduled' } },
        resume: { resume_at: seconds(resumesAt), status: { type: 'scheduled' } },
      }] }
    },
    startPause() {
      sub.status = 'paused'
    },
    endPause(next) {
      Object.assign(sub, { status: 'active', current_period_end: seconds(next) })
      schedule = null
    },
    stripeEvent(baseURL) {
      const payload = JSON.stringify({ id: 'evt_e2e', object: 'event', type: 'customer.subscription.updated', data: { object: { id: sub.id, customer: CUSTOMER } } })
      const signature = Stripe.webhooks.generateTestHeaderString({ payload, secret: WEBHOOK_SECRET })
      return fetch(`${baseURL}/api/stripe-webhook`, { method: 'POST', headers: { 'stripe-signature': signature }, body: payload })
    },
    close: () => new Promise((resolve) => {
      server.close(() => resolve())
      server.closeAllConnections()
    }),
  }
}
