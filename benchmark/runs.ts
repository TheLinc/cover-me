import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadCases, MODELS, type Judge } from './judges'
import type { Kind } from './outputs'

export const ROOT = fileURLToPath(new URL('..', import.meta.url))

export interface Manifest {
  id: string
  date: string
  kind: 'dev' | 'test'
  cases: string
  caseIds: string[]
  casesHash: string
  coverMeCommit: string
  qualityCommit: string
  judges: Partial<Record<Judge, string>>
  tools: string[]
  toolModels: Record<string, string>
  chatPrompts: Record<Kind, string>
  winBar: { rate: number; ciLowerAbove: number; ci: string; inventedClaims: number; everyJudge: boolean; tiesWin: boolean }
  collectionDays: number
}

export const COVER_ME_MODEL = 'claude-sonnet-5-5'

export const CHAT_PROMPTS: Record<Kind, string> = {
  letter: "Here's my resume and a job posting. Write a cover letter for this job.",
  resume: "Here's my resume and a job posting. Tailor my resume to this job.",
}

export const casesHash = (cases: string) => createHash('sha256').update(JSON.stringify(loadCases(cases))).digest('hex').slice(0, 16)

export function manifestProblems(m: Manifest, now: { judges?: Judge[]; casesHash: string; changed?: string[] }): string[] {
  const problems: string[] = []
  if (now.casesHash !== m.casesHash) problems.push(`the ${m.cases} cases changed since the manifest (hash ${now.casesHash}, manifest ${m.casesHash})`)
  for (const j of now.judges ?? []) {
    if (!m.judges[j]) problems.push(`judge ${j} isn't in the manifest`)
    else if (m.judges[j] !== MODELS[j]) problems.push(`judge ${j} is ${MODELS[j]} now, the manifest fixed ${m.judges[j]}`)
  }
  for (const t of m.tools) if (!m.toolModels?.[t]) problems.push(`the manifest has no model or plan for ${t}: fill it in before committing`)
  if (now.changed?.length) problems.push(`Cover Me changed since the manifest's commit ${m.coverMeCommit.slice(0, 12)}: ${now.changed.join(', ')}`)
  return problems
}

const git = (...args: string[]) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim()

export function readManifest(dir: string): Manifest {
  const file = join(dir, 'manifest.json')
  if (!existsSync(file)) throw new Error(`${file} is missing. Start a run with benchmark/new-run.mts and commit its manifest first (docs/quality/process.md).`)
  const path = relative(ROOT, file).replace(/\\/g, '/')
  if (!git('ls-files', '--', path) || git('status', '--porcelain', '--', path)) throw new Error(`${path} must be committed, unchanged, before any output is made or judged (docs/quality/process.md).`)
  return JSON.parse(readFileSync(file, 'utf8'))
}

export const headCommit = () => git('rev-parse', 'HEAD')
// Committing the manifest moves HEAD, so the check is on Cover Me's code, not the commit id (#556).
export const coverMeChanges = (since: string) => git('diff', '--name-only', since, 'HEAD', '--', 'extension/src', 'backend/supabase/functions').split('\n').filter(Boolean)
export const qualityCommit = () => git('log', '-1', '--format=%H', '--', 'docs/quality') || headCommit()
export const extensionDirty = () => git('status', '--porcelain', '--', 'extension/src', 'backend/supabase/functions') !== ''
