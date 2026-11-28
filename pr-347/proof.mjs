// usage: node proof.mjs <extension dist dir> <out dir> <before|after>
// Same seeded data and steps on both builds. No real AI calls: the popup's
// messages to the worker are stubbed, and every request to the local Supabase
// URL is answered by a route handler.
import { mkdirSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
const require = createRequire('F:/worktrees/cover-me/t3-a606f34c-827d99b7c42a5b84/extension/package.json')
const { chromium } = require('playwright')

const [dist, out, label] = process.argv.slice(2)
const after = label === 'after'
mkdirSync(out, { recursive: true })
const profile = join(out, `profile-${label}`)
rmSync(profile, { recursive: true, force: true })
const fails = []
const check = (name, ok) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${label} ${name}`); if (!ok) fails.push(name) }

const ctx = await chromium.launchPersistentContext(profile, {
  channel: 'chromium', headless: true,
  args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`],
  viewport: { width: 380, height: 560 },
  recordVideo: { dir: join(out, 'video-' + label), size: { width: 380, height: 560 } },
})
let [sw] = ctx.serviceWorkers()
if (!sw) sw = await ctx.waitForEvent('serviceworker')
const id = new URL(sw.url()).host

const now = Date.now()
const iso = (ms) => new Date(ms).toISOString()
const logo = 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#f97316"/><text x="32" y="44" font-size="34" text-anchor="middle" fill="white" font-family="Arial" font-weight="bold">N</text></svg>').toString('base64')
const job = { title: 'Senior Software Engineer', company: 'Northwind Labs', url: 'https://jobs.northwindlabs.example/123', logo,
  description: 'Northwind Labs is hiring a Senior Software Engineer to build services in Go and TypeScript. You will own Kubernetes deploys, GraphQL APIs and Terraform modules across three product teams.' }
const parsed = { name: 'Pat Doe', email: 'pat@example.com', phone: '', website: '', summary: '', skills: 'Go, TypeScript', experience: [1, 2, 3].map((i) => ({ title: 'Engineer', company: 'Acme ' + i, dates: '2020', bullets: ['Built things'] })), education: [{ school: 'State U', degree: 'BSc', dates: '2016' }], projects: [], certifications: [] }
const resume = { text: 'Pat Doe resume '.repeat(300), updatedAt: iso(now - 40 * 86400_000), parsed, filename: 'pat-doe-resume.pdf' }
const tailored = { name: 'Pat Doe', phone: '', email: 'pat@example.com', website: '', summary: 'Engineer with six years of Go and TypeScript.',
  experience: [{ title: 'Backend Developer', company: 'Acme', dates: '2020 to now', bullets: ['Built payment services'] }], education: [],
  atsScore: 86, atsScoreBefore: 86, atsGaps: ['Kubernetes', 'GraphQL', 'Terraform', 'gRPC', 'Datadog'] }
const letter = 'Dear hiring team,\n\n' + 'I build payment services in Go and TypeScript at Acme. '.repeat(10) + '\n\nBest,\nPat'
const base = { settings: { apiKey: 'sk-fake', mode: 'byok' }, resume, readerNote: undefined, designNews: 'pending', answersNews: 'seen', pageReadAgreed: undefined }

const companies = ['Northwind Labs', 'Contoso', 'Fabrikam', 'Tailspin Toys', 'Adventure Works', 'Unknown Company', 'Litware', 'Proseware', 'Woodgrove Bank', 'Alpine Ski House', 'Blue Yonder Airlines', 'Coho Winery']
const titles = ['Software Engineer', 'Platform Engineer', 'Frontend Developer', 'Data Engineer']
const letters = companies.map((c, i) => ({ id: 'l' + i, job: { title: titles[i % 4], company: c, description: 'x', url: `https://jobs.${c.toLowerCase().replace(/ /g, '')}.example/${i}` }, letter: 'Dear team,\n\nHello.', createdAt: iso(now - i * 86400_000) }))

await ctx.route('http://127.0.0.1:54321/**', async (route) => {
  const r = route.request(); const u = r.url()
  if (u.includes('/functions/v1/applications') && r.method() === 'GET') return route.fulfill({ json: { applications: [], hasMore: false } })
  if (u.includes('/functions/v1/applications') && r.method() === 'POST') return route.fulfill({ json: { letters: [], tailored: [] } })
  if (u.includes('/rest/v1/users')) return route.fulfill({ json: [{ tier: 'hosted_pro' }] })
  return route.fulfill({ json: {} })
})

