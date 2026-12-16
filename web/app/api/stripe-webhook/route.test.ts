import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const captureMessage = vi.fn()
vi.mock('@sentry/nextjs', () => ({ captureMessage }))

const subscriptionUpdated = {
  id: 'evt_1',
  type: 'customer.subscription.updated',
  data: { object: { id: 'sub_1', customer: 'cus_secret', status: 'active' } },
}
const checkoutCompleted = {
  id: 'evt_2',
  type: 'checkout.session.completed',
  data: { object: { id: 'cs_1', customer: 'cus_secret', metadata: { supabase_user_id: 'user-1' } } },
}
const cancelled = {
  ...subscriptionUpdated,
  data: { object: { id: 'sub_1', customer: 'cus_secret', canceled_at: Date.UTC(2026, 11, 16) / 1000, cancellation_details: { feedback_option: 'fo_1' } } },
}
let event: object = subscriptionUpdated
let reason = 'I got a new job'
vi.mock('stripe', () => ({
  default: class {
    webhooks = { constructEvent: () => event }
    subscriptions = { list: async () => ({ data: [{ status: 'active' }] }) }
    rawRequest = async (_: string, path: string) => (path === '/v1/billing/feedback_options/fo_1' ? { description: reason } : null)
  },
}))

const updates: object[] = []
const rpcError = { value: null as { message: string } | null }
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    rpc: async () => ({ error: rpcError.value }),
    from: () => ({ update: (row: object) => ({ eq: async (column: string, value: string) => { updates.push({ ...row, where: [column, value] }); return { error: null } } }) }),
  }),
}))

const { POST } = await import('./route')
const post = () =>
  POST(new NextRequest('http://localhost/api/stripe-webhook', { method: 'POST', body: '{}', headers: { 'stripe-signature': 'sig' } }))

const fetchMock = vi.fn<typeof fetch>()
vi.stubGlobal('fetch', fetchMock)
vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://supabase.test')
vi.stubEnv('PRO_THANKS_SECRET', 'thanks-secret')

beforeEach(() => {
  captureMessage.mockClear()
  rpcError.value = null
  event = subscriptionUpdated
  updates.length = 0
  fetchMock.mockReset()
  fetchMock.mockResolvedValue(Response.json({ sent: true }))
})

describe('/api/stripe-webhook', () => {
  it("saves a hire when they pick \"I got a new job\" on Stripe's cancel page, and no other custom reason", async () => {
    event = cancelled
    reason = 'I got a new job'
    expect((await post()).status).toBe(200)
    expect(updates).toEqual([{ got_job_at: '2026-12-16T00:00:00.000Z', where: ['stripe_customer_id', 'cus_secret'] }])

    reason = 'Something else'
    await post()
    expect(updates).toHaveLength(1)
  })

  it('a failed plan update reports to Sentry with the event type and no customer data', async () => {
    rpcError.value = { message: 'db down' }
    expect((await post()).status).toBe(500)
    expect(captureMessage).toHaveBeenCalledWith('stripe-webhook update failed', {
      level: 'error',
      tags: { stripe_event_type: 'customer.subscription.updated' },
      extra: { stripe_event_id: 'evt_1' },
    })
    expect(JSON.stringify(captureMessage.mock.calls)).not.toContain('cus_secret')
  })

  it('a successful update reports nothing', async () => {
    expect((await post()).status).toBe(200)
    expect(captureMessage).not.toHaveBeenCalled()
  })

  it('asks the pro-thanks function to thank a completed checkout', async () => {
    event = checkoutCompleted
    expect((await post()).status).toBe(200)
    expect(fetchMock).toHaveBeenCalledOnce()
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('http://supabase.test/functions/v1/pro-thanks')
    expect(new Headers(init!.headers).get('Authorization')).toBe('Bearer thanks-secret')
    expect(JSON.parse(init!.body as string)).toEqual({ session_id: 'cs_1' })
  })

  it('answers 200 when the thank-you fails, so Stripe does not retry the event, and tells Sentry', async () => {
    event = checkoutCompleted
    fetchMock.mockRejectedValue(new Error('timeout'))
    expect((await post()).status).toBe(200)
    fetchMock.mockResolvedValue(Response.json({ error: 'Invalid token' }, { status: 401 }))
    expect((await post()).status).toBe(200)
    expect(captureMessage.mock.calls).toEqual([
      ['pro-thanks failed', { level: 'error', tags: { pro_thanks_status: 'no answer' }, extra: { stripe_event_id: 'evt_2' } }],
      ['pro-thanks failed', { level: 'error', tags: { pro_thanks_status: '401' }, extra: { stripe_event_id: 'evt_2' } }],
    ])
  })

  it('a thank-you that goes through reports nothing', async () => {
    event = checkoutCompleted
    expect((await post()).status).toBe(200)
    expect(captureMessage).not.toHaveBeenCalled()
  })
})
