import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createRequire, registerHooks } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { HAIKU_PARSE_FIELDS } from '../extension/src/lib/ai/claude'
import { writeLetter, STEP_EFFORT, type LetterStep, type TextBlock } from '../extension/src/lib/ai/letter'
import { buildParsePrompt, parseParsedJson } from '../extension/src/lib/ai/resume-parse'
import { assembleTailored, buildPrompt } from '../extension/src/lib/ai/resume-tailor'
import { tailoredResumePdf } from '../extension/src/lib/pdf/resume'
import { call, claudeIsolation, pool, usage } from '../extension/eval/model'
import { loadCases } from './judges'
import { writeOutput } from './outputs'
import { casesHash, coverMeChanges, extensionDirty, headCommit, manifestProblems, readManifest } from './runs'

// resume-parser.ts imports its pdf.js worker as a Vite asset URL, which Node can't load (#556).
registerHooks({ resolve: (s, c, next) => (s.endsWith('?url') ? { url: 'data:text/javascript,export default 0', shortCircuit: true } : next(s, c)) })
const { pdfText } = await import('../extension/src/lib/resume-parser')
const pdfjs = await import(pathToFileURL(createRequire(import.meta.url).resolve('../extension/node_modules/pdfjs-dist/legacy/build/pdf.mjs')).href)

const { values } = parseArgs({ options: { dir: { type: 'string' }, ids: { type: 'string' }, tool: { type: 'string', default: 'cover-me' }, concurrency: { type: 'string', default: '3' }, 'letters-only': { type: 'boolean', default: false }, paid: { type: 'boolean', default: false } } })
if (!values.dir) throw new Error('usage: cover-me.mts --dir <run dir from new-run.mts> [--tool cover-me-<variant>] [--ids a,b] [--letters-only] [--paid]')
const manifest = readManifest(values.dir)
if (extensionDirty()) throw new Error('Cover Me has uncommitted changes, so its outputs would not match the manifest commit')
const problems = manifestProblems(manifest, { casesHash: casesHash(manifest.cases), changed: coverMeChanges(manifest.coverMeCommit) })
if (problems.length) throw new Error(`This run no longer matches its manifest. Start a new run instead:\n- ${problems.join('\n- ')}`)
const out = join(values.dir, 'outputs')
const cases = loadCases(manifest.cases, values.ids?.split(','))
const tool = values.tool
// A cover-me-<variant> tool is Cover Me's own pipeline on another writer model, compared blind with the production one (#556).
const MODEL = manifest.toolModels[tool]
if (!tool.startsWith('cover-me') || !manifest.tools.includes(tool) || !/^(claude|gemini)-/.test(MODEL ?? '')) throw new Error(`${tool} needs a Claude or Gemini model in the manifest's toolModels`)
if (MODEL.startsWith('gemini-') && !values.paid) throw new Error(`${MODEL} bills the Gemini key: pass --paid`)
const version = headCommit().slice(0, 12)
const date = new Date().toISOString().slice(0, 10)
const pdfDir = fileURLToPath(new URL('./pdfs/', import.meta.url))

console.log(`Cover Me ${version}, ${cases.length} cases, claude -p ${claudeIsolation()}`)

const timed = async <T,>(steps: Record<string, number>, step: string, fn: () => Promise<T>): Promise<T> => {
  const start = Date.now()
  try {
    return await fn()
  } finally {
    steps[step] = (steps[step] ?? 0) + Date.now() - start
  }
}
const total = (steps: Record<string, number>) => Object.values(steps).reduce((a, b) => a + b, 0)
process.on('exit', () => console.log(`${usage.calls} calls, ${usage.inputTokens} input and ${usage.outputTokens} output tokens, $${usage.costUsd.toFixed(2)} at API prices`))

await pool(cases, Number(values.concurrency), async (c) => {
  const shared: Record<string, number> = {}
  const resumeText = await timed(shared, 'read', () => pdfText(pdfjs, new Uint8Array(readFileSync(c.pdf ?? `${pdfDir}${c.id}.pdf`))))

  const letter = (async () => {
    const steps = { ...shared }
    const send = (blocks: TextBlock[], step: LetterStep) => timed(steps, step, () =>
      call([{ role: 'user', content: blocks.map((b) => b.text).join('\n\n') }], { model: MODEL, maxTokens: 16000, effort: STEP_EFFORT[step], label: `letter ${step}`, outputId: `letter ${c.id}` }))
    const text = await writeLetter({ job: c.job, resumeText }, send)
    if (!text) throw new Error(`${c.id}: empty letter`)
    writeOutput(out, { tool, caseId: c.id, kind: 'letter', text, date, version, ms: total(steps), steps })
    console.log(`${c.id} letter ${Math.round(total(steps) / 1000)}s`)
  })()

  if (values['letters-only']) return letter
  const steps = { ...shared }
  const parsed = await timed(steps, 'parse', async () =>
    parseParsedJson(await call([{ role: 'user', content: buildParsePrompt(resumeText) }], { model: HAIKU_PARSE_FIELDS.model, maxTokens: HAIKU_PARSE_FIELDS.max_tokens, label: 'parse' }), resumeText))
  const raw = await timed(steps, 'tailor', () => call([{ role: 'user', content: buildPrompt(c.job, parsed, false) }], { model: MODEL, maxTokens: 6000, effort: 'high', label: 'tailor', outputId: `tailor ${c.id}` }))
  const ask = (prompt: string) => call([{ role: 'user', content: prompt }], { model: MODEL, maxTokens: 2000, effort: 'high', label: 'tailor check', outputId: `tailor ${c.id}` })
  const tailored = await timed(steps, 'checks', () => assembleTailored(parsed, raw, { jobDescription: c.job.description, jobTitle: c.job.title, ask, exactBulletCounts: true }))
  const text = await pdfText(pdfjs, new Uint8Array(tailoredResumePdf(tailored).output('arraybuffer')))
  writeOutput(out, { tool, caseId: c.id, kind: 'resume', text, date, version, ms: total(steps), steps })
  console.log(`${c.id} resume ${Math.round(total(steps) / 1000)}s`)
  await letter
})
