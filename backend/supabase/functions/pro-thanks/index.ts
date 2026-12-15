import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { json } from '../_shared/cors.ts'
import { sendEmail } from '../_shared/resend.ts'
import { secretMatches } from '../_shared/secret.ts'
import { stripe, StripeError } from '../_shared/stripe.ts'
import { type Limits, proThanksEmail } from './email.ts'

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SERVICE_KEY')!)
const SITE_URL = (Deno.env.get('SITE_URL') || 'https://www.cover-me.dev').replace(/\/+$/, '')
const SESSION_ID = /^cs_[A-Za-z0-9_]{1,250}$/

// Called by the web app's Stripe webhook with PRO_THANKS_SECRET (#578), so strangers can't
// spend the account's Stripe rate limit. Logs carry no user or session.
Deno.serve(async (req) => {
  if (!(await secretMatches(req.headers.get('Authorization')?.replace(/^Bearer /, ''), Deno.env.get('PRO_THANKS_SECRET')))) return json({ error: 'Invalid token' }, 401)
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  const sessionId = (await req.json().catch(() => null) as { session_id?: unknown } | null)?.session_id
  if (typeof sessionId !== 'string' || !SESSION_ID.test(sessionId)) return json({ error: 'Invalid session' }, 400)

  let session: { status?: string; metadata?: Record<string, string> }
  try {
    session = await stripe(`checkout/sessions/${sessionId}`, {}, { method: 'GET' })
  } catch (err) {
    if (err instanceof StripeError && err.status === 404) return json({ sent: false })
    console.error('[pro-thanks] stripe:', err instanceof StripeError ? err.status : 'no answer')
    return json({ error: 'Could not read the session' }, 502)
  }
  const userId = session.metadata?.supabase_user_id
  if (session.status !== 'complete' || !userId) return json({ sent: false })

  const [{ data: { user }, error: userError }, { data: limits, error: limitsError }] = await Promise.all([
    supabase.auth.admin.getUserById(userId),
    supabase.rpc('generation_limits'),
  ])
  if ((userError && userError.status !== 404) || limitsError) {
    console.error('[pro-thanks] read:', userError?.status ?? limitsError?.code)
    return json({ error: 'Could not read the account' }, 500)
  }
  const to = user?.email
  if (!to) return json({ sent: false })

  // Only a refusal frees the claim; after a timeout the email may have gone out (#113).
  const { data: claimed, error: claimError } = await supabase.from('users').update({ pro_thanks_sent_at: new Date().toISOString() })
    .eq('id', userId).is('pro_thanks_sent_at', null).select('id')
  if (claimError) {
    console.error('[pro-thanks] claim:', claimError.code)
    return json({ error: 'Could not claim' }, 500)
  }
  if (!claimed?.length) return json({ sent: false })

  const outcome = await sendEmail('pro-thanks', () => ({ to: [to], ...proThanksEmail(limits as Limits, SITE_URL) }))
  if (outcome === 'sent') return json({ sent: true })
  if (outcome === 'refused') {
    const { error } = await supabase.from('users').update({ pro_thanks_sent_at: null }).eq('id', userId)
    if (error) console.error('[pro-thanks] release:', error.code)
  }
  return json({ sent: false }, 502)
})
