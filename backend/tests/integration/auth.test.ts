import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { callFunction } from './helpers'

const NOT_SIGNED_IN = ['ats-check', 'extension-removed', 'nudge', 'pro-thanks', 'scrape', 'site-request', 'site-watch']
const FUNCTIONS = readdirSync(join(__dirname, '..', '..', 'supabase', 'functions'), { withFileTypes: true })
  .filter((d) => d.isDirectory() && !d.name.startsWith('_') && !NOT_SIGNED_IN.includes(d.name))
  .map((d) => d.name)

describe('every function rejects unauthenticated requests', () => {
  for (const name of FUNCTIONS) {
    it(`${name}: no Authorization header → 401`, async () => {
      const res = await callFunction(name, { method: 'POST', body: {} })
      expect(res.status).toBe(401)
    })

    it(`${name}: forged token → 401`, async () => {
      const res = await callFunction(name, { method: 'POST', token: 'not-a-real-jwt', body: {} })
      expect(res.status).toBe(401)
    })

    it(`${name}: CORS preflight → 2xx with CORS headers`, async () => {
      const res = await callFunction(name, { method: 'OPTIONS' })
      expect(res.ok).toBe(true)
      expect(res.headers.get('access-control-allow-origin')).toBe('*')
    })
  }
})
