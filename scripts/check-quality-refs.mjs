import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

const WRITING = [
  /^extension\/src\/lib\/ai\/(letter|letter-lint|letter-gaps|resume-tailor|resume-writer|resume-parse|resume-grounding|answer|keyword-rules|ats-score|tool-ties)\.ts$/,
  /^backend\/supabase\/functions\/(tailor\/index|_shared\/(letter|letter-lint|letter-gaps|resume-writer|resume-parse|resume-grounding|answer|keyword-rules|ats-score|tool-ties))\.ts$/,
  /^extension\/eval\/(?!.*\.test\.ts$).+\.ts$/,
  /^extension\/eval\/baseline(-full)?\.json$/,
  /^benchmark\/(judges|score)\.ts$/,
  /^benchmark\/cases/,
]
const RULE = /\b[RLTA]\d{1,2}\b|^Rule: none\b/m

export function missingRef(files, messages) {
  const writing = files.filter((f) => WRITING.some((re) => re.test(f)))
  if (!writing.length || files.some((f) => f.startsWith('docs/quality/')) || RULE.test(messages)) return []
  return writing
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const base = process.argv[2] ?? 'origin/master'
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' })
  const files = git('diff', '--name-only', `${base}...HEAD`).split('\n').filter(Boolean)
  const missing = missingRef(files, git('log', '--format=%B', `${base}..HEAD`))
  if (missing.length) {
    console.error(`These files change how Cover Me writes or judges writing:\n${missing.map((f) => `  ${f}`).join('\n')}
Cite the rule each change serves (R9, L4, T12, A7) in a commit message, or update docs/quality/ in this PR.
For a change with no effect on output, add a line "Rule: none (<reason>)" to a commit message. See docs/quality/process.md.`)
    process.exit(1)
  }
  console.log('Quality rule references OK.')
}
