import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { permissionProblems } from './manifest-checks.mjs'

const DIST = 'dist'
const errors = []
const manifest = JSON.parse(readFileSync(join(DIST, 'manifest.json'), 'utf8'))

if (manifest.content_scripts?.length) {
  errors.push(`manifest declares content_scripts (${manifest.content_scripts.map((c) => c.matches).flat().join(', ')}); scrapers must be injected on click`)
}
if (!existsSync(join(DIST, 'src/welcome/index.html'))) errors.push('missing src/welcome/index.html (the onInstalled welcome tab)')
if (!existsSync(join(DIST, 'src/editor/index.html'))) errors.push('missing src/editor/index.html (the resume editor tab)')
// The bundled fonts are SIL OFL, so their license ships with them (https://github.com/TheLinc/cover-me/commit/af385c6e).
if (!existsSync(join(DIST, 'fonts/OFL.txt'))) errors.push('missing fonts/OFL.txt (the bundled Geist fonts\' license)')
// A remote font would send every user's IP address to Google (https://github.com/TheLinc/cover-me/commit/6ff54ce7).
for (const file of readdirSync(DIST, { recursive: true }).map(String).filter((f) => /\.(html|css|js|json)$/.test(f))) {
  if (/fonts\.(googleapis|gstatic)\.com/.test(readFileSync(join(DIST, file), 'utf8'))) errors.push(`remote font URL in ${file}`)
}

errors.push(...permissionProblems(manifest))
if (!manifest.side_panel?.default_path || !existsSync(join(DIST, manifest.side_panel.default_path))) errors.push('missing the side panel page (side_panel.default_path)')

// executeScript can't run an ES module, and CRXJS's service worker is a loader
// that imports the real background chunk (https://github.com/TheLinc/cover-me/commit/50badfd9).
const loader = readFileSync(join(DIST, manifest.background.service_worker), 'utf8')
const sw = [loader, ...[...loader.matchAll(/import\s*["']\.?\/?([^"']+\.js)["']/g)].map((m) => readFileSync(join(DIST, m[1]), 'utf8'))].join('\n')
const injected = [...sw.matchAll(/["']([\w./-]*content[\w.-]*\.js)["']/g)].map((m) => m[1])
if (injected.length === 0) {
  errors.push('service worker does not reference an injectable content-script file')
} else {
  for (const file of new Set(injected)) {
    const path = join(DIST, file)
    if (!existsSync(path)) { errors.push(`injected file missing: ${file}`); continue }
    const code = readFileSync(path, 'utf8')
    if (/^\s*import[\s{*]/m.test(code) || /^\s*export\s/m.test(code)) {
      errors.push(`injected file ${file} is an ES module; executeScript needs a classic script`)
    }
  }
}

if (errors.length) {
  console.error(errors.join('\n'))
  console.error(`\n${errors.length} dist check failure(s)`)
  process.exit(1)
}
console.log('dist check passed')
