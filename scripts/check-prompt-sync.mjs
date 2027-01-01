// The Deno functions can't import from the extension tree, and the backend tailor once shipped
// without the BYOK prompt-injection guard: https://github.com/TheLinc/cover-me/commit/46f809a1dc946cf6964c9e2ad9a400323d9bada5

import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

const read = (p) => readFileSync(join(ROOT, p), 'utf8').replace(/\r\n/g, '\n')

function section(content, file, start, end) {
  const s = content.indexOf(start)
  if (s === -1) throw new Error(`${file}: start marker not found: "${start.slice(0, 60)}"`)
  const e = content.indexOf(end, s)
  if (e === -1) throw new Error(`${file}: end marker not found: "${end.slice(0, 60)}"`)
  return content.slice(s, e + end.length)
}

function firstDiff(a, b) {
  const linesA = a.split('\n')
  const linesB = b.split('\n')
  for (let i = 0; i < Math.max(linesA.length, linesB.length); i++) {
    if (linesA[i] !== linesB[i]) {
      return `  line ${i + 1}:\n    A: ${linesA[i] ?? '<missing>'}\n    B: ${linesB[i] ?? '<missing>'}`
    }
  }
  return '  (contents differ but no line-level diff found)'
}

const EXT_LINT = 'extension/src/lib/ai/letter-lint.ts'
const BE_LINT = 'backend/supabase/functions/_shared/letter-lint.ts'

const checks = [
  // Runs client-side for BYOK and server-side for the hosted resume cache: https://github.com/TheLinc/cover-me/commit/d7700ca5cc272c75785b90971b63a366f3d35016
  {
    name: 'resume parse prompt template',
    a: 'extension/src/lib/ai/resume-parse.ts',
    b: 'backend/supabase/functions/_shared/resume-parse.ts',
    start: 'You are a resume parser.',
    end: '${resumeText.slice(0, MAX_RESUME_CHARS)}`',
  },
  {
    name: 'resume parse normalizers',
    a: 'extension/src/lib/ai/resume-parse.ts',
    b: 'backend/supabase/functions/_shared/resume-parse.ts',
    start: '// ── Parse normalizers (mirrored:',
    end: '// ── End mirrored parse normalizers ──',
  },
  {
    name: 'resume parse request fields',
    a: 'extension/src/lib/ai/claude.ts',
    b: 'backend/supabase/functions/_shared/anthropic.ts',
    start: 'export const HAIKU_PARSE_FIELDS = {',
    end: '} as const',
  },
]

let failed = 0

for (const c of checks) {
  try {
    const a = section(read(c.a), c.a, c.start, c.end)
    const b = section(read(c.b), c.b, c.start, c.end)
    if (a === b) {
      console.log(`  ok    ${c.name}`)
    } else {
      failed++
      console.error(`  DRIFT ${c.name}\n    ${c.a}\n    ${c.b}\n${firstDiff(a, b)}`)
    }
  } catch (e) {
    failed++
    console.error(`  ERROR ${c.name}: ${e.message}`)
  }
}

for (const [name, extPath, bePath] of [
  ['letter-lint', EXT_LINT, BE_LINT],
  ['letter-gaps', 'extension/src/lib/ai/letter-gaps.ts', 'backend/supabase/functions/_shared/letter-gaps.ts'],
  ['letter pipeline', 'extension/src/lib/ai/letter.ts', 'backend/supabase/functions/_shared/letter.ts'],
  ['resume writer', 'extension/src/lib/ai/resume-writer.ts', 'backend/supabase/functions/_shared/resume-writer.ts'],
  ['resume-grounding', 'extension/src/lib/ai/resume-grounding.ts', 'backend/supabase/functions/_shared/resume-grounding.ts'],
  ['tool ties', 'extension/src/lib/ai/tool-ties.ts', 'backend/supabase/functions/_shared/tool-ties.ts'],
  ['ats-score', 'extension/src/lib/ai/ats-score.ts', 'backend/supabase/functions/_shared/ats-score.ts'],
  ['keyword rules', 'extension/src/lib/ai/keyword-rules.ts', 'backend/supabase/functions/_shared/keyword-rules.ts'],
  ['skill answers', 'extension/src/lib/experience.ts', 'backend/supabase/functions/_shared/experience.ts'],
  ['answer prompt', 'extension/src/lib/ai/answer.ts', 'backend/supabase/functions/_shared/answer.ts'],
]) {
  const a = read(extPath)
  const b = read(bePath)
  if (a === b) {
    console.log(`  ok    ${name} mirror`)
  } else {
    failed++
    console.error(`  DRIFT ${name} mirror\n    ${extPath}\n    ${bePath}\n${firstDiff(a, b)}`)
  }
}

if (failed > 0) {
  console.error(`\nPrompt sync check FAILED: ${failed} section(s) drifted between extension and backend.`)
  console.error('Apply the same edit to both copies (or copy letter-lint.ts wholesale), then re-run.')
  process.exit(1)
}
console.log('\nPrompt sync check passed — extension and backend prompts are aligned.')
