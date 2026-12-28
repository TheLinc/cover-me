// Stops any running `pnpm functions:serve`; restart it afterwards (https://github.com/TheLinc/cover-me/commit/f2256d02).

import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { join } from 'node:path'
import { BACKEND, killTree, localStatus, publishableKey, serviceKey, supabaseAsync } from './lib.mjs'

// Windows can reserve a fixed port's range for Hyper-V/WSL on reboot (https://github.com/TheLinc/cover-me/commit/766833f9).
export async function freePort() {
  const srv = createServer()
  await new Promise((resolve) => srv.listen(0, '0.0.0.0', resolve))
  const { port } = srv.address()
  await new Promise((resolve) => srv.close(resolve))
  return String(port)
}

// A function's own JSON rejecting the anon JWT means it's up. Warming each here keeps
// cold starts out of the first test that calls it (https://github.com/TheLinc/cover-me/commit/766833f9).
const FUNCTIONS = ['resume', 'generate', 'tailor', 'letters', 'applications', 'billing', 'email-preferences', 'nudge', 'support', 'install-link']

export async function serveTestFunctions(mockPort) {
  const status = localStatus()
  const secrets = {
    ENCRYPTION_KEY: randomBytes(32).toString('hex'),
    NUDGE_SECRET: randomBytes(32).toString('hex'),
    PRO_THANKS_SECRET: randomBytes(32).toString('hex'),
    EMAIL_TOKEN_SECRET: randomBytes(32).toString('hex'),
    // `STRIPE_FIRST_MONTH_COUPON_ID= pnpm test:functions` tests with the coupon unset (#213).
    STRIPE_FIRST_MONTH_COUPON_ID: process.env.STRIPE_FIRST_MONTH_COUPON_ID ?? 'coupon_mock_first_month',
    // `SENTRY_DSN= pnpm test:functions` tests with it unset; a real DSN in the shell is never used (#184).
    SENTRY_DSN: process.env.SENTRY_DSN === '' ? '' : `http://mockkey@host.docker.internal:${mockPort}/1`,
  }
  const envFile = join(BACKEND, 'supabase', 'functions', '.env.test')
  writeFileSync(envFile, [
    `SERVICE_KEY=${serviceKey(status)}`,
    `ENCRYPTION_KEY=${secrets.ENCRYPTION_KEY}`,
    `EMAIL_TOKEN_SECRET=${secrets.EMAIL_TOKEN_SECRET}`,
    'ANTHROPIC_API_KEY=mock-key',
    'ANTHROPIC_CHECKER_API_KEY=mock-checker-key',
    'TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA',
    `TURNSTILE_VERIFY_URL=http://host.docker.internal:${mockPort}/turnstile/v0/siteverify`,
    'TURNSTILE_HOSTNAMES=localhost',
    `ANTHROPIC_BASE_URL=http://host.docker.internal:${mockPort}`,
    'DEBUG_MODE=false',
    'STRIPE_SECRET_KEY=sk_test_mock',
    'STRIPE_PRO_PRICE_ID=price_mock_pro',
    'STRIPE_PRO_QUARTERLY_PRICE_ID=price_mock_pro_quarterly',
    `STRIPE_FIRST_MONTH_COUPON_ID=${secrets.STRIPE_FIRST_MONTH_COUPON_ID}`,
    `STRIPE_API_BASE=http://host.docker.internal:${mockPort}`,
    'SITE_URL=http://localhost:3000',
    `NUDGE_SECRET=${secrets.NUDGE_SECRET}`,
    'NUDGE_ENABLED=true',
    `PRO_THANKS_SECRET=${secrets.PRO_THANKS_SECRET}`,
    'RESEND_API_KEY=re_mock',
    `RESEND_API_BASE=http://host.docker.internal:${mockPort}`,
    'POSTHOG_KEY=phc_mock',
    `POSTHOG_HOST=http://host.docker.internal:${mockPort}`,
    'POSTHOG_SITE_SURVEY_ID=survey_mock',
    `SENTRY_DSN=${secrets.SENTRY_DSN}`,
  ].join('\n') + '\n')

  // Stopping a serve leaves its container up, still pointed at the last run's mock port, and the
  // warm-up below would take its answers for the new serve's (#482).
  spawnSync('docker', ['rm', '-f', 'supabase_edge_runtime_cover-me'], { stdio: 'ignore' })
  console.log('Serving functions with the test env…')
  const serve = supabaseAsync(['functions', 'serve', '--env-file', envFile], { stdio: ['ignore', 'pipe', 'pipe'] })
  let log = ''
  serve.stdout.on('data', (d) => (log += d))
  serve.stderr.on('data', (d) => (log += d))
  const stop = () => killTree(serve)
  process.on('SIGINT', () => { stop(); process.exit(130) })

  const deadline = Date.now() + 180_000
  const pending = new Set(FUNCTIONS)
  while (Date.now() < deadline && serve.exitCode === null && pending.size > 0) {
    for (const name of pending) {
      try {
        const res = await fetch(`${status.API_URL}/functions/v1/${name}`, {
          headers: { Authorization: `Bearer ${status.ANON_KEY}`, apikey: status.ANON_KEY },
        })
        if (res.status === 401 && (await res.text()).includes('Invalid token')) pending.delete(name)
      } catch {
        continue
      }
    }
    if (pending.size > 0) await new Promise((r) => setTimeout(r, 1000))
  }
  if (pending.size > 0) {
    stop()
    console.error(`Functions did not start (${[...pending].join(', ')}). \`supabase functions serve\` output:\n` + log)
    process.exit(1)
  }
  return { status, serviceKey: serviceKey(status), publishableKey: publishableKey(status), secrets, stop, log: () => log }
}