const p = await ctx.newPage()
await p.addInitScript((pj) => {
  const orig = chrome.runtime.sendMessage.bind(chrome.runtime)
  chrome.runtime.sendMessage = (m, ...rest) => {
    if (m?.type === 'PREVIEW_TAB') return Promise.resolve(pj)
    if (m?.type === 'SCRAPE_TAB') return new Promise((r) => setTimeout(() => r({ success: true, job: pj }), 400))
    if (/GENERATE|TAILOR/.test(m?.type ?? '')) return new Promise(() => {})
    return orig(m, ...rest)
  }
}, job)
await p.goto(`chrome-extension://${id}/src/popup/index.html`)
for (const o of ctx.pages()) if (o !== p) await o.close().catch(() => {})
const open = async (extra) => {
  await p.evaluate((s) => chrome.storage.local.clear().then(() => chrome.storage.local.set(Object.fromEntries(Object.entries(s).filter(([, v]) => v !== undefined)))), { ...base, ...extra })
  await p.reload(); await p.bringToFront(); await p.waitForTimeout(1800)
}
const shot = (n, name) => p.screenshot({ path: join(out, `${label}-${n}-${name}.png`) })

// 1. Generate start: the posting card, the nav
await open({ activePage: 'generate', pageReadAgreed: true })
await shot(1, 'generate')
const scrolls = await p.evaluate(() => { const el = document.querySelector('.page-content'); return el.scrollHeight > el.clientHeight })
check('Generate page has no stray scroll', after ? !scrolls : true)
check('Resume tab dot for the re-upload notice', after ? (await p.locator('.nav-dot').count()) === 1 : true)

// 2. Tailor: the progress screen
await p.getByRole('button', { name: /Tailor Resume/ }).first().click()
await p.waitForTimeout(330)
await shot(2, 'reading')
await p.waitForTimeout(900)
await shot(3, 'progress')
check('progress preview shows the logo', after ? (await p.locator('.loading-job-preview .posting-logo').count()) === 1 : (await p.locator('.loading-job-preview .posting-logo').count()) === 0)

// 3. Result with a score that didn't move
await open({ activePage: 'generate', ringFilledFor: 'x', generatePage: { tailorState: 'done', tailoredResume: tailored, tailoredJob: job, activeResultTab: 'resume' } })
await shot(4, 'result')
const gain = await p.locator('.ats-gain').allTextContents()
check('flat score has no "already matched" line', after ? gain.length === 0 : gain.join().includes('already matched'))

// 4. Resume tab
await open({ activePage: 'resume' })
await shot(5, 'resume')
await p.evaluate(() => document.querySelector('.page-content').scrollTo(0, 9999)); await p.waitForTimeout(300)
await shot(6, 'resume-layout')
check('no Word design notice', after ? (await p.getByText('tailor inside your own Word design').count()) === 0 : true)

// 5. History, Pro, 12 applications only in this browser
const session = { access_token: 'tok', refresh_token: 'r', expires_at: Math.floor(now / 1000) + 86400, user: { id: 'u1', email: 'pat@example.com' } }
await open({ activePage: 'history', settings: { mode: 'hosted' }, session, cachedTier: 'hosted_pro', uploadAsked: ['u1'], history: letters, tailoredHistory: [] })
await p.waitForTimeout(800)
await shot(7, 'history')
check('Dashboard button and filter', after ? (await p.getByText('Dashboard ↗').count()) === 1 && (await p.getByRole('searchbox').count()) === 1 : (await p.getByRole('searchbox').count()) === 0)
check('no Unknown Company line', after ? !(await p.locator('.job-card-company').allTextContents()).includes('Unknown Company') : true)
if (after) {
  await p.getByRole('searchbox').fill('engineer north')
  await p.waitForTimeout(200)
  check('filter "engineer north" finds Northwind only', JSON.stringify(await p.locator('.job-card-company').allTextContents()) === '["Northwind Labs"]')
  await shot(8, 'history-filter')
}

// 6. Settings, own key, reading job pages not chosen yet
await open({ activePage: 'settings' })
await shot(9, 'settings')
await p.evaluate(() => document.querySelector('.page-content').scrollTo(0, 9999)); await p.waitForTimeout(300)
await shot(10, 'settings-bottom')

await ctx.close()
console.log(fails.length ? `${label}: ${fails.length} FAILED` : `${label}: all checks passed`)
process.exit(fails.length ? 1 : 0)
