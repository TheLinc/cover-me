import { spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { MOCK_PORT } from '../global-setup'
import { mockResend } from './helpers'

const SCRIPT = fileURLToPath(new URL('../../scripts/email-preview.ts', import.meta.url))
const preview = (...args: string[]) =>
  spawnSync('deno', ['run', '--allow-net', '--allow-env', '--allow-read', SCRIPT, ...args], {
    encoding: 'utf8',
    env: { ...process.env, RESEND_API_KEY: 're_mock', RESEND_API_BASE: `http://127.0.0.1:${MOCK_PORT}` },
  })

describe('email:preview', () => {
  it('sends the named email through Resend, as the function would', async () => {
    const to = `delivered+${randomUUID()}@resend.dev`
    const run = preview('pro-thanks', to)
    expect(run.stderr).toBe('')
    expect(run.status).toBe(0)
    const [email, ...rest] = (await mockResend.sent()).filter((e) => e.body.to.includes(to))
    expect(rest).toEqual([])
    expect(email.body).toMatchObject({ from: 'Lincoln from Cover Me <lincoln@cover-me.dev>', subject: 'Thanks for upgrading to Cover Me Pro' })
    expect(email.body.text).toContain('Up to 25 letters or tailored resumes a day, instead of 5 a week')
    expect(email.body.text).toContain('https://www.cover-me.dev/dashboard/settings')
  })

  it('exits non-zero when Resend refuses, and names the emails it knows when asked for another', async () => {
    await mockResend.failNext(422)
    expect(preview('nudge-resume', `delivered+${randomUUID()}@resend.dev`).status).toBe(1)
    const unknown = preview('welcome', 'delivered@resend.dev')
    expect(unknown.status).toBe(2)
    expect(unknown.stderr).toContain('pro-thanks|install-link|nudge-resume|nudge-no-resume')
  })
})
