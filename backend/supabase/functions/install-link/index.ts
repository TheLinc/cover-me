import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { handleCors, json } from '../_shared/cors.ts'
import { canEmail, unsubscribeHeaders, unsubscribeUrl } from '../_shared/email-consent.ts'
import { sendEmail } from '../_shared/resend.ts'
import { setupEmail } from '../_shared/setup-email.ts'
import { reportAs, reportError, serveHosted } from '../_shared/sentry.ts'

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SERVICE_KEY')!)
const SITE_URL = (Deno.env.get('SITE_URL') || 'https://www.cover-me.dev').replace(/\/+$/, '')

const MAX_SENDS = 4
const NEW_ACCOUNT_MS = 24 * 60 * 60_000

serveHosted('install-link', async (req) => {
  const cors = handleCors(req)
  if (cors) return cors
  const token = req.headers.get('Authorization')?.replace('Bearer ', '')
  if (!token) return json({ error: 'Unauthorized' }, 401)
  const { data: { user }, error: authError } = await supabase.auth.getUser(token)
  if (authError || !user?.email) return json({ error: 'Invalid token' }, 401)
  reportAs(user.id)
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  const to = user.email
  const again = (await req.json().catch(() => null) as { again?: unknown } | null)?.again === true

  const { data: account, error } = await supabase.from('users').select('created_at, install_email_count, install_email_sent_at').eq('id', user.id).single()
  if (error) {
    reportError('Read', error)
    return json({ error: "Couldn't send the email. Please try again." }, 500)
  }
  const count = account.install_email_count as number
  const status = (sends: number) => json({ emailed: sends > 0, left: MAX_SENDS - sends })

  if (!again && (count > 0 || Date.now() - Date.parse(account.created_at) > NEW_ACCOUNT_MS)) return status(count)
  if (count >= MAX_SENDS) return json({ error: "That's the most we can send.", left: 0 }, 429)
  if (!(await canEmail(supabase, user.id, 'onboarding'))) {
    return again ? json({ error: "You've unsubscribed from our emails, so we can't send it." }, 409) : status(count)
  }
  // Claimed first, as in nudge (#113).
  const { data: claimed, error: claimError } = await supabase.from('users')
    .update({ install_email_count: count + 1, install_email_sent_at: new Date().toISOString() })
    .eq('id', user.id).eq('install_email_count', count).select('id')
  if (claimError) {
    reportError('Claim', claimError)
    return json({ error: "Couldn't send the email. Please try again." }, 500)
  }
  if (!claimed.length) return status(count + 1)

  const outcome = await sendEmail('install-link', async () => ({
    to: [to],
    ...setupEmail('install', { site: SITE_URL, unsubscribe: await unsubscribeUrl(user.id) }),
    headers: await unsubscribeHeaders(user.id),
  }))
  if (outcome === 'sent') return status(count + 1)
  if (outcome === 'refused') {
    const { error: releaseError } = await supabase.from('users')
      .update({ install_email_count: count, install_email_sent_at: account.install_email_sent_at })
      .eq('id', user.id).eq('install_email_count', count + 1)
    if (releaseError) reportError('Claim release', releaseError)
  }
  return json({ error: "Couldn't send the email. Please try again." }, 502)
})
