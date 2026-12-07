// Scrapes a live posting through the built extension in a real Chrome window:
// content script snapshot -> scrape Edge Function -> bundled fallback, the path
// the unit tests can't reach.
//
//   pnpm build:local   (extension pointed at the local stack)
//   pnpm e2e:scrape https://jobs.lever.co/palantir/<id>
//
// With the local functions served, the result comes from the scrape function;
// stop them (docker stop supabase_edge_runtime_cover-me) to check the fallback.
import { rmSync } from 'node:fs'
import { launchExtension, readTab } from './e2e'

const url = process.argv[2]
if (!url) throw new Error('Usage: pnpm e2e:scrape <posting url>')
const x = await launchExtension({ hosts: [`${new URL(url).origin}/*`] })
try {
  const job = x.ctx.pages()[0] ?? await x.ctx.newPage()
  await job.goto(url, { waitUntil: 'networkidle' })
  const ext = await x.ctx.newPage()
  await ext.goto(x.popupUrl)
  const t0 = performance.now()
  const r = await readTab(ext, job, { pageReadAgreed: true })
  const ms = Math.round(performance.now() - t0)
  console.log(JSON.stringify(r.success
    ? { ms, success: true, title: r.job.title, company: r.job.company, chars: r.job.description.length }
    : { ms, success: false, error: r.error, failure: r.failure?.reason }))
} finally {
  await x.ctx.close()
  rmSync(x.profile, { recursive: true, force: true, maxRetries: 5 })
}
