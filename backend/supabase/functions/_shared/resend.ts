import { reportError } from './sentry.ts'

const RESEND_API_BASE = (Deno.env.get('RESEND_API_BASE') || 'https://api.resend.com').replace(/\/+$/, '')
// Resend allows 2 requests a second by default (#113).
export const SEND_GAP_MS = 550

type Email = { from?: string; reply_to?: string; to: string[]; subject: string; text: string; html?: string; headers?: Record<string, string> }

// Sent as the developer, so replies reach them, unless build names another sender (#113, #195, #610). build runs
// inside the try, so its failure ends one send, not the batch. 'unknown': no
// answer from Resend (the email may have gone out) or build failed.
export async function sendEmail(tag: string, build: () => Promise<Email> | Email): Promise<'sent' | 'refused' | 'unknown'> {
  try {
    const res = await fetch(`${RESEND_API_BASE}/emails`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${Deno.env.get('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: 'Lincoln from Cover Me <lincoln@cover-me.dev>', reply_to: 'lincoln@cover-me.dev', ...(await build()) }),
      // So one stuck send can't push a batch past the function time limit (#113).
      signal: AbortSignal.timeout(15_000),
    })
    if (res.ok) return 'sent'
    reportError(`${tag} email: Resend answered ${res.status}`)
    return 'refused'
  } catch (err) {
    reportError(`${tag} email`, err)
    return 'unknown'
  }
}
