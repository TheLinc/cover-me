// Sends one of the developer's emails through the real Resend, so it can be checked in an
// inbox before it ships (#578). All but pro-thanks have a dead unsubscribe link and no
// List-Unsubscribe headers: those need a real user and EMAIL_TOKEN_SECRET.
import { sendEmail } from '../supabase/functions/_shared/resend.ts'
import { setupEmail } from '../supabase/functions/_shared/setup-email.ts'
import { proThanksEmail } from '../supabase/functions/pro-thanks/email.ts'
import { PLAN_LIMITS } from '../../web/lib/limits.ts'

const SITE = 'https://www.cover-me.dev'
const LINKS = { site: SITE, unsubscribe: `${SITE}/unsubscribe?token=preview`, address: Deno.env.get('MAILING_ADDRESS') ?? '(MAILING_ADDRESS is not set)' }
const EMAILS = {
  'pro-thanks': () => proThanksEmail(PLAN_LIMITS, SITE),
  'install-link': () => setupEmail('install', LINKS),
  'nudge-resume': () => setupEmail('resume', LINKS),
  'nudge-no-resume': () => setupEmail('no_resume', LINKS),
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
