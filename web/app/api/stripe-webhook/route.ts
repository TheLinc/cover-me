import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import * as Sentry from '@sentry/nextjs'
import { createClient } from '@supabase/supabase-js'
import { handleStripeEvent, isGiftTrial } from '@/lib/stripe-tier'

// The custom reason on Stripe's cancel page. Renaming it there stops these hires from being saved (#543).
const HIRED_REASON = 'I got a new job'

export async function POST(req: NextRequest) {
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)
  const adminSupabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!,
  )

  const body = await req.text()
  const sig = req.headers.get('stripe-signature')!

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET!)
  } catch (err) {
    console.error('[stripe-webhook] Signature verification failed:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  const ok = await handleStripeEvent(event, {
    listStatuses: async (customer) => {
      const subs = await stripe.subscriptions.list({ customer, status: 'all', limit: 100 })
      return subs.data.map((s) => s.status)
    },
    setTier: async (customerId, tier, readAt) => {
      const { error } = await adminSupabase.rpc('set_tier_if_newer', {
        p_customer_id: customerId,
        p_tier: tier,
        p_read_at: readAt.toISOString(),
      })
      return { error: error?.message ?? null }
    },
    linkCustomer: async (userId, customerId) => {
      const { error } = await adminSupabase.from('users').update({ stripe_customer_id: customerId }).eq('id', userId)
      return { error: error?.message ?? null }
    },
    cancelGiftTrial: async (id) => {
      try {
        const sub = await stripe.subscriptions.retrieve(id)
        // Only ever a gift trial; one already ended by a retried event is left alone (#112).
        if (isGiftTrial(sub)) await stripe.subscriptions.cancel(id)
        return { error: null }
      } catch (err) {
        return { error: err instanceof Error ? err.message : 'cancel failed' }
      }
    },
    saveHire: async (customerId, reasonId, at) => {
      try {
        const reason = await stripe.rawRequest('GET', `/v1/billing/feedback_options/${reasonId}`, undefined, { apiVersion: '2026-09-30.endive' }) as { description?: string }
        if (reason.description !== HIRED_REASON) return { error: null }
        const { error } = await adminSupabase.from('users').update({ got_job_at: at.toISOString() }).eq('stripe_customer_id', customerId)
        return { error: error?.message ?? null }
      } catch (err) {
        return { error: err instanceof Error ? err.message : 'reason lookup failed' }
      }
    },
    thank: async (sessionId) => {
      const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/pro-thanks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.PRO_THANKS_SECRET}` },
        body: JSON.stringify({ session_id: sessionId }),
        signal: AbortSignal.timeout(10_000),
      }).catch(() => null)
      if (res?.ok) return
      // A mismatched PRO_THANKS_SECRET would otherwise lose every new subscriber's email in silence (#578).
      Sentry.captureMessage('pro-thanks failed', {
        level: 'error',
        tags: { pro_thanks_status: String(res?.status ?? 'no answer') },
        extra: { stripe_event_id: event.id },
      })
      throw new Error(`pro-thanks answered ${res?.status ?? 'nothing'}`)
    },
  })

  if (!ok) {
    console.error('[stripe-webhook] Update failed for event', event.id, event.type)
    // A 500 isn't thrown, so onRequestError never sees it, and an event that keeps
    // failing leaves a subscriber on the wrong plan (#183). No customer data.
    Sentry.captureMessage('stripe-webhook update failed', {
      level: 'error',
      tags: { stripe_event_type: event.type },
      extra: { stripe_event_id: event.id },
    })
    return NextResponse.json({ error: 'Update failed' }, { status: 500 })
  }
  return NextResponse.json({ received: true })
}
