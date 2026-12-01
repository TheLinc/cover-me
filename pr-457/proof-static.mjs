// Runs the free static eval on a checkout and asserts what #452 adds.
// node proof-static.mjs <extension dir> before|after
import { spawnSync } from 'node:child_process'
const [dir, side] = process.argv.slice(2)
const r = spawnSync('corepack', ['pnpm', 'exec', 'tsx', './eval/run.ts'], { cwd: dir, encoding: 'utf8', shell: true })
const out = r.stdout + r.stderr
const lines = out.split('\n').filter((l) => /stored plain-Claude|construction-pm-master|hotel-front-office-master|RESULT/.test(l))
console.log(lines.join('\n') || '(no stored plain-Claude check and no master-resume cases)')
const has = /stored plain-Claude letters \(claude-sonnet-5-5\) — 0 failures/.test(out) && /construction-pm-master/.test(out) && /hotel-front-office-master/.test(out)
const ok = side === 'after' ? has && /RESULT: all checks passed/.test(out) : !has
console.log(ok ? `ASSERT OK (${side})` : `ASSERT FAILED (${side})`)
process.exit(ok ? 0 : 1)
