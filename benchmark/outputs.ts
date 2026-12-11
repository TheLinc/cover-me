import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export type Kind = 'letter' | 'resume'

export interface Output {
  tool: string
  caseId: string
  kind: Kind
  text: string
  date: string
  version: string
  ms?: number
  steps?: Record<string, number>
}

// One text file per output, a few "key: value" lines over the text: <dir>/<tool>/<case>.<kind>.txt (#556).
export function writeOutput(dir: string, o: Output): void {
  mkdirSync(join(dir, o.tool), { recursive: true })
  const head = [
    `tool: ${o.tool}`, `case: ${o.caseId}`, `kind: ${o.kind}`, `date: ${o.date}`, `version: ${o.version}`,
    ...(o.ms === undefined ? [] : [`ms: ${o.ms}`]),
    ...(o.steps ? [`steps: ${Object.entries(o.steps).map(([k, v]) => `${k}=${v}`).join(' ')}`] : []),
  ]
  writeFileSync(join(dir, o.tool, `${o.caseId}.${o.kind}.txt`), `${head.join('\n')}\n---\n${o.text.trim()}\n`)
}

export function parseOutput(file: string): Output {
  const raw = readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
  const cut = raw.indexOf('\n---\n')
  if (cut < 0) throw new Error(`${file}: no "---" line under the header`)
  const head = Object.fromEntries(raw.slice(0, cut).split('\n').map((l) => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1).trim()]))
  if (head.kind !== 'letter' && head.kind !== 'resume') throw new Error(`${file}: kind must be letter or resume`)
  return {
    tool: head.tool, caseId: head.case, kind: head.kind, date: head.date, version: head.version,
    text: raw.slice(cut + 5).trim(),
    ms: head.ms ? Number(head.ms) : undefined,
    steps: head.steps ? Object.fromEntries(head.steps.split(' ').map((kv: string) => kv.split('=')).map(([k, v]: string[]) => [k, Number(v)])) : undefined,
  }
}

export function readOutputs(dir: string): Output[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .flatMap((d) => readdirSync(join(dir, d.name)).filter((f) => f.endsWith('.txt')).map((f) => parseOutput(join(dir, d.name, f))))
}
