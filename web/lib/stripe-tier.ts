import type Stripe from 'stripe'

export type Tier = 'hosted_free' | 'hosted_pro'

const PAID_STATUSES = new Set(['active', 'trialing'])

// A free week from a /redeem link (#112): the billing function tags it.
export function isGiftTrial(sub: Pick<Stripe.Subscription, 'status' | 'metadata'>): boolean {
  return sub.status === 'trialing' && sub.metadata?.gift_trial === 'true'
}

type Charge = { date: string; price: string }

export interface PlanState {
  /** A gift trial with no paid plan yet: it ends here, back on free (#112). */
  giftTrialEnd: string | null
  /** A paid plan still in a trial carried over from a gift trial: first charge (#112). */
  firstPayment: Charge | null
  /** An active paid plan: next charge (#312). */
  renews: Charge | null
  /** A paid plan set to cancel: its last day (#312). */
  endsAt: string | null
  pausesAt: { date: string; until: string | null } | null
  paused: { until: string | null; paymentFailed: boolean } | null
}

export const NO_PLAN: PlanState = { giftTrialEnd: null, firstPayment: null, renews: null, endsAt: null, pausesAt: null, paused: null }

// stripe-node 17's types predate pause schedules, though the API returns them (https://docs.stripe.com/billing/subscriptions/pause/schedules).
type PauseSchedule = { pause: { pause_at: number; status: { type: string } } | null; resume: { resume_at: number; status: { type: string } } | null }

function pauseOf({ schedule }: Stripe.Subscription): PauseSchedule | undefined {
  return (schedule as { pause_schedules?: PauseSchedule[] } | null)?.pause_schedules?.[0]
}

// A paid plan wins over a gift trial: the gift trial is about to be cancelled (#112).
export function planState(subs: Stripe.Subscription[]): PlanState {
  const iso = (secs: number) => new Date(secs * 1000).toISOString()
  const resumesAt = (p?: PauseSchedule) => (p?.resume?.status.type === 'scheduled' ? iso(p.resume.resume_at) : null)
  const paid = subs.find((s) => PAID_STATUSES.has(s.status) && !isGiftTrial(s))
  if (paid) {
    const { cancel_at: cancelAt, current_period_end: periodEnd } = paid
    if (paid.cancel_at_period_end || (cancelAt && cancelAt <= periodEnd)) return { ...NO_PLAN, endsAt: iso(cancelAt ?? periodEnd) }
    const pause = pauseOf(paid)
    if (pause?.pause?.status.type === 'scheduled') return { ...NO_PLAN, pausesAt: { date: iso(pause.pause.pause_at), until: resumesAt(pause) } }
    const price = priceLabel(paid.items.data[0].price)
    if (paid.status === 'trialing' && paid.trial_end) return { ...NO_PLAN, firstPayment: { date: iso(paid.trial_end), price } }
    return { ...NO_PLAN, renews: { date: iso(paid.current_period_end), price } }
  }
  const gift = subs.find((s) => isGiftTrial(s) && s.trial_end)
  if (gift) return { ...NO_PLAN, giftTrialEnd: iso(gift.trial_end!) }
  const paused = subs.find((s) => s.status === 'paused')
  return { ...NO_PLAN, paused: paused ? { until: resumesAt(pauseOf(paused)), paymentFailed: !!paused.pending_update } : null }
}

// Calendar days in the reader's own time zone, not 24-hour blocks (#112).
export function daysLeftLabel(endIso: string, now = new Date()): string {
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())
  const n = Math.round((day(new Date(endIso)) - day(now)) / 86_400_000)
  return n <= 0 ? 'ends today' : n === 1 ? '1 day left' : `${n} days left`
}

function priceLabel(price: Pick<Stripe.Price, 'unit_amount' | 'recurring'>): string {
  const cents = price.unit_amount ?? 0
  const amount = `$${cents % 100 ? (cents / 100).toFixed(2) : cents / 100}`
  const { interval = 'month', interval_count = 1 } = price.recurring ?? {}
  return interval_count === 1 ? `${amount} a ${interval}` : `${amount} every ${interval_count} ${interval}s`
}

export function tierFromStatuses(statuses: string[]): Tier {
  return statuses.some((s) => PAID_STATUSES.has(s)) ? 'hosted_pro' : 'hosted_free'
}

export interface TierDeps {
  listStatuses(customerId: string): Promise<string[]>
  /** readAt is when the Stripe read started; the DB drops writes older than the last one (https://docs.stripe.com/webhooks#event-ordering). */
  setTier(customerId: string, tier: Tier, readAt: Date): Promise<{ error: string | null }>
  linkCustomer(userId: string, customerId: string): Promise<{ error: string | null }>
  /** Ends a gift trial, a no-op once it's already over (#112). */
  cancelGiftTrial(subscriptionId: string): Promise<{ error: string | null }>
  /** Saves a hire if the custom reason they picked on Stripe's cancel page says so (#543). */
  saveHire(customerId: string, reasonId: string, at: Date): Promise<{ error: string | null }>
  /** Emails the new subscriber once (#578); the function it calls makes repeats a no-op. */
  thank(checkoutSessionId: string): Promise<void>
}

// Reads the customer's subscriptions from Stripe instead of trusting the event
// body, so duplicate or out-of-order events all land on the same tier
// (https://docs.stripe.com/webhooks#event-ordering).
// Returns false when a DB write failed; the route answers 500 and Stripe retries.
export async function handleStripeEvent(event: Stripe.Event, deps: TierDeps): Promise<boolean> {
  let customerId: string | undefined
  let checkoutSessionId: string | undefined
  let cancelled: { reasonId: string; at: Date } | undefined

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session
    checkoutSessionId = session.id
    customerId = (session.customer as string | null) ?? undefined
    const userId = session.metadata?.supabase_user_id
    if (userId && customerId) {
      const { error } = await deps.linkCustomer(userId, customerId)
      if (error) return false
    }
    // A paid upgrade from a gift trial (#112): the paid subscription keeps the
    // user on Pro while the trial ends.
    const giftTrial = session.metadata?.gift_trial_subscription
    if (giftTrial) {
      const { error } = await deps.cancelGiftTrial(giftTrial)
      if (error) return false
    }
  } else if (event.type.startsWith('customer.subscription.')) {
    const sub = event.data.object as Stripe.Subscription
    customerId = sub.customer as string
    // stripe-node 17's types predate custom cancel reasons (https://docs.stripe.com/changelog/endive/2026-09-30/feedback-options-api).
    const reasonId = (sub.cancellation_details as { feedback_option?: string | null } | null)?.feedback_option
    if (reasonId && sub.canceled_at) cancelled = { reasonId, at: new Date(sub.canceled_at * 1000) }
  } else {
    return true
  }

  if (!customerId) return true
  const readAt = new Date()
  const tier = tierFromStatuses(await deps.listStatuses(customerId))
  const { error } = await deps.setTier(customerId, tier, readAt)
  if (error) return false
  if (cancelled && (await deps.saveHire(customerId, cancelled.reasonId, cancelled.at)).error) return false
  // A failed thank-you must not fail the event: Stripe would retry the tier update for it (#578).
  if (checkoutSessionId) {
    await deps.thank(checkoutSessionId).catch((err) => console.error('[stripe-webhook] pro-thanks failed for event', event.id, err instanceof Error ? err.message : err))
  }
  return true
}
