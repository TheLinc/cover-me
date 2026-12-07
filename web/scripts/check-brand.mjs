// Brand regression check for the website.
//
//   node scripts/check-brand.mjs [paths...]   source checks (default: app components lib) + token contrast
//   BASE_URL=http://localhost:3100 node scripts/check-brand.mjs   also checks rendered pages
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, extname } from 'node:path'

const errors = []
const targets = process.argv.slice(2)

// Retired palettes and fonts. The extension's dark palette is allowed only in globals.css's
// extension-palette block; product visuals use its --ext-* tokens (https://github.com/TheLinc/cover-me/commit/c2aba19f).
const RETIRED =
  /f2eadb|e8dcc6|c4321f|a3281a|e6b422|b3a489|1c1a17|5e574c|3b5b8f|141311|0d1117|161c2e|1e2740|2a3452|e2e8f0|94a3b8|475569|a5b4fc|28,\s*26,\s*23|196,\s*50,\s*31|242,\s*234,\s*219|179,\s*164,\s*137|59,\s*91,\s*143|230,\s*180,\s*34|13,\s*17,\s*23|Bodoni|Hanken|Plex Mono|Plus Jakarta|\b(amber|slate|violet)-\d|\b(tissue|thread|tape|chalk)\b/i
const TIMELINE = /animation-?[tT]imeline/
// A letter takes about 20 s, letter plus tailored resume about 30 s; copy must not promise less (#1).
const SPEED = /\b(in|under|about|around|within|just)\s+(5|five|10|ten)\s*(s\b|secs?\b|seconds)|\b(5|five|10|ten)\s+seconds\b/i

// Relaunch pricing (#10): no "$8", per-day free limits, or "no daily limit".
// A competitor's $8.99 (#350) and Cover Letter Copilot's "Active Seeker, $8" (#424) are allowed.
const RETIRED_PRICING = /(?<!Active Seeker, )\$8\b(?!\.\d)|\b5(?: [A-Za-z-]+){0,2} (?:generations|letters)(?: per day| a day|\/day)|\b5\/day\b|no daily limit/i

// Hosted Pro has a 25-a-day cap, so "unlimited" may appear only on a line naming the API key (#10).
const UNLIMITED = /\bunlimited (?:cover letters|letters|generations|hosted)\b/i
const BYOK_LINE = /API key|BYOK|own key|API cost/i

// With a link saved, the right-click item sits in a Cover Me submenu as "Write an answer";
// the landing mockup shows the no-links menu (#474, #475).
const OLD_MENU_ITEM = /Cover Me:\s+write an answer/i
const MENU_MOCKUP = join('components', 'landing', 'Features.tsx')

const walk = (p) => (statSync(p).isDirectory() ? readdirSync(p).flatMap((f) => walk(join(p, f))) : [p])
const lineOf = (src, idx) => src.slice(0, idx).split('\n').length
const block = (src, name) => [src.indexOf(`${name}:start`), src.indexOf(`${name}:end`)]

const files = (targets.length ? targets : ['app', 'components', 'lib'])
  .flatMap(walk)
  .filter((f) => ['.ts', '.tsx', '.css'].includes(extname(f)))

for (const f of files) {
  const src = readFileSync(f, 'utf8')
  const oldItem = f.endsWith(MENU_MOCKUP) ? null : src.match(OLD_MENU_ITEM)
  if (oldItem) errors.push(`${f}:${lineOf(src, oldItem.index)} names "Cover Me: write an answer"; write Cover Me's "write an answer", which fits the menu with and without saved links`)
  const [extStart, extEnd] = block(src, 'extension-palette')
  let offset = 0
  src.split('\n').forEach((line, i) => {
    const inExt = extStart !== -1 && offset > extStart && offset < extEnd
    if (!inExt && RETIRED.test(line)) errors.push(`${f}:${i + 1} retired color/font/motif: ${line.trim().slice(0, 110)}`)
    if (SPEED.test(line)) errors.push(`${f}:${i + 1} promises a speed we don't hit (a letter takes about 20 s): ${line.trim().slice(0, 110)}`)
    if (RETIRED_PRICING.test(line)) errors.push(`${f}:${i + 1} retired pricing claim (relaunch pricing: 10 free then 5 a week, Pro $15): ${line.trim().slice(0, 110)}`)
    if (UNLIMITED.test(line) && !BYOK_LINE.test(line)) errors.push(`${f}:${i + 1} says unlimited without naming BYOK (hosted Pro is 25 a day): ${line.trim().slice(0, 110)}`)
    offset += line.length + 1
  })
  if (f.endsWith('.css')) {
    const [start, end] = block(src, 'scroll-driven')
    for (const m of src.matchAll(/animation-timeline/g)) {
      if (m.index < start || m.index > end) {
        errors.push(`${f}:${lineOf(src, m.index)} animation-timeline outside the scroll-driven block`)
      }
    }
  } else if (TIMELINE.test(src)) {
    errors.push(`${f} sets animation-timeline in TS/TSX; keep it in globals.css`)
  }
}

