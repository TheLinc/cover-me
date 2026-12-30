import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { tailoredResumePdf } from '../extension/src/lib/pdf/resume'
import { BENCH_CASES } from './cases'

const out = new URL('./pdfs/', import.meta.url)
mkdirSync(out, { recursive: true })

for (const c of BENCH_CASES) {
  const pdf = tailoredResumePdf({ ...c.parsed, summary: c.resumeSummary })
  writeFileSync(new URL(`${c.id}.pdf`, out), Buffer.from(pdf.output('arraybuffer')))
}
console.log(`${BENCH_CASES.length} resumes written to ${fileURLToPath(out)}`)
