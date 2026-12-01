import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { EmailConfirmed } from './EmailConfirmed'

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/\s+/g, ' ')
const buttons = (html: string) => [...html.matchAll(/<button[^>]*>(.*?)<\/button>/g)].map((m) => text(m[1]).trim())

describe('EmailConfirmed', () => {
  it('sends someone who signed up in the extension back to it (#458)', () => {
    const html = renderToStaticMarkup(h(EmailConfirmed, { accountEmail: 'a@b.co', next: null, fromExtension: true }))
    expect(text(html)).toContain('Go back to the Cover Me tab to continue.')
    expect(buttons(html)).toEqual(['Go to dashboard'])
  })

  it('offers the dashboard to someone who signed up on the site', () => {
    const html = renderToStaticMarkup(h(EmailConfirmed, { accountEmail: 'a@b.co', next: null, fromExtension: false }))
    expect(text(html)).toContain("You're signed in as a@b.co")
    expect(text(html)).not.toContain('Cover Me tab')
    expect(buttons(html)).toEqual(['Go to dashboard'])
  })

  it('says Continue when the sign-up was headed somewhere', () => {
    const html = renderToStaticMarkup(h(EmailConfirmed, { accountEmail: '', next: '/redeem/abc', fromExtension: false }))
    expect(buttons(html)).toEqual(['Continue'])
  })
})
