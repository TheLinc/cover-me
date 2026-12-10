import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase', () => ({ createClient: () => ({ auth: {} }) }))

const { ConfirmCode, codeErrorMessage } = await import('./ConfirmCode')

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/\s+/g, ' ')
const props = { email: 'new@example.com', emailRedirectTo: 'http://localhost:3100/auth', onDone: () => {}, onSignIn: () => {}, onStartOver: () => {} }

describe('ConfirmCode (#534)', () => {
  it('asks for the code sent to the new address, with a labelled field', () => {
    const html = renderToStaticMarkup(h(ConfirmCode, props))
    expect(text(html)).toContain('We emailed a 6-digit code to new@example.com')
    expect(html).toMatch(/<label[^>]*for="signup-code"[^>]*>6-digit code<\/label>/)
    expect(html).toMatch(/<input[^>]*id="signup-code"[^>]*autoComplete="one-time-code"/i)
  })

  it('holds Send a new code for a minute after the email went out', () => {
    const html = renderToStaticMarkup(h(ConfirmCode, props))
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Send a new code \(60 s\)<\/button>/)
  })

  it('shows an error it was opened with, such as a refused resend', () => {
    const html = renderToStaticMarkup(h(ConfirmCode, { ...props, initialError: 'For security purposes, you can only request this after 41 seconds.' }))
    expect(html).toMatch(/role="alert"[^>]*>For security purposes, you can only request this after 41 seconds\.</)
  })

  it('opened after a resend that failed, lets the user try Send a new code at once', () => {
    const html = renderToStaticMarkup(h(ConfirmCode, { ...props, initialError: 'Network error' }))
    expect(html).toMatch(/<button(?![^>]*disabled="")[^>]*>Send a new code<\/button>/)
  })

  it('says a wrong, old or expired code should be the newest one, and passes other errors through', () => {
    expect(codeErrorMessage({ code: 'otp_expired', message: 'Token has expired or is invalid' })).toBe("That code didn't work. Use the newest code from your email, or send a new one. If your email is already confirmed, sign in instead.")
    expect(codeErrorMessage({ code: 'over_request_rate_limit', message: 'Request rate limit reached' })).toBe('Request rate limit reached')
  })
})
