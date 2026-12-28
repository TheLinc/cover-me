import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0'
import { handleCors, json } from '../_shared/cors.ts'
import { stripe, StripeError } from '../_shared/stripe.ts'
import { FIRST_MONTH_COUPON, openFirstMonthOffer, showFirstMonthOffer } from '../_shared/offer.ts'
import { reportAs, reportError, serveHosted } from '../_shared/sentry.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SUPABASE_SECRET_KEY = Deno.env.get('SERVICE_KEY')!
const PRICES = {
  monthly: Deno.env.get('STRIPE_PRO_PRICE_ID')!,
  quarterly: Deno.env.get('STRIPE_PRO_QUARTERLY_PRICE_ID')!,
} as const
const SITE_URL = (Deno.env.get('SITE_URL') || 'https://www.cover-me.dev').replace(/\/+$/, '')

// Subscriptions that still bill (or retry) the card, or will once a pause ends (#543).
// Checkout on top of one of these would charge the customer twice (#1).
const OPEN_STATUSES = new Set(['active', 'trialing', 'past_due', 'unpaid', 'paused'])

type Subscription = { id: string; status: string; trial_end: number | null; metadata?: Record<string, string>; schedule?: string | null }

// A free week of Pro from a /redeem link: no card, and Stripe cancels it when
// the week ends. Upgrading from one is the only checkout an open subscription allows (#112).
const GIFT_TRIAL_DAYS = '7'
const isGiftTrial = (s: Subscription) => s.status === 'trialing' && s.metadata?.gift_trial === 'true'
// Checkout's subscription_data.trial_end must be at least 48 hours away. A
// minute of slack for the time between this check and Stripe's (#112).
const MIN_TRIAL_CARRYOVER_S = 2 * 86_400 + 60

const CODE_ERRORS = {
  unknown: { status: 404, error: "This link isn't valid. Check that you copied all of it." },
  used: { status: 409, error: 'This link has already been used.' },
  expired: { status: 410, error: 'This link has expired.' },
  accountUsed: { status: 409, error: 'This account has already used a free trial.' },
}

// Marks the code used by this account in one statement, so two people can't
// both claim it. The unique redeemed_by stops a second trial on one account (#112).
async function claimCode(supabase: SupabaseClient, code: unknown, userId: string): Promise<{ note: string | null } | { status: number; error: string }> {
  if (typeof code !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(code)) return CODE_ERRORS.unknown
  const now = new Date().toISOString()
  const { data, error } = await supabase
    .from('trial_codes')
    .update({ redeemed_by: userId, redeemed_at: now })
    .eq('code', code)
    .is('redeemed_at', null)
    .gt('expires_at', now)
    .select('note')
    .maybeSingle()
  if (error?.code === '23505') return CODE_ERRORS.accountUsed
  if (error) throw new Error(`claim failed: ${error.message}`)
  if (data) return { note: data.note as string | null }

  const { data: found, error: findError } = await supabase.from('trial_codes').select('redeemed_at').eq('code', code).maybeSingle()
  if (findError) throw new Error(`code read failed: ${findError.message}`)
  return !found ? CODE_ERRORS.unknown : found.redeemed_at ? CODE_ERRORS.used : CODE_ERRORS.expired
}

const listSubscriptions = async (customer: string) =>
  (await stripe('subscriptions', { customer, status: 'all', limit: '20' }, { method: 'GET' })).data as Subscription[]

