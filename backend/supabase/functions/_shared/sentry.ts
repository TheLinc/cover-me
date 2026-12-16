import { AsyncLocalStorage } from 'node:async_hooks'
import { json } from './cors.ts'
import { describeError, stackFrames } from './scrub.ts'

declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void }

const current = new AsyncLocalStorage<{ fn: string; userId?: string; reported?: boolean }>()

// Deno.serve for functions only Hosted accounts reach. The privacy policy says own-key requests
// never go to Sentry, so scrape and site-request don't use it, nor does ats-check, which the
// policy's Sentry entry doesn't cover (#184).
export function serveHosted(fn: string, handler: (req: Request) => Promise<Response>) {
  Deno.serve((req) => current.run({ fn }, async () => {
    try {
      const res = await handler(req)
      if (res.status >= 500 && !current.getStore()!.reported) {
        reportError(`HTTP ${res.status}`, (await res.clone().json().catch(() => null))?.error)
      }
      return res
    } catch (err) {
      reportError('Uncaught', err)
      return json({ error: 'Something went wrong. Please try again.' }, 500)
    }
  }))
}

export function reportAs(userId: string) {
  const request = current.getStore()
  if (request) request.userId = userId
}

// Logs the error, and inside serveHosted sends it to Sentry too (#184).
export function reportError(where: string, err?: unknown) {
  const request = current.getStore()
  const { type, message } = describeError(err)
  const value = message ? `${where}: ${message}` : where
  console.error(`[${request?.fn ?? 'shared'}] ${type}: ${value}`)
  // The user pressed Cancel (#482).
  if (!request || type === 'AbortError') return
  request.reported = true
  const frames = stackFrames(err)
  EdgeRuntime.waitUntil(send({
    event_id: crypto.randomUUID().replaceAll('-', ''),
    timestamp: Date.now() / 1000,
    platform: 'node',
    level: 'error',
    // SENTRY_DSN is set only in production (#184).
    environment: 'production',
    tags: { function: request.fn, region: Deno.env.get('SB_REGION') ?? 'unknown' },
    ...(request.userId && { user: { id: request.userId } }),
    fingerprint: [request.fn, where, type, message.replace(/\d+/g, '0')],
    exception: { values: [{ type, value, ...(frames.length && { stacktrace: { frames } }) }] },
    sdk: { name: 'cover-me.fetch', version: '1.0.0', settings: { infer_ip: 'never' } },
  }))
}

// https://develop.sentry.dev/sdk/foundations/envelopes/
async function send(event: { event_id: string } & Record<string, unknown>) {
  const dsn = Deno.env.get('SENTRY_DSN')
  if (!dsn) return
  try {
    const { protocol, host, username, pathname } = new URL(dsn)
    const res = await fetch(`${protocol}//${host}/api${pathname}/envelope/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-sentry-envelope',
        'X-Sentry-Auth': `Sentry sentry_version=7, sentry_client=cover-me/1.0.0, sentry_key=${username}`,
      },
      body: `${JSON.stringify({ event_id: event.event_id })}\n{"type":"event"}\n${JSON.stringify(event)}\n`,
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) console.error(`Sentry: ${res.status}`)
  } catch {
    console.error('Sentry: send failed')
  }
}
