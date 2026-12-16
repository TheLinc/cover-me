import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { secretMatches } from '../_shared/secret.ts'
import { json } from '../_shared/cors.ts'
import { unsubscribeHeaders, unsubscribeUrl } from '../_shared/email-consent.ts'
import { SEND_GAP_MS, sendEmail } from '../_shared/resend.ts'
import { mailingAddress, setupEmail } from '../_shared/setup-email.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SUPABASE_SECRET_KEY = Deno.env.get('SERVICE_KEY')!
const SITE_URL = (Deno.env.get('SITE_URL') || 'https://www.cover-me.dev').replace(/\/+$/, '')

// The next-day reminder (#113). The signup-reminder cron job (migration 041)
// POSTs here with NUDGE_SECRET. Who gets it is nudge_candidates() (migration
// 041), which goes through can_email(..., 'onboarding'). Unsubscribing is
// email-preferences' job; this only links to it.
// Sends nothing until the NUDGE_ENABLED secret is "true" and MAILING_ADDRESS is set.
Deno.serve(async (req) => {
  if (!(await secretMatches(req.headers.get('Authorization')?.replace(/^Bearer /, ''), Deno.env.get('NUDGE_SECRET')))) return json({ error: 'Invalid token' }, 401)
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const sent = { resume: 0, no_resume: 0 }
  if (Deno.env.get('NUDGE_ENABLED') !== 'true' || !mailingAddress()) return json({ enabled: false, sent, failed: 0 })

  const supabase = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY)
  const { data: candidates, error } = await supabase.rpc('nudge_candidates')
  if (error) {
    console.error('[nudge] candidates:', error.message)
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
      console.error('[nudge] claim:', claimError.message)
      failed++
      continue
    }
    if (!claimed?.length) continue
    const version = c.has_resume ? 'resume' : 'no_resume'
    const outcome = await send(c, version)
    if (outcome === 'sent') {
      sent[version]++
      continue
    }
    failed++
    if (outcome === 'refused') {
      const { error: releaseError } = await supabase.from('users').update({ nudge_sent_at: null }).eq('id', c.user_id)
      if (releaseError) console.error('[nudge] release:', releaseError.message)
    }
  }

  // Only counts, never who: logs stay free of personal data (#113).
  console.log(`[nudge] sent resume=${sent.resume} no_resume=${sent.no_resume} failed=${failed}`)
  return json({ enabled: true, sent, failed })
})

type Candidate = { user_id: string; email: string; has_resume: boolean }

function send({ user_id: userId, email }: Candidate, version: 'resume' | 'no_resume') {
  return sendEmail('nudge', async () => ({
    to: [email],
    ...setupEmail(version, { site: SITE_URL, unsubscribe: await unsubscribeUrl(userId), address: mailingAddress() }),
    headers: await unsubscribeHeaders(userId),
  }))
}