// The extension and the dashboard send the user's Supabase token, so upgrading
// never needs a website sign-in (#1).
serveHosted('billing', async (req) => {
  const cors = handleCors(req)
  if (cors) return cors

  const token = req.headers.get('Authorization')?.replace('Bearer ', '')
  if (!token) return json({ error: 'Unauthorized' }, 401)

  const supabase = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY)
  const { data: { user }, error: authError } = await supabase.auth.getUser(token)
  if (authError || !user) return json({ error: 'Invalid token' }, 401)
  reportAs(user.id)

  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const { action, plan = 'monthly', code } = await req.json().catch(() => ({})) as { action?: string; plan?: string; code?: unknown }
  if (action !== 'checkout' && action !== 'portal' && action !== 'redeem' && action !== 'offer' && action !== 'got-job') return json({ error: 'Unknown action' }, 400)
  if (plan !== 'monthly' && plan !== 'quarterly') return json({ error: 'Unknown plan' }, 400)

  // Any failure only hides the offer banner (#213).
  if (action === 'offer') {
    const endsAt = await showFirstMonthOffer(supabase, user.id)
    if (!endsAt) return json({ offer: null })
    try {
      const coupon = await stripe(`coupons/${encodeURIComponent(FIRST_MONTH_COUPON!)}`, {}, { method: 'GET' })
      return json({ offer: { endsAt, name: (coupon.name as string | null) ?? null } })
    } catch (err) {
      reportError('Offer coupon read', err)
      return json({ offer: null })
    }
  }

  const { data: row, error: rowError } = await supabase
    .from('users')
    .select('tier, stripe_customer_id')
    .eq('id', user.id)
    .single()
  if (rowError) {
    reportError('Account read', rowError)
    return json({ error: 'Could not reach billing. Please try again.' }, 500)
  }
  let customerId = (row?.stripe_customer_id as string | null) ?? null
  const price = action === 'redeem' ? 'monthly' : plan
  let claimed = false
  let trialStarted = false
  let pauseRemoved = false
  let note: string | null = null

  try {
    if (action === 'portal') {
      if (!customerId) return json({ error: 'No billing account yet.' }, 400)
      const portal = await stripe('billing_portal/sessions', { customer: customerId, return_url: `${SITE_URL}/dashboard` })
      return json({ url: portal.url })
    }

    if (action === 'got-job') {
      const open = customerId ? (await listSubscriptions(customerId)).filter((s) => OPEN_STATUSES.has(s.status) && !isGiftTrial(s)) : []
      if (!open.length) return json({ error: "You don't have a plan to end." }, 409)
      const { error } = await supabase.from('users').update({ got_job_at: new Date().toISOString() }).eq('id', user.id)
      if (error) reportError('Got-job save', error)
      let endsAt: string | null = null
      for (const sub of open) {
        // Stripe refuses cancel_at_period_end while a pause is scheduled or running, and a paused
        // plan has no paid time left to keep (#543).
        if (sub.status === 'paused') {
          await stripe(`subscriptions/${sub.id}`, {}, { method: 'DELETE' })
          continue
        }
        if (sub.schedule) {
          await stripe(`subscription_schedules/${sub.schedule}/release`, {})
          pauseRemoved = true
        }
        const ending = await stripe(`subscriptions/${sub.id}`, { cancel_at_period_end: 'true' })
        endsAt = new Date(ending.cancel_at * 1000).toISOString()
      }
      return json({ endsAt })
    }

    const isPro = row?.tier === 'hosted_pro'
    if (isPro && action === 'redeem') return json({ error: 'You are already on Pro.' }, 409)

    // A price secret that isn't set would reach Stripe as the string
    // "undefined" and come back as an opaque 502. Say which one, before any
    // customer is created (#10).
    if (!PRICES[price]) {
      reportError(`${price === 'monthly' ? 'STRIPE_PRO_PRICE_ID' : 'STRIPE_PRO_QUARTERLY_PRICE_ID'} is not set`)
      return json({ error: price === 'quarterly'
        ? "Quarterly billing isn't available yet. Choose monthly, or try again later."
        : "Billing isn't available right now. Please try again later." }, 503)
    }

    // The tier can read free while a past_due subscription still retries the
    // card, so ask Stripe. A customer deleted in Stripe gets replaced (#1).
    let replaced = false
    let giftTrial: Subscription | undefined
    let hadSubscription = false
    if (customerId) {
      try {
        const subs = await listSubscriptions(customerId)
        hadSubscription = subs.length > 0
        const open = subs.filter((s) => OPEN_STATUSES.has(s.status))
        if (action === 'checkout') giftTrial = open.find(isGiftTrial)
        if (open.some((s) => s.status === 'paused')) {
          return json({ error: 'Your Pro plan is paused. Restart it from Manage billing on your dashboard.' }, 409)
        }
        if (open.some((s) => s !== giftTrial)) {
          return json({ error: isPro
            ? 'You are already on Pro.'
            : 'You already have a subscription. Update your payment method from the dashboard.' }, 409)
        }
      } catch (err) {
        if (!(err instanceof StripeError && err.code === 'resource_missing')) throw err
        customerId = null
        replaced = true
      }
    }
    // Pro with nothing open in Stripe (set by hand, say): nothing to upgrade from (#112).
    if (isPro && !giftTrial) return json({ error: 'You are already on Pro.' }, 409)

    // Claimed before any Stripe write, so a bad code changes nothing there (#112).
    if (action === 'redeem') {
      const result = await claimCode(supabase, code, user.id)
      if ('error' in result) return json({ error: result.error }, result.status)
      claimed = true
      note = result.note
    }

    if (!customerId) {
      // The idempotency key makes a double click return the same customer. A
      // replacement needs a fresh key: Stripe replays the old one for 24 hours (#1).
      const createCustomer = (key: string) =>
        stripe('customers', { email: user.email ?? '', 'metadata[supabase_user_id]': user.id }, { idempotencyKey: key })
      const freshKey = () => `customer-${user.id}-${Date.now()}`

      let customer
      try {
        customer = await createCustomer(replaced ? freshKey() : `customer-${user.id}`)
      } catch (err) {
        if (!(err instanceof StripeError)) throw err
        // A second tab is creating the customer with the same key right now (#1).
        if (err.code === 'idempotency_key_in_use') {
          return json({ error: 'Checkout is already opening. Try again in a moment.' }, 409)
        }
        // Same key, different details (for example a changed email): new key (#1).
        if (err.code !== 'idempotency_error') throw err
        customer = await createCustomer(freshKey())
      }
      customerId = customer.id as string
      const { error } = await supabase.from('users').update({ stripe_customer_id: customerId }).eq('id', user.id)
      if (error) return json({ error: 'Could not start checkout. Please try again.' }, 500)
    }

    if (action === 'redeem') {
      // Plain trial_period_days, not Stripe's newer trial offers: those need a
      // separate offer object for the same cancel-at-the-end behaviour.
      // missing_payment_method=cancel ends a cardless trial; cancel_at_period_end
      // ends one whose customer kept a card from an old subscription, which
      // Stripe would otherwise charge. The key holds the user too: a released
      // code can go to someone else (#112).
      const sub = await stripe('subscriptions', {
        customer: customerId,
        'items[0][price]': PRICES.monthly,
        trial_period_days: GIFT_TRIAL_DAYS,
        'trial_settings[end_behavior][missing_payment_method]': 'cancel',
        cancel_at_period_end: 'true',
        'metadata[gift_trial]': 'true',
        'metadata[supabase_user_id]': user.id,
      }, { idempotencyKey: `gift-trial-${code}-${user.id}` })
      trialStarted = true
      // The webhook sets the tier from the new subscription (#112).
      return json({ trialEnd: new Date(sub.trial_end * 1000).toISOString(), note })
    }

    // Upgrading from a gift trial: billing starts when the trial would have
    // ended, if Stripe allows it, and the webhook cancels the trial once paid (#112).
    const carryTrial = giftTrial?.trial_end && giftTrial.trial_end - Date.now() / 1000 >= MIN_TRIAL_CARRYOVER_S

    // The first-month offer: opening checkout makes it available a day later
    // (so today's checkout is full price), and a monthly checkout while it's
    // available takes the coupon off, for a customer Stripe has never billed.
    // Only a monthly checkout counts as showing it (#213).
    await openFirstMonthOffer(supabase, user.id)
    const discount = price === 'monthly' && !hadSubscription && Boolean(await showFirstMonthOffer(supabase, user.id))
    const createSession = (withDiscount: boolean) => stripe('checkout/sessions', {
      mode: 'subscription',
      customer: customerId!,
      'line_items[0][price]': PRICES[price],
      'line_items[0][quantity]': '1',
      'metadata[supabase_user_id]': user.id,
      ...(giftTrial && { 'metadata[gift_trial_subscription]': giftTrial.id }),
      ...(carryTrial && { 'subscription_data[trial_end]': String(giftTrial!.trial_end) }),
      ...(withDiscount && { 'discounts[0][coupon]': FIRST_MONTH_COUPON! }),
      // Nothing is charged today on a carried-over trial: the page names the first payment (#112).
      success_url: carryTrial ? `${SITE_URL}/upgraded?first=${giftTrial!.trial_end}` : `${SITE_URL}/upgraded`,
      cancel_url: `${SITE_URL}/dashboard?upgrade=1`,
    })
    let session
    try {
      session = await createSession(discount)
    } catch (err) {
      // A coupon Stripe won't apply (deleted, expired, used up, a typo in the
      // secret) mustn't block the upgrade: check out at full price instead (#213).
      if (!discount || !(err instanceof StripeError) || err.status !== 400) throw err
      reportError('Coupon rejected', err)
      session = await createSession(false)
    }
    return json({ url: session.url })
  } catch (err) {
    reportError(`Stripe ${action}`, err)
    return json({ error: pauseRemoved
      ? "Your pause was removed, but your plan hasn't ended and will still renew. Please try again."
      : 'Could not reach billing. Please try again.' }, 502)
  } finally {
    // ponytail: a timeout after Stripe did create the trial also releases the
    // code (one stray free week at worst); keep the claim on unclear errors if
    // that ever matters.
    if (claimed && !trialStarted) {
      const { error } = await supabase.from('trial_codes').update({ redeemed_by: null, redeemed_at: null }).eq('code', code).eq('redeemed_by', user.id)
      if (error) reportError('Gift link release', error)
    }
  }
})
