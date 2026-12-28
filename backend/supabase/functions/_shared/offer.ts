// The first-month offer (#213, migration 030), for generate, tailor and
// billing. A Stripe coupon, so the amount lives in Stripe and not in this
// public repo. Unset turns the whole offer off.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0'
import { reportError } from './sentry.ts'

export const FIRST_MONTH_COUPON = Deno.env.get('STRIPE_FIRST_MONTH_COUPON_ID')

export async function openFirstMonthOffer(supabase: SupabaseClient, userId: string): Promise<void> {
  if (!FIRST_MONTH_COUPON) return
  const { error } = await supabase.rpc('open_first_month_offer', { p_user_id: userId })
  if (error) reportError('First-month offer', error)
}

// The first time it's shown or applied starts its 7 days (#213).
export async function showFirstMonthOffer(supabase: SupabaseClient, userId: string): Promise<string | null> {
  if (!FIRST_MONTH_COUPON) return null
  const { data, error } = await supabase.rpc('show_first_month_offer', { p_user_id: userId })
  if (error) reportError('First-month offer', error)
  return (data as string | null) ?? null
}
