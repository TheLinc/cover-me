import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { secretMatches } from '../_shared/secret.ts'
import { json } from '../_shared/cors.ts'
import { unsubscribeHeaders, unsubscribeUrl } from '../_shared/email-consent.ts'
import { SEND_GAP_MS, sendEmail } from '../_shared/resend.ts'
import { nudgeEmail, type Version } from './email.ts'
import { reportError, serveHosted } from '../_shared/sentry.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SUPABASE_SECRET_KEY = Deno.env.get('SERVICE_KEY')!
const SITE_URL = (Deno.env.get('SITE_URL') || 'https://www.cover-me.dev').replace(/\/+$/, '')

// The one-day follow-up (#113). The daily workflow (.github/workflows/nudge.yml)
// POSTs here with NUDGE_SECRET. Who gets it is nudge_candidates() (migration
// 024), which goes through can_email(..., 'onboarding'). Unsubscribing is
// email-preferences' job; this only links to it.
// Sends nothing until the NUDGE_ENABLED secret is "true".
serveHosted('nudge', async (req) => {
  if (!(await secretMatches(req.headers.get('Authorization')?.replace(/^Bearer /, ''), Deno.env.get('NUDGE_SECRET')))) return json({ error: 'Invalid token' }, 401)
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const sent = { resume: 0, no_resume: 0 }
  if (Deno.env.get('NUDGE_ENABLED') !== 'true') return json({ enabled: false, sent, failed: 0 })

  const supabase = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY)
  const { data: candidates, error } = await supabase.rpc('nudge_candidates')
  if (error) {
    reportError('Candidates read', error)
    return json({ error: 'Could not read candidates' }, 500)
  }

  let failed = 0
  for (const [i, c] of (candidates as Candidate[]).entries()) {
    if (i > 0) await new Promise((r) => setTimeout(r, SEND_GAP_MS))
    // Claimed first, so the email goes out at most once even if a write fails
    // or two runs overlap (#113). Only a send Resend refused frees the claim
    // for the next run; after a timeout it may have gone out, so it stays.
    const { data: claimed, error: claimError } = await supabase.from('users').update({ nudge_sent_at: new Date().toISOString() })
      .eq('id', c.user_id).is('nudge_sent_at', null).select('id')
    if (claimError) {
      reportError('Claim', claimError)
      failed++
      continue
    }
    if (!claimed?.length) continue
    const version: Version = c.has_resume ? 'resume' : 'no_resume'
    const outcome = await send(c, version)
    if (outcome === 'sent') {
      sent[version]++
      continue
    }
    failed++
    if (outcome === 'refused') {
      const { error: releaseError } = await supabase.from('users').update({ nudge_sent_at: null }).eq('id', c.user_id)
      if (releaseError) reportError('Claim release', releaseError)
    }
  }

  // Only counts, never who: logs stay free of personal data (#113).
  console.log(`[nudge] sent resume=${sent.resume} no_resume=${sent.no_resume} failed=${failed}`)
  return json({ enabled: true, sent, failed })
})

type Candidate = { user_id: string; email: string; has_resume: boolean }

function send({ user_id: userId, email }: Candidate, version: Version) {
  return sendEmail('nudge', async () => ({
    to: [email],
    ...nudgeEmail(version, await unsubscribeUrl(userId), SITE_URL),
    headers: await unsubscribeHeaders(userId),
  }))
}
