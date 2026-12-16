import { describe, expect, it } from 'vitest'
import type Stripe from 'stripe'
import { daysLeftLabel, handleStripeEvent, planState, tierFromStatuses, type Tier, type TierDeps } from './stripe-tier'

function fakeDeps(statuses: string[], opts: { failSetTier?: boolean } = {}) {
  const calls = { setTier: [] as Array<[string, Tier]>, linkCustomer: [] as Array<[string, string]>, thank: [] as string[], saveHire: [] as Array<[string, string, string]> }
  const deps: TierDeps = {
    listStatuses: async () => statuses,
    setTier: async (customerId, tier) => {
      calls.setTier.push([customerId, tier])
      return { error: opts.failSetTier ? 'db down' : null }
    },
    linkCustomer: async (userId, customerId) => {
      calls.linkCustomer.push([userId, customerId])
      return { error: null }
    },
    cancelGiftTrial: async () => ({ error: null }),
    saveHire: async (customerId, reasonId, at) => {
      calls.saveHire.push([customerId, reasonId, at.toISOString()])
      return { error: null }
    },
    thank: async (sessionId) => {
      calls.thank.push(sessionId)
    },
  }
  return { calls, deps }
}

const event = (type: string, object: object) => ({ type, data: { object } }) as unknown as Stripe.Event

describe('tierFromStatuses', () => {
  it('is Pro when any subscription is active or trialing', () => {
    expect(tierFromStatuses(['canceled', 'active'])).toBe('hosted_pro')
    expect(tierFromStatuses(['trialing'])).toBe('hosted_pro')
  })

  it('is free when nothing is active', () => {
    expect(tierFromStatuses([])).toBe('hosted_free')
    expect(tierFromStatuses(['past_due', 'canceled', 'incomplete', 'unpaid', 'paused'])).toBe('hosted_free')
  })
})

