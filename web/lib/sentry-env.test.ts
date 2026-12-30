import { describe, expect, it, vi } from 'vitest'
import { dropSurveyAccountId, scrubServerEvent, sentryEnvironment } from './sentry-env'

const init = vi.hoisted(() => vi.fn())
vi.mock('@sentry/nextjs', () => ({ init }))

describe('sentryEnvironment', () => {
  it("uses Vercel's deployment kind, so previews never mix with production", () => {
    expect(sentryEnvironment('production')).toBe('production')
    expect(sentryEnvironment('preview')).toBe('preview')
  })
  it('reports everything off Vercel (local pnpm dev, local builds) as development', () => {
    expect(sentryEnvironment(undefined)).toBe('development')
    expect(sentryEnvironment('development')).toBe('development')
    expect(sentryEnvironment('')).toBe('development')
  })
})

describe('dropSurveyAccountId', () => {
  const id = '3f2b8c1e-9d4a-4e6b-8f1a-2c7d5e9b0a13'
  it('blanks the account id in every field that holds the survey address', () => {
    const event = {
      request: { url: `https://www.cover-me.dev/uninstalled?v=1.4.0&u=${id}` },
      contexts: { trace: { data: { 'url.full': `https://www.cover-me.dev/uninstalled?u=${id}&v=1.4.0` } } },
    }
    const out = JSON.stringify(dropSurveyAccountId(event))
    expect(out).not.toContain(id)
    expect(out).toContain('v=1.4.0')
  })
  it('leaves an event without it unchanged', () => {
    const event = { request: { url: 'https://www.cover-me.dev/?menu=1' } }
    expect(dropSurveyAccountId(event)).toBe(event)
  })
})

describe.each(['server', 'edge'])('the %s Sentry config', (runtime) => {
  it.each(['beforeSend', 'beforeSendTransaction'])('%s drops what the request sent', async (hook) => {
    vi.resetModules()
    await import(`../sentry.${runtime}.config.ts`)
    const event = { request: { url: 'https://www.cover-me.dev/api/experience', data: '{"skill":"QuickBooks"}' } }
    expect(init.mock.lastCall?.[0][hook](event)).toEqual({ request: { url: 'https://www.cover-me.dev/api/experience' } })
  })
})

describe('scrubServerEvent', () => {
  const id = '3f2b8c1e-9d4a-4e6b-8f1a-2c7d5e9b0a13'
  it('keeps only the url and the opaque user id, with the survey account id blanked', () => {
    const event = {
      request: {
        url: `https://www.cover-me.dev/uninstalled?u=${id}`,
        data: 'resume text',
        cookies: { 'sb-auth': 'token' },
        headers: { authorization: 'Bearer token' },
      },
      user: { id: 'user-1', email: 'someone@example.com', username: 'someone', ip_address: '203.0.113.7' },
      contexts: { trace: { data: { 'url.full': `https://www.cover-me.dev/uninstalled?u=${id}` } } },
    }
    expect(scrubServerEvent(event)).toEqual({
      request: { url: 'https://www.cover-me.dev/uninstalled?u=' },
      user: { id: 'user-1' },
      contexts: { trace: { data: { 'url.full': 'https://www.cover-me.dev/uninstalled?u=' } } },
    })
  })
})
