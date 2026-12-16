import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { handleCors, json } from '../_shared/cors.ts'
import { canEmail, unsubscribeHeaders, unsubscribeUrl } from '../_shared/email-consent.ts'
import { sendEmail } from '../_shared/resend.ts'
import { mailingAddress, setupEmail } from '../_shared/setup-email.ts'

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SERVICE_KEY')!)
const SITE_URL = (Deno.env.get('SITE_URL') || 'https://www.cover-me.dev').replace(/\/+$/, '')

const MAX_SENDS = 4
const NEW_ACCOUNT_MS = 24 * 60 * 60_000

// Emails the install link to the caller's own address (#610):
//   POST { again: false }  the phone dashboard, on load: a new account's first send, once
//   POST { again: true }   the button
// Replies { emailed, left }: whether the link has ever been sent, and how many sends remain.
Deno.serve(async (req) => {
  const cors = handleCors(req)
  if (cors) return cors
  const token = req.headers.get('Authorization')?.replace('Bearer ', '')
  if (!token) return json({ error: 'Unauthorized' }, 401)
  const { data: { user }, error: authError } = await supabase.auth.getUser(token)
  if (authError || !user?.email) return json({ error: 'Invalid token' }, 401)
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  const to = user.email
  const again = (await req.json().catch(() => null) as { again?: unknown } | null)?.again === true

  const { data: account, error } = await supabase.from('users').select('created_at, install_email_count, install_email_sent_at').eq('id', user.id).single()
  if (error) {
    console.error('[install-link] read:', error.code)
    return json({ error: "Couldn't send the email. Please try again." }, 500)
  }
  const count = account.install_email_count as number
  const status = (sends: number) => json({ emailed: sends > 0, left: MAX_SENDS - sends })

  if (!again && (count > 0 || Date.now() - Date.parse(account.created_at) > NEW_ACCOUNT_MS)) return status(count)
  if (count >= MAX_SENDS) return json({ error: "That's the most we can send.", left: 0 }, 429)
  if (!(await canEmail(supabase, user.id, 'onboarding'))) {
    return again ? json({ error: "You've unsubscribed from our emails, so we can't send it." }, 409) : status(count)
  }
  const address = mailingAddress()
  if (!address) {
    console.error('[install-link] MAILING_ADDRESS is not set')
    return json({ error: "Email isn't working right now." }, 503)
  }

  // Claimed first, as in nudge (#113). Matching the count read above lets only one of two overlapping calls send.
  const { data: claimed, error: claimError } = await supabase.from('users')
    .update({ install_email_count: count + 1, install_email_sent_at: new Date().toISOString() })
    .eq('id', user.id).eq('install_email_count', count).select('id')
  if (claimError) {
    console.error('[install-link] claim:', claimError.code)
    return json({ error: "Couldn't send the email. Please try again." }, 500)
  }
  if (!claimed.length) return status(count + 1)

  const outcome = await sendEmail('install-link', async () => ({
    to: [to],
    ...setupEmail('install', { site: SITE_URL, unsubscribe: await unsubscribeUrl(user.id), address }),
    headers: await unsubscribeHeaders(user.id),
  }))
  if (outcome === 'sent') return status(count + 1)
  if (outcome === 'refused') {
    const { error: releaseError } = await supabase.from('users')
      .update({ install_email_count: count, install_email_sent_at: account.install_email_sent_at })
      .eq('id', user.id).eq('install_email_count', count + 1)
    if (releaseError) console.error('[install-link] release:', releaseError.code)
  }
  return json({ error: "Couldn't send the email. Please try again." }, 502)
})