describe('planState', () => {
  const NOV_12 = Date.UTC(2026, 10, 12) / 1000
  const DEC_21 = Date.UTC(2026, 11, 21) / 1000
  const NONE = { giftTrialEnd: null, firstPayment: null, renews: null, endsAt: null, pausesAt: null, paused: null }
  const sub = (o: { gift?: boolean; active?: boolean; cancel?: boolean; amount?: number; every?: number; interval?: 'month' | 'year' }) =>
    ({
      status: o.active ? 'active' : 'trialing',
      trial_end: o.active ? null : NOV_12,
      current_period_end: o.active ? DEC_21 : NOV_12,
      cancel_at_period_end: !!(o.gift || o.cancel),
      cancel_at: null,
      metadata: o.gift ? { gift_trial: 'true' } : {},
      items: { data: [{ price: { unit_amount: o.amount ?? 1500, recurring: { interval: o.interval ?? 'month', interval_count: o.every ?? 1 } } }] },
    }) as unknown as Stripe.Subscription

  it('reports when a gift trial ends', () => {
    expect(planState([sub({ gift: true })])).toEqual({ ...NONE, giftTrialEnd: '2026-11-12T00:00:00.000Z' })
  })

  it('reports the first payment of a paid plan still in its trial, with its price', () => {
    expect(planState([sub({ amount: 3500, every: 3 })]).firstPayment).toEqual({ date: '2026-11-12T00:00:00.000Z', price: '$35 every 3 months' })
    expect(planState([sub({})]).firstPayment?.price).toBe('$15 a month')
    expect(planState([sub({ amount: 1250 })]).firstPayment?.price).toBe('$12.50 a month')
  })

  it('treats the user as upgraded once a paid plan exists, even before the gift trial is cancelled', () => {
    expect(planState([sub({ gift: true }), sub({ amount: 3500, every: 3 })])).toEqual({
      ...NONE,
      firstPayment: { date: '2026-11-12T00:00:00.000Z', price: '$35 every 3 months' },
    })
  })

  it('shows the renewal, not the gift trial, once an active paid plan exists', () => {
    expect(planState([sub({ gift: true }), sub({ active: true })])).toEqual({ ...NONE, renews: { date: '2026-12-21T00:00:00.000Z', price: '$15 a month' } })
  })

  it('reports when an active paid plan renews, and at what price', () => {
    expect(planState([sub({ active: true })])).toEqual({ ...NONE, renews: { date: '2026-12-21T00:00:00.000Z', price: '$15 a month' } })
    expect(planState([sub({ active: true, amount: 3500, every: 3 })]).renews?.price).toBe('$35 every 3 months')
  })

  it('reports the last day of a paid plan set to cancel, with no renewal or first payment', () => {
    expect(planState([sub({ active: true, cancel: true })])).toEqual({ ...NONE, endsAt: '2026-12-21T00:00:00.000Z' })
    expect(planState([sub({ cancel: true })])).toEqual({ ...NONE, endsAt: '2026-11-12T00:00:00.000Z' })
  })

  it('uses a scheduled cancel date over the period end', () => {
    const scheduled = { ...sub({ active: true }), cancel_at: Date.UTC(2026, 11, 1) / 1000 } as Stripe.Subscription
    expect(planState([scheduled]).endsAt).toBe('2026-12-01T00:00:00.000Z')
  })

  it('still reports the renewal when a scheduled cancel falls after it', () => {
    const later = { ...sub({ active: true }), cancel_at: Date.UTC(2027, 1, 1) / 1000 } as Stripe.Subscription
    expect(planState([later])).toEqual({ ...NONE, renews: { date: '2026-12-21T00:00:00.000Z', price: '$15 a month' } })
  })

  it('ignores subscriptions that no longer keep the user on Pro', () => {
    expect(planState([{ ...sub({ active: true }), status: 'past_due' } as Stripe.Subscription])).toEqual(NONE)
  })

  // The shape Stripe returned for a portal-style pause in the sandbox on 2026-12-16 (#543).
  const pausing = (status: 'active' | 'paused', resume: { resume_at: number; status: { type: string } } | null) =>
    ({
      ...sub({ active: true }),
      status,
      schedule: {
        pause_schedules: [{ pause: { pause_at: DEC_21, status: { type: status === 'paused' ? 'succeeded' : 'scheduled' } }, resume }],
      },
    }) as unknown as Stripe.Subscription
  const FEB_21 = { resume_at: Date.UTC(2027, 1, 21) / 1000, status: { type: 'scheduled' } }

  it('reports until when a paused plan is paused', () => {
    expect(planState([pausing('paused', FEB_21)])).toEqual({ ...NONE, paused: { until: '2027-02-21T00:00:00.000Z', paymentFailed: false } })
  })

  it('gives a paused plan no date when it has none', () => {
    expect(planState([pausing('paused', null)])).toEqual({ ...NONE, paused: { until: null, paymentFailed: false } })
  })

  // In the sandbox a declined restart dropped the schedule and left a pending update that Stripe keeps retrying (#543).
  it('reports when the payment to restart a paused plan did not go through', () => {
    const declined = { ...sub({ active: true }), status: 'paused', schedule: null, pending_update: { billing_cycle_anchor: DEC_21, expires_at: DEC_21 } }
    expect(planState([declined as unknown as Stripe.Subscription])).toEqual({ ...NONE, paused: { until: null, paymentFailed: true } })
  })

  it('reports a coming pause instead of a renewal that will not happen', () => {
    expect(planState([pausing('active', FEB_21)])).toEqual({
      ...NONE,
      pausesAt: { date: '2026-12-21T00:00:00.000Z', until: '2027-02-21T00:00:00.000Z' },
    })
  })

  it('reports the renewal again once the pause is over', () => {
    const over = pausing('active', { ...FEB_21, status: { type: 'succeeded' } })
    const schedule = over.schedule as unknown as { pause_schedules: [{ pause: { status: { type: string } } }] }
    schedule.pause_schedules[0].pause.status.type = 'succeeded'
    expect(planState([over])).toEqual({ ...NONE, renews: { date: '2026-12-21T00:00:00.000Z', price: '$15 a month' } })
  })

  it('shows the active plan when an older one is paused', () => {
    expect(planState([pausing('paused', FEB_21), sub({ active: true })]).renews?.price).toBe('$15 a month')
  })

  it('is empty with no subscription', () => {
    expect(planState([])).toEqual(NONE)
  })
})

