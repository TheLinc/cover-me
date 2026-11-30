// Proof for #192: what the popup shows when Cover Me can't read a Loxo page.
// Runs the real SCRAPE_TAB on Loxo's listing page (not a posting, so reading fails),
// then shows the popup's card for the failure that build returned.
//   cd extension && npx tsx proof-popup.ts <dist dir> <out.png> <expected reason>
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { launchExtension, seedOwnKey } from './scripts/e2e.ts'

const [distArg, out, expected] = process.argv.slice(2)
const LISTING = 'https://app.loxo.co/loxo'
const dist = mkdtempSync(join(tmpdir(), 'cover-me-proof-dist-'))
cpSync(resolve(distArg), dist, { recursive: true })
const manifest = JSON.parse(readFileSync(join(dist, 'manifest.json'), 'utf8'))
manifest.host_permissions.push('https://app.loxo.co/*')
writeFileSync(join(dist, 'manifest.json'), JSON.stringify(manifest))

const { ctx, popupUrl } = await launchExtension({ dist })
try {
  const job = ctx.pages()[0] ?? await ctx.newPage()
  await job.goto(LISTING, { waitUntil: 'networkidle' })
  const popup = await ctx.newPage()
  await popup.goto(popupUrl)
  await seedOwnKey(popup, { provider: 'claude', apiKey: 'sk-ant-made-up', resumeText: 'Jordan Rivera\nSales Development Representative, Northwind (2022-2026)\nBooked 40 meetings a month.' })
  const failure = await popup.evaluate(async (listing) => {
    const [tab] = await chrome.tabs.query({ url: listing + '*' })
    await chrome.windows.create({ tabId: tab.id, focused: true })
    await chrome.storage.local.set({ pageReadAgreed: true })
    const r = await chrome.runtime.sendMessage({ type: 'SCRAPE_TAB' })
    const me = (await chrome.tabs.getCurrent())!
    await chrome.windows.update(me.windowId, { focused: true })
    await chrome.tabs.update(me.id!, { active: true })
    await chrome.storage.local.set({ generatePage: { state: 'idle', inputMode: 'auto', scrapeFailure: { ...r.failure, flow: 'letter', tabId: me.id, tabUrl: me.url } } })
    return r.failure
  }, LISTING)
  console.log(JSON.stringify(failure))
  if (failure.reason !== expected) throw new Error(`expected reason "${expected}", got "${failure.reason}"`)
  await popup.reload()
  await popup.waitForTimeout(1500)
  await popup.screenshot({ path: out })
} finally {
  await ctx.close()
}
