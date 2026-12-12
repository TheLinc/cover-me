import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { EmailConfirmed } from './EmailConfirmed'

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/\s+/g, ' ')
const buttons = (html: string) => [...html.matchAll(/<button[^>]*>(.*?)<\/button>/g)].map((m) => text(m[1]).trim())

describe('EmailConfirmed', () => {
  it('sends someone who signed up in the extension back to it (#458)', () => {
    const html = renderToStaticMarkup(h(EmailConfirmed, { accountEmail: 'a@b.co', next: null, from: 'extension' }))
    expect(text(html)).toContain('Go back to the Cover Me tab and sign in.')
    expect(buttons(html)).toEqual(['Go to dashboard'])
  })

  it("points someone who signed up in the popup, which has closed, to the toolbar button (#458)", () => {
    const html = renderToStaticMarkup(h(EmailConfirmed, { accountEmail: 'a@b.co', next: null, from: 'popup' }))
    expect(text(html)).toContain("Open Cover Me from Chrome's toolbar and sign in.")
    expect(text(html)).not.toContain('Cover Me tab')
  })

  it('offers the dashboard to someone who signed up on the site', () => {
    const html = renderToStaticMarkup(h(EmailConfirmed, { accountEmail: 'a@b.co', next: null, from: null }))
    expect(text(html)).toContain("You're signed in as a@b.co")
    expect(text(html)).not.toContain('Cover Me tab')
    expect(buttons(html)).toEqual(['Go to dashboard'])
  })

  it('says Continue when the sign-up was headed somewhere', () => {
    const html = renderToStaticMarkup(h(EmailConfirmed, { accountEmail: '', next: '/redeem/abc', from: null }))
    expect(buttons(html)).toEqual(['Continue'])
  })
})
