import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { JUDGES, loadCases, MODELS, type Judge } from './judges'
import { casesHash, extensionDirty, headCommit, qualityCommit, ROOT, type Manifest } from './runs'

const { values } = parseArgs({ options: { label: { type: 'string' }, kind: { type: 'string' }, judges: { type: 'string', default: 'claude,gemini,gpt' }, tools: { type: 'string' } } })
const kind = values.kind
if (!values.label || (kind !== 'dev' && kind !== 'test') || !values.tools) {
  throw new Error('usage: new-run.mts --label <name> --kind dev|test --tools job-wizard,chatgpt,... [--judges claude,gemini,gpt]')
}
if (extensionDirty()) throw new Error('commit the Cover Me changes first: the manifest fixes a commit, and uncommitted code would not match it')
const judges = values.judges.split(',') as Judge[]
for (const j of judges) if (!JUDGES.includes(j)) throw new Error(`unknown judge ${j}`)

const date = new Date().toISOString().slice(0, 10)
const id = `${date}-${kind}-${values.label}`
const manifest: Manifest = {
  id,
  date,
  kind,
  cases: kind,
  caseIds: loadCases(kind).map((c) => c.id),
  casesHash: casesHash(kind),
  coverMeCommit: headCommit(),
  qualityCommit: qualityCommit(),
  judges: Object.fromEntries(judges.map((j) => [j, MODELS[j]])),
  tools: ['cover-me', ...values.tools.split(',')],
  winBar: { rate: 0.6, ciLowerAbove: 0.5, ci: 'Wilson 95%', inventedClaims: 0 },
  collectionDays: 14,
}
const dir = join(ROOT, 'benchmark', 'runs', id)
mkdirSync(dir, { recursive: true })
writeFileSync(join(dir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)
console.log(`${dir}\nCommit manifest.json now. Outputs and judging refuse to run until it is committed, and it can't change after.`)