const llms = readFileSync('public/llms.txt', 'utf8')
if (RETIRED_PRICING.test(llms)) errors.push('public/llms.txt has a retired pricing claim')
if (OLD_MENU_ITEM.test(llms)) errors.push('public/llms.txt names "Cover Me: write an answer"; write Cover Me\'s "write an answer"')

const css = readFileSync('app/globals.css', 'utf8')
// Tailwind hoists @layer base above the plain :root, so a name declared in both
// takes the plain value and breaks shadcn's hsl(var(--x)) (#45).
const declared = [...css.matchAll(/^\s*(--[\w-]+):/gm)].map((m) => m[1])
for (const name of new Set(declared.filter((n, i) => declared.indexOf(n) !== i))) {
  errors.push(`globals.css declares ${name} more than once; give the hex and HSL tokens different names`)
}
const hex = (name) => css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1]
const lum = (h) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const PAIRS = [
  ['ink', 'paper'], ['body', 'paper'], ['ink-2', 'paper'], ['ink-2', 'panel'], ['subtle', 'paper'], ['subtle', 'surface'],
  ['on-brand', 'brand-strong'], ['brand-ink', 'brand-tint'], ['brand-strong', 'paper'], ['gap-ink', 'gap-tint'], ['offer-ink', 'offer-tint'], ['ink-2', 'panel'],
  ['on-night', 'night'], ['on-night-2', 'night'], ['ext-text', 'ext-bg'], ['ext-muted', 'ext-bg'],
]
for (const [fg, bg] of PAIRS) {
  const a = hex(fg), b = hex(bg)
  if (!a || !b) { errors.push(`globals.css is missing --${a ? bg : fg}`); continue }
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  const ratio = (hi + 0.05) / (lo + 0.05)
  if (ratio < 4.5) errors.push(`contrast --${fg} on --${bg} is ${ratio.toFixed(2)}:1, needs 4.5`)
}

const base = process.env.BASE_URL
if (base) {
  const PAGES = ['/', '/for', '/for/linkedin', '/guides', '/guides/what-is-an-ats-score', '/about', '/auth', '/privacy', '/terms', '/support']
  for (const p of [...PAGES, '/this-page-does-not-exist']) {
    const res = await fetch(base + p)
    const html = await res.text()
    const want = p === '/this-page-does-not-exist' ? 404 : 200
    if (res.status !== want) errors.push(`${p} returned ${res.status}, expected ${want}`)
    if (/Bodoni|Hanken|Plus Jakarta/i.test(html)) errors.push(`${p} still references a retired font`)
  }
  const home = await (await fetch(base + '/')).text()
  if (!home.includes('Tailor your resume to any job posting')) errors.push('/ is missing the H1')
  for (const type of ['"Organization"', '"WebSite"', '"SoftwareApplication"', '"HowTo"', '"FAQPage"', '"SpeakableSpecification"']) {
    if (!home.includes(type)) errors.push(`/ is missing ${type} JSON-LD`)
  }
  if (!home.includes('data-hero-stage')) errors.push('/ is missing the hero product stage')
  // Stats render their final values in HTML; the count-up only animates them (https://github.com/TheLinc/cover-me/commit/c2aba19f).
  for (const v of ['2.1', '97.4', '7.4', '30']) {
    if (!new RegExp(`data-stat[^>]*>${v.replace('.', '\\.')}<`).test(home)) errors.push(`/ stats row is missing ${v} in server HTML`)
  }
  for (const board of ['LinkedIn', 'Indeed', 'Greenhouse', 'Lever', 'Workday', 'Ashby', 'BambooHR', 'Workable']) {
    if (!home.includes(board)) errors.push(`/ boards strip is missing ${board}`)
  }
  if (/Any job (board|page)/i.test(home)) errors.push('/ claims automatic reading on any job page')
  const visible = home.replace(/<script[\s\S]*?<\/script>/g, '')
  if (/(in|under|about) (10|ten) sec/i.test(visible)) errors.push('/ promises 10 seconds; a real run takes about 30')
  if (!/<div[^>]*inert=""[^>]*aria-hidden="true"|<div[^>]*aria-hidden="true"[^>]*inert=""/.test(home)) {
    errors.push('/ decorative product visuals must be inert so fake buttons are not focusable')
  }
}

if (errors.length) {
  console.error(errors.join('\n'))
  console.error(`\n${errors.length} brand check failure(s)`)
  process.exit(1)
}
console.log('brand check passed')
