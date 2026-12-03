// Proof for #470: a hosted Generate whose backend sends its first heartbeat and then goes silent.
// Usage (from extension/): node_modules/.bin/tsx <this file> <dist dir> <before|after> <out dir>
// The dist must be built with VITE_SUPABASE_URL=http://127.0.0.1:54399.
import http from 'node:http'
import { join } from 'node:path'
import { launchExtension, seedHostedSession, generateFromPastedJob } from 'file:///F:/worktrees/cover-me/t3-ef7deb34-e1a1e7d7fb8f4e00/extension/scripts/e2e.ts'

const [dist, version, out] = process.argv.slice(2)
const log: string[] = []
const server = http.createServer((req, res) => {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' }
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); res.end(); return }
  log.push(`${new Date().toISOString().slice(11, 19)} ${req.method} ${req.url}`)
  if (req.url?.startsWith('/functions/v1/generate')) {
    res.writeHead(200, { ...cors, 'Content-Type': 'application/json' })
    res.write(' ')
    return
  }
  res.writeHead(200, { ...cors, 'Content-Type': 'application/json' })
  res.end(req.url?.startsWith('/rest/v1/users') ? '[{"tier":"hosted_free"}]' : '{}')
}).listen(54399, '127.0.0.1')

const { ctx, popupUrl } = await launchExtension({ dist, headless: false })
let failed = false
try {
  const popup = await ctx.newPage()
  await popup.setViewportSize({ width: 420, height: 640 })
  await popup.goto(popupUrl)
  const session = { access_token: 'fake', refresh_token: 'fake', expires_at: Math.floor(Date.now() / 1000) + 86_400, user: { id: '00000000-0000-4000-8000-000000000001', email: 'pat.example@example.com' } }
  await seedHostedSession(popup, session, 'Pat Example\nOffice Manager at Example Co, 2018-2026.\nRan scheduling and vendor contracts for a 40-person office.')
  await generateFromPastedJob(popup, { title: 'Office Manager', company: 'Northwind Example', description: 'Run the front office of a made-up 50-person company: scheduling, vendors, supplies and onboarding.' })
  const started = Date.now()
  await popup.waitForTimeout(5000)
  await popup.screenshot({ path: join(out, `${version}-1-generating-5s.png`) })
  await popup.waitForTimeout(40_000 - (Date.now() - started))
  await popup.screenshot({ path: join(out, `${version}-2-after-40s.png`) })
  const error = await popup.locator('.error-box').allInnerTexts()
  console.log(`${version}: error box after 40 s: ${JSON.stringify(error)}`)
  const plain = error.some((t) => /stopped responding for 30 seconds/.test(t))
  if (version === 'after' ? !plain : error.length > 0) failed = true
  console.log(`${failed ? 'FAIL' : 'PASS'} ${version === 'after' ? 'the stalled Generate ends with the plain message' : 'the stalled Generate is still waiting with no message'}`)
} finally {
  console.log(log.join('\n'))
  await ctx.close()
  server.close()
}
process.exit(failed ? 1 : 0)
