// Sends one of the developer's emails through the real Resend, so it can be checked in an
// inbox before it ships (#578). Nudge previews have a dead unsubscribe link and no
// List-Unsubscribe headers: those need a real user and EMAIL_TOKEN_SECRET.
import { sendEmail } from '../supabase/functions/_shared/resend.ts'
import { nudgeEmail } from '../supabase/functions/nudge/email.ts'
import { proThanksEmail } from '../supabase/functions/pro-thanks/email.ts'
import { PLAN_LIMITS } from '../../web/lib/limits.ts'

const SITE = 'https://www.cover-me.dev'
const UNSUBSCRIBE = `${SITE}/unsubscribe?token=preview`
const EMAILS = {
  'pro-thanks': () => proThanksEmail(PLAN_LIMITS, SITE),
  'nudge-resume': () => nudgeEmail('resume', UNSUBSCRIBE, SITE),
  'nudge-no-resume': () => nudgeEmail('no_resume', UNSUBSCRIBE, SITE),
}

const [name, to] = Deno.args
const build = EMAILS[name as keyof typeof EMAILS]
if (!build || !to?.includes('@') || !Deno.env.get('RESEND_API_KEY')) {
  console.error(`Usage: RESEND_API_KEY=re_... pnpm email:preview <${Object.keys(EMAILS).join('|')}> <to>`)
  Deno.exit(2)
}
const outcome = await sendEmail('email-preview', () => ({ to: [to], ...build() }))
console.log(`${name} to ${to}: ${outcome}`)
if (outcome !== 'sent') Deno.exit(1)