describe('daysLeftLabel', () => {
  const now = new Date(2026, 10, 7, 23, 30)
  it('counts calendar days to the end', () => {
    expect(daysLeftLabel(new Date(2026, 10, 12, 9, 0).toISOString(), now)).toBe('5 days left')
    expect(daysLeftLabel(new Date(2026, 10, 8, 0, 30).toISOString(), now)).toBe('1 day left')
  })
  it('says "ends today" on the last day, and after it', () => {
    expect(daysLeftLabel(new Date(2026, 10, 7, 23, 59).toISOString(), now)).toBe('ends today')
    expect(daysLeftLabel(new Date(2026, 10, 6).toISOString(), now)).toBe('ends today')
  })
})

describe('handleStripeEvent', () => {
  it("uses Stripe's current state, not the stale event payload", async () => {
    const { calls, deps } = fakeDeps(['active'])
    const ok = await handleStripeEvent(event('customer.subscription.updated', { customer: 'cus_1', status: 'past_due' }), deps)
    expect(ok).toBe(true)
    expect(calls.setTier).toEqual([['cus_1', 'hosted_pro']])
  })

  it('downgrades when the last subscription is deleted', async () => {
    const { calls, deps } = fakeDeps(['canceled'])
    await handleStripeEvent(event('customer.subscription.deleted', { customer: 'cus_1' }), deps)
    expect(calls.setTier).toEqual([['cus_1', 'hosted_free']])
  })

  it("passes on a custom reason picked on Stripe's cancel page, with when they cancelled", async () => {
    const { calls, deps } = fakeDeps(['active'])
    const canceled_at = Date.UTC(2026, 11, 16) / 1000
    await handleStripeEvent(event('customer.subscription.updated', { customer: 'cus_1', canceled_at, cancellation_details: { feedback_option: 'fo_1' } }), deps)
    await handleStripeEvent(event('customer.subscription.updated', { customer: 'cus_1', canceled_at, cancellation_details: { feedback: 'too_expensive', feedback_option: null } }), deps)
    expect(calls.saveHire).toEqual([['cus_1', 'fo_1', '2026-12-16T00:00:00.000Z']])
  })

  it('asks Stripe to retry when that reason could not be saved, with the tier already set', async () => {
    const { calls, deps } = fakeDeps(['active'])
    const failing = { ...deps, saveHire: async () => ({ error: 'db down' }) }
    expect(await handleStripeEvent(event('customer.subscription.updated', { customer: 'cus_1', canceled_at: 1, cancellation_details: { feedback_option: 'fo_1' } }), failing)).toBe(false)
    expect(calls.setTier).toEqual([['cus_1', 'hosted_pro']])
  })

  it('links the customer to the user on checkout, then sets the tier', async () => {
    const { calls, deps } = fakeDeps(['active'])
    await handleStripeEvent(
      event('checkout.session.completed', { customer: 'cus_2', metadata: { supabase_user_id: 'user-1' } }),
      deps,
    )
    expect(calls.linkCustomer).toEqual([['user-1', 'cus_2']])
    expect(calls.setTier).toEqual([['cus_2', 'hosted_pro']])
  })

  it('cancels the gift trial once its paid checkout completes, before reading the tier', async () => {
    const order: string[] = []
    const deps: TierDeps = {
      listStatuses: async () => { order.push('list'); return ['trialing', 'canceled'] },
      setTier: async () => ({ error: null }),
      linkCustomer: async () => ({ error: null }),
      cancelGiftTrial: async (id) => { order.push(`cancel ${id}`); return { error: null } },
      thank: async () => {},
      saveHire: async () => ({ error: null }),
    }
    await handleStripeEvent(
      event('checkout.session.completed', { customer: 'cus_2', metadata: { supabase_user_id: 'user-1', gift_trial_subscription: 'sub_gift' } }),
      deps,
    )
    expect(order).toEqual(['cancel sub_gift', 'list'])
  })

  it('leaves subscriptions alone on a checkout with no gift trial', async () => {
    const cancelled: string[] = []
    const { deps } = fakeDeps(['active'])
    deps.cancelGiftTrial = async (id) => { cancelled.push(id); return { error: null } }
    await handleStripeEvent(event('checkout.session.completed', { customer: 'cus_2', metadata: {} }), deps)
    expect(cancelled).toEqual([])
  })

  it('reports failure when the gift trial cannot be cancelled, so Stripe retries', async () => {
    const { deps } = fakeDeps(['active'])
    deps.cancelGiftTrial = async () => ({ error: 'stripe down' })
    const ok = await handleStripeEvent(
      event('checkout.session.completed', { customer: 'cus_2', metadata: { gift_trial_subscription: 'sub_gift' } }),
      deps,
    )
    expect(ok).toBe(false)
  })

  it('reports failure when the DB write fails, so Stripe retries', async () => {
    const { deps } = fakeDeps(['active'], { failSetTier: true })
    expect(await handleStripeEvent(event('customer.subscription.created', { customer: 'cus_1' }), deps)).toBe(false)
  })

  it('stamps the tier write with the time it started reading Stripe', async () => {
    let readStartedAt = 0
    let writtenReadAt: Date | undefined
    const deps: TierDeps = {
      listStatuses: async () => {
        readStartedAt = Date.now()
        await new Promise((r) => setTimeout(r, 20))
        return ['active']
      },
      setTier: async (_customerId, _tier, readAt) => {
        writtenReadAt = readAt
        return { error: null }
      },
      linkCustomer: async () => ({ error: null }),
      cancelGiftTrial: async () => ({ error: null }),
      thank: async () => {},
      saveHire: async () => ({ error: null }),
    }
    await handleStripeEvent(event('customer.subscription.updated', { customer: 'cus_1' }), deps)
    expect(writtenReadAt).toBeInstanceOf(Date)
    expect(writtenReadAt!.getTime()).toBeLessThanOrEqual(readStartedAt)
  })

  it('thanks the new subscriber once their checkout is fully handled', async () => {
    const { calls, deps } = fakeDeps(['active'])
    const checkout = event('checkout.session.completed', { id: 'cs_1', customer: 'cus_2', metadata: { supabase_user_id: 'user-1' } })
    expect(await handleStripeEvent(checkout, deps)).toBe(true)
    expect(calls.thank).toEqual(['cs_1'])
    await handleStripeEvent(event('customer.subscription.created', { customer: 'cus_2' }), deps)
    expect(calls.thank).toEqual(['cs_1'])
  })

  it('waits for the retry to thank when the tier update fails', async () => {
    const { calls, deps } = fakeDeps(['active'], { failSetTier: true })
    const checkout = event('checkout.session.completed', { id: 'cs_1', customer: 'cus_2', metadata: { supabase_user_id: 'user-1' } })
    expect(await handleStripeEvent(checkout, deps)).toBe(false)
    expect(calls.thank).toEqual([])
  })

  it('still reports success when the thank-you fails, so Stripe does not retry the tier update', async () => {
    const { deps } = fakeDeps(['active'])
    deps.thank = async () => {
      throw new Error('functions down')
    }
    const checkout = event('checkout.session.completed', { id: 'cs_1', customer: 'cus_2', metadata: { supabase_user_id: 'user-1' } })
    expect(await handleStripeEvent(checkout, deps)).toBe(true)
  })

  it('ignores unrelated events', async () => {
    const { calls, deps } = fakeDeps(['active'])
    expect(await handleStripeEvent(event('invoice.paid', { customer: 'cus_1' }), deps)).toBe(true)
    expect(calls.setTier).toEqual([])
  })
})
