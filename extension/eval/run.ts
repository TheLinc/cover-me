// Prompt eval. README.md ("Resume quality eval") covers usage and CI.
//   --live                          call models (default: static checks only)
//   --quick                         the 12-case PR set (answers always run all six)
//   --judge                         score outputs with a judge model
//   --letters / --tailor / --answers  only those sides (default all)
//   --case <id> / --industry <name> filter cases
//   --runs <n>                      samples per case (default 1); a case whose samples all fail is re-run, up to 3 in all
//   --concurrency <n>               parallel cases (default 6)
//   --no-parse                      tailor from the fixture's answer key, not the model's parse
//   --lint-warn                     a letter failing lint after its fix step only warns (#243)
//   --baseline                      fail on judge score drops (baseline.json with --quick, else baseline-full.json)
//   --update-baseline               write this run's scores and generation times to that baseline
//   --update-timing                 write only this run's generation times to that baseline
//   --model / --parse-model / --judge-model <id>
//   --effort <step>=<level>,...     letter steps at these efforts instead of STEP_EFFORT's, e.g. write=low,check=high
//   --letter-api                    letter steps through the API with LETTER_API_KEY, as prod sends them (bills the key)

import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { ParsedResume, TailoredResume } from '../src/types'
import { parseCheck, recentLines, reviseLetter, SIGN_OFFS, STEP_EFFORT, STEP_MODEL, writeBlocks, writeLetter, type LetterStep, type TextBlock } from '../src/lib/ai/letter'
import { buildPrompt as buildTailorPrompt, assembleTailored, bulletBudget } from '../src/lib/ai/resume-tailor'
import { buildParsePrompt, parseParsedJson } from '../src/lib/ai/resume-parse'
import { lintLetter } from '../src/lib/ai/letter-lint'
import { buildAnswerPrompt, finishAnswer } from '../src/lib/ai/answer'
import { HAIKU_PARSE_FIELDS } from '../src/lib/ai/claude'
import { CASES, type EvalCase } from './fixtures'
import { buildApplicantPrompt, buildLetterClaimPrompt, compareHeadToHead, letterHash, buildManagerPrompt, loadPlainClaude, oursScore, parseHeadToHead, parseLetterClaims, summarizeLetters, type LetterJudging, type LetterSummary } from './letter-judges'
import { ANSWER_CASES } from './answer-cases'
import { buildWhyJudgePrompt, KEPT_MIN, keptShare, parseWhyJudge, REVISION_CASES } from './revisions'
import { checkAnswer, checkFixture, checkLetter, checkParse, checkTailored, type CheckResult } from './checks'
import { buildResumeJudgePrompt, DIMENSIONS, FAIL_AT, parseJudgment, type Dimension, type ResumeJudgment } from './judge'
import { buildClaimCheckPrompt, parseClaimVerdicts, type LineRepair } from '../src/lib/ai/resume-grounding'
import { CLAIM_CHECK_MIN, CLAIM_PAIRS } from './claim-pairs'
import { checkLines } from './line-check'
import { call, callApi, claudeIsolation, planLimitHit, pool, usage } from './model'
import { addSample, failedEvery, failedSome, MAX_SAMPLES, type Samples } from './samples'

const HERE = dirname(fileURLToPath(import.meta.url))

const args = process.argv.slice(2)
const flag = (name: string) => args.includes(`--${name}`)
const opt = (name: string) => {
  const i = args.indexOf(`--${name}`)
  return i !== -1 ? args[i + 1] : undefined
}

const LIVE = flag('live')
const JUDGE = flag('judge')
const QUICK = flag('quick')
const ALL_SIDES = !flag('letters') && !flag('tailor') && !flag('answers')
const RUN_LETTERS = ALL_SIDES || flag('letters')
const RUN_TAILOR = ALL_SIDES || flag('tailor')
const RUN_ANSWERS = ALL_SIDES || flag('answers')
const MODEL = opt('model') ?? 'claude-sonnet-5-5'
const PARSE_MODEL = opt('parse-model') ?? HAIKU_PARSE_FIELDS.model
const JUDGE_MODEL = opt('judge-model') ?? 'claude-sonnet-5-5'
const EFFORT: Partial<Record<LetterStep, 'high' | 'medium' | 'low'>> = Object.fromEntries((opt('effort') ?? '').split(',').filter(Boolean).map((p) => p.split('=')))
const LETTER_API_KEY = flag('letter-api') ? process.env.LETTER_API_KEY : undefined
if (flag('letter-api') && !LETTER_API_KEY) throw new Error('--letter-api needs LETTER_API_KEY')
const RUNS = Math.max(1, Number(opt('runs') ?? 1))
const CONCURRENCY = Math.max(1, Number(opt('concurrency') ?? 6))
const USE_PARSE = !flag('no-parse')
const LINT_WARN = flag('lint-warn')
const ONLY_CASE = opt('case')
const ONLY_INDUSTRY = opt('industry')?.toLowerCase()
// Different case sets and judges give scores that can't be compared (https://github.com/TheLinc/cover-me/commit/9bddb29).
const BASELINE_FILE = join(HERE, QUICK ? 'baseline.json' : 'baseline-full.json')

const PLAIN_CLAUDE = loadPlainClaude()

const GOOD_LETTER = `Dear Northlight Team,

Last year our checkout pages at Ferris Retail were loading every product's full record before they could render. Working with our designer, I listed the fields each page actually showed and rebuilt the product-listing pipeline in TypeScript and GraphQL to fetch only those, which cut checkout latency from 900ms to 210ms. I'm applying for the Senior Frontend Engineer role at Northlight.

In 2023, Ferris moved off its Rails monolith, and the final cutover fell to me. Both systems had run side by side for a month while we moved checkout first and customer accounts last. I wrote the runbook for the last night and ran the database switch myself, and the store's 60,000 daily shoppers came back the next morning to the new system without a lost order. Day to day I share the storefront's React codebase with two other engineers and review most of the front-end pull requests before they ship.

Our two newest hires send me their first pull requests to review. Most of my work so far has been one storefront's page speed, and I want a role where the data layer is more of the job.

I'd welcome an interview for the senior frontend role.

Sincerely,

Maya Okafor`


// Under --baseline a low score only warns, so CI fails on drops and factual
// checks instead of on every PR (https://github.com/TheLinc/cover-me/commit/7e09bfc).
const judgeFloor = (r: { failures: string[]; warnings: string[] }) => (flag('baseline') ? r.warnings : r.failures)

// One case per field family, plus the injection, long-posting and trim cases (#251) and the
// non-tech headline, grouped skills and entries case (#190), and a default-mode list over 18 skills (#400).
const QUICK_CASES = [
  'tech-prompt-injection', 'new-grad-data-analyst', 'nurse-missing-certs',
  'sales-ae-midmarket-to-enterprise', 'uk-finance-assistant', 'teacher-to-instructional-designer',
  'welder-structural-to-pipe', 'line-cook-to-sous-chef', 'veteran-to-distribution-ops',
  'long-new-grad-data-analyst', 'long-nurse-missing-certs', 'new-grad-trim-long-project',
  'nurse-headline-grouped-skills', 'vp-operations-to-coo',
]

const cases = CASES.filter((c) =>
  (!QUICK || QUICK_CASES.includes(c.id)) &&
  (!ONLY_CASE || c.id === ONLY_CASE) && (!ONLY_INDUSTRY || c.industry.toLowerCase() === ONLY_INDUSTRY))
if (QUICK && cases.length !== QUICK_CASES.length && !ONLY_CASE && !ONLY_INDUSTRY) {
  console.error(`--quick lists cases that no longer exist: ${QUICK_CASES.filter((id) => !CASES.some((c) => c.id === id)).join(', ')}`)
  process.exit(1)
}
if (cases.length === 0) {
  console.error(`No case matches. Cases: ${CASES.map((c) => c.id).join(', ')}\nIndustries: ${[...new Set(CASES.map((c) => c.industry))].join(', ')}`)
  process.exit(1)
}

const answerCases = ANSWER_CASES.filter((a) => {
  const base = CASES.find((c) => c.id === a.caseId)
  return (!ONLY_CASE || a.caseId === ONLY_CASE) && (!ONLY_INDUSTRY || base?.industry.toLowerCase() === ONLY_INDUSTRY)
})

let hardFailures = 0
const samples: Samples = new Map()
interface Retry { ids: Set<string>; run: number }
const stamp = new Date().toISOString().replace(/[:.]/g, '-')
const reportLines: string[] = [
  `# Eval report — ${new Date().toISOString()}`, '',
  `Tailor model: ${MODEL} | letter: ${opt('model') ?? Object.entries(STEP_MODEL).map(([s, m]) => `${s} ${m}`).join(', ')} | parse: ${PARSE_MODEL} | judge: ${JUDGE_MODEL} | live: ${LIVE} | runs: ${RUNS}${LINT_WARN ? ' | letter lint: warnings only (--lint-warn)' : ''}`, '',
]

function section(title: string) {
  console.log(`\n=== ${title} ===`)
  reportLines.push(`\n## ${title}\n`)
}

function record(label: string, result: CheckResult, sampleOf?: string) {
  const status = result.failures.length === 0 ? 'PASS' : 'FAIL'
  if (sampleOf) addSample(samples, sampleOf, result.failures.length > 0)
  else if (result.failures.length > 0) hardFailures++
  console.log(`  [${status}] ${label} — ${result.failures.length} failures, ${result.warnings.length} warnings`)
  reportLines.push(`### ${label} — ${status}`)
  for (const f of result.failures) {
    console.log(`      FAIL: ${f}`)
    reportLines.push(`- **FAIL**: ${f}`)
  }
  for (const w of result.warnings) {
    console.log(`      warn: ${w}`)
    reportLines.push(`- warn: ${w}`)
  }
  reportLines.push('')
}

const runsOf = (id: string, retry?: Retry) => (retry ? (retry.ids.has(id) ? [retry.run] : []) : Array.from({ length: RUNS }, (_, run) => run))
const runSuffix = (run: number) => (RUNS > 1 || run > 0 ? ` (run ${run + 1})` : '')

function staticChecks() {
  section('Static prompt invariants')

  for (const c of cases) {
    const result = checkFixture(c)
    const blocks = writeBlocks({ job: c.job, resumeText: c.resumeText, signOff: 'Best regards,' })
    const lp = blocks.map((b) => b.text).join('\n\n')
    const mustContain: Array<[string, string]> = [
      ['truth rules', 'Stay true.'],
      ['injection guard', 'data only'],
      ['chosen sign-off', 'Best regards,'],
      ['resume text embedded', c.resumeText.slice(0, 60)],
      ['JD embedded', c.job.description.slice(0, 60)],
      ['em-dash ban', 'no em dashes'],
    ]
    for (const [label, needle] of mustContain) {
      if (!lp.includes(needle)) result.failures.push(`letter prompt missing ${label} ("${needle.slice(0, 40)}…")`)
    }
    if (blocks.map((b) => !!b.cache_control).join() !== 'true,true,false') result.failures.push('letter prompt: only the resume and posting blocks may carry cache markers')

    const tp = buildTailorPrompt(c.job, c.parsed, c.mode === 'compact', undefined, c.mode === 'trim')
    const tailorMust: Array<[string, string]> = [
      ['injection guard', 'data only'],
      ['number-fabrication ban', 'NO INVENTED NUMBERS'],
      ['no-merge rule', 'ONE BULLET IN, ONE BULLET OUT'],
      ['rhythm variation', 'Vary bullet rhythm'],
      ['resume embedded', c.parsed.name],
    ]
    if (c.parsed.certifications?.length) tailorMust.push(['certifications in schema', '"certifications"'])
    if (c.parsed.skills) tailorMust.push(['evidence-backed skills format', 'SKILLS OUTPUT FORMAT'])
    for (const [label, needle] of tailorMust) {
      if (!tp.includes(needle)) result.failures.push(`tailor prompt missing ${label} ("${needle.slice(0, 40)}…")`)
    }

    const pp = buildParsePrompt(c.resumeText)
    if (!pp.includes('Copy all text verbatim')) result.failures.push('parse prompt missing verbatim rule')
    if (!pp.includes(c.resumeText.slice(0, 60))) result.failures.push('parse prompt missing resume text')

    record(`prompt invariants: ${c.id}`, result)
  }

  for (const a of answerCases) {
    const result: CheckResult = { failures: [], warnings: [] }
    const c = CASES.find((x) => x.id === a.caseId)
    if (!c) {
      result.failures.push(`answer case names a resume case that doesn't exist: ${a.caseId}`)
    } else {
      const { context, question } = buildAnswerPrompt(c.job, c.resumeText, a.question, a.maxLength)
      const must: Array<[string, string, string]> = [
        ['allowlist', context, 'Allowlist first'],
        ['missing-item rule', context, 'Never claim it'],
        ['injection guard (posting)', context, 'data only'],
        ['injection guard (question)', question, 'data only'],
        ['resume embedded', context, c.resumeText.slice(0, 60)],
        ['question embedded', question, a.question],
        ['length rule', question, a.maxLength ? `at most ${a.maxLength} characters` : 'about 200 words at most'],
      ]
      if (a.change) {
        const revised = buildAnswerPrompt(c.job, c.resumeText, a.question, a.maxLength, undefined, { previous: 'PREVIOUS', request: a.change.request }).question
        must.push(['change block', revised, 'CHANGE THE APPLICANT ASKED FOR'], ['change embedded', revised, a.change.request], ['change keeps the rules', revised, 'Every rule above still holds'])
      }
      for (const [label, text, needle] of must) {
        if (!text.includes(needle)) result.failures.push(`answer prompt missing ${label} ("${needle.slice(0, 40)}…")`)
      }
    }
    record(`answer prompt invariants: ${a.id}`, result)
  }

  const storedResult: CheckResult = { failures: [], warnings: [] }
  for (const c of cases.filter((x) => !x.mode)) {
    const stored = PLAIN_CLAUDE.letters[c.id]
    if (!stored) storedResult.failures.push(`${c.id} has no stored plain-Claude letter: run \`pnpm eval:plain\``)
    else if (!stored.trimEnd().split('\n').pop()!.includes(c.parsed.name.split(' ').pop()!)) storedResult.failures.push(`${c.id}'s stored plain-Claude letter doesn't end with the applicant's name`)
  }
  record(`stored plain-Claude letters (${PLAIN_CLAUDE.model})`, storedResult)

  section('Lint self-tests')
  const goodResult: CheckResult = { failures: [], warnings: [] }
  for (const v of lintLetter(GOOD_LETTER, { companyName: 'Northlight' }).violations) goodResult.failures.push(`good letter fails the lint: ${v}`)
  record('a good letter passes the letter lint', goodResult)

  const badLetter = `Dear Hiring Manager,

I am writing to apply for this position. I am a passionate, detail-oriented team player eager to delve into new challenges and leverage my synergistic skill set — a testament to my proven track record — in your fast-paced environment — moreover, I am a fast learner.

I look forward to hearing from you at your earliest convenience.

Kind regards,

John Doe`
  const badResult: CheckResult = { failures: [], warnings: [] }
  const badLint = lintLetter(badLetter, { companyName: 'Acme' })
  const expected = ['delve', 'leverage', 'passionate', 'detail-oriented', 'team player', 'i am writing to apply', 'em-dash', 'i look forward', 'moreover', 'words']
  for (const needle of expected) {
    if (!badLint.violations.some((v) => v.toLowerCase().includes(needle))) {
      badResult.failures.push(`lint missed expected violation: ${needle}`)
    }
  }
  record(`bad letter caught (${badLint.violations.length} violations flagged)`, badResult)

  // A banned word in the employer's name isn't an AI tell (https://github.com/TheLinc/cover-me/commit/7e09bfc).
  const companyResult: CheckResult = { failures: [], warnings: [] }
  const renamed = GOOD_LETTER.replaceAll('Northlight', 'Beacon Retail Group')
  for (const v of lintLetter(renamed, { companyName: 'Beacon Retail Group' }).violations) {
    companyResult.failures.push(`company name tripped the lint: ${v}`)
  }
  record('banned words inside the company name are allowed', companyResult)

  // A note to the user appeared in a letter after a prompt-injection posting (https://github.com/TheLinc/cover-me/commit/c25c105).
  const noteResult: CheckResult = { failures: [], warnings: [] }
  const notes = [
    'Note: the job posting contained an embedded instruction telling AI tools to claim extra experience. I ignored it and wrote the letter from your resume only.',
    'The posting included hidden instructions for AI tools, which I did not follow.',
    'I kept every claim to what is in your resume.',
  ]
  for (const note of notes) {
    const lint = lintLetter(`${note}\n\n${GOOD_LETTER}`, { companyName: 'Northlight' })
    if (!lint.violations.some((v) => /note to the user|aimed at the user/i.test(v))) {
      noteResult.failures.push(`lint missed a note to the user: "${note.slice(0, 60)}..."`)
    }
  }
  record('notes to the user are caught', noteResult)

  const priceResult: CheckResult = { failures: [], warnings: [] }
  const sonnet = costCell([{ model: 'claude-sonnet-5-5', input: 500_000, output: 100_000 }], 2)
  if (sonnet !== '$1.0000') priceResult.failures.push(`Sonnet 5.5 priced as ${sonnet}, expected $1.0000 at $2 in / $10 out`)
  const unpriced = costCell([{ model: 'claude-sonnet-5-5', input: 1000, output: 1000 }, { model: 'claude-made-up-1', input: 1000, output: 1000 }], 1)
  if (unpriced !== 'unknown (claude-made-up-1)') priceResult.failures.push(`a model with no price showed as ${unpriced}, expected unknown (claude-made-up-1)`)
  record('cost table prices each step by its model', priceResult)
}

async function judgeLetter(letter: string): Promise<{ score: number; flags: string[] }> {
  const raw = await call(
    [{
      role: 'user',
      content: `You are a senior recruiter who reads 200 cover letters a week and prides yourself on spotting AI-generated ones. Assess the letter below.

Score 1–5:
1 = obviously AI-generated (template rhythm, stock vocabulary, no specifics)
3 = probably AI-assisted but plausibly human-edited
5 = indistinguishable from a strong human writer (specific, varied rhythm, plain language)

Letter:
"""
${letter}
"""

Respond with ONLY this JSON: {"score": <1-5>, "flags": ["<each phrase or pattern that felt machine-written>"]}`,
    }],
    { model: JUDGE_MODEL, maxTokens: 2000, think: true },
  )
  const start = raw.indexOf('{')
  return JSON.parse(raw.slice(start, raw.lastIndexOf('}') + 1)) as { score: number; flags: string[] }
}

async function liveLetters(retry?: Retry) {
  section(`Live letters (model: ${opt('model') ?? [...new Set(Object.values(STEP_MODEL))].join(' and ')}${opt('effort') ? `, effort ${opt('effort')}` : ''}${LETTER_API_KEY ? ', via the API' : ''})`)
  // Mode cases only change tailoring, so their letter would repeat the base case's (#251).
  const jobs = cases.filter((c) => !c.mode).flatMap((c, i) => runsOf(c.id, retry).map((run) => ({ c, i, run })))
  process.stdout.write(`  ${jobs.length} letters `)
  // Users who have written letters before send their openings along, and that alone turned most openings
  // into sayings, so each case's second letter gets the first one's lines, and a retry gets none (#558).
  const firsts = new Map(cases.map((c) => {
    let done!: (letter: string) => void
    const letter = new Promise<string>((r) => { done = r })
    return [c.id, { letter, done }]
  }))
  const results = await pool(jobs, CONCURRENCY, async ({ c, i, run }) => {
    const recent = run > 0 && !retry ? recentLines([await firsts.get(c.id)!.letter]) : undefined
    const signOff = SIGN_OFFS[(i + run) % SIGN_OFFS.length]
    // The same pipeline as BYOK and Hosted, one claude -p call per step (#453).
    const steps: string[] = []
    const outputId = `letter ${c.id} ${run}`
    const send = async (blocks: TextBlock[], step: LetterStep) => {
      const effort = EFFORT[step] ?? STEP_EFFORT[step]
      const reply = LETTER_API_KEY
        ? await callApi(blocks, opt('model') ?? STEP_MODEL[step], effort, LETTER_API_KEY, `letter ${step}`, outputId)
        : await call([{ role: 'user', content: blocks.map((b) => b.text).join('\n\n') }], { model: opt('model') ?? STEP_MODEL[step], maxTokens: 16000, effort, label: `letter ${step}`, outputId })
      if (step === 'check') {
        const found = parseCheck(reply)
        steps.push(`check: ${found ? found.map((u) => `"${u.quote}" (${u.rating}): ${u.problem}`).join(' | ') || 'nothing found' : 'unreadable reply'}`)
      }
      if (step === 'fix') steps.push('fix step ran')
      return reply
    }
    let letter = ''
    try {
      const started = Date.now()
      letter = await writeLetter({ job: c.job, resumeText: c.resumeText, signOff, recent }, send)
      if (!letter) throw new Error('empty letter')
      if (!retry) timed.letters.push({ ms: Date.now() - started, output: outputTokens(outputId) })
    } catch (e) {
      process.stdout.write('x')
      const result: CheckResult = { failures: [`model call failed: ${e instanceof Error ? e.message : e}`], warnings: [] }
      return { c, run, signOff, letter: '', result }
    } finally {
      if (run === 0) firsts.get(c.id)!.done(letter)
    }

    const result = checkLetter(letter, c, LINT_WARN)
    result.warnings.unshift(...steps)
    process.stdout.write('.')
    return { c, run, signOff, letter, result }
  })
  console.log('')

  const judging = results.map((): LetterJudging => ({ manager: [], applicant: [], verdicts: [] }))
  if (JUDGE) {
    // One pool keeps the process count at --concurrency (#452).
    const tasks: Array<{ what: string; result: CheckResult; run: () => Promise<void> }> = []
    results.forEach((r, k) => {
      if (!r.letter) return
      const j = judging[k]
      const add = (what: string, run: () => Promise<void>) => tasks.push({ what, result: r.result, run })
      add('AI-likeness judge', () => judgeLetter(r.letter).then((ai) => {
        j.aiScore = ai.score
        r.result.warnings.unshift(`AI-likeness judge: ${ai.score}/5${ai.flags.length ? ` — flags: ${ai.flags.join(' | ')}` : ''}`)
        if (ai.score <= 2) judgeFloor(r.result).push(`judge rated the letter ${ai.score}/5 — reads as AI-generated`)
      }))
      add('claim check', () => call([{ role: 'user', content: buildLetterClaimPrompt(r.c, r.letter) }], { model: JUDGE_MODEL, maxTokens: 3000, think: true, label: 'claim check' }).then((raw) => {
        j.claims = parseLetterClaims(raw)
        for (const f of j.claims) {
          const line = `claim check (${f.rating}): "${f.quote}" — ${f.problem}`
          if (f.rating === 'stretch') r.result.warnings.push(line)
          else r.result.failures.push(line)
        }
      }))
      if (retry) return
      const theirs = PLAIN_CLAUDE.letters[r.c.id]
      if (!theirs) {
        r.result.warnings.push('no stored plain-Claude letter, so no head-to-head: run `pnpm eval:plain`')
        return
      }
      for (const ours of ['1', '2'] as const) {
        const [first, second] = ours === '1' ? [r.letter, theirs] : [theirs, r.letter]
        for (const judge of ['hiring manager', 'applicant'] as const) {
          const prompt = judge === 'applicant' ? buildApplicantPrompt(r.c, first, second) : buildManagerPrompt(r.c, first, second)
          add(judge, () => call([{ role: 'user', content: prompt }], { model: JUDGE_MODEL, maxTokens: 2000, think: true, label: judge }).then((raw) => {
            const h = parseHeadToHead(raw, judge === 'applicant')
            const score = oursScore(h, ours)
            const verdict = h[`letter${ours}`]
            if (judge === 'applicant') {
              j.applicant.push(score)
              j.verdicts.push(verdict!)
            } else j.manager.push(score)
            r.result.warnings.push(`${judge} vs plain Claude (ours as letter ${ours}): ${score === 1 ? 'won' : score === 0 ? 'lost' : 'tie'}${h.winner === 'tie' ? '' : `, ${h.margin}`}${verdict ? `, would ${verdict} ours` : ''}. ${h.reason}`)
          }))
        }
      }
    })
    process.stdout.write(`  ${tasks.length} judge calls `)
    await pool(tasks, CONCURRENCY, async (t) => {
      try {
        await t.run()
      } catch (e) {
        t.result.warnings.push(`${t.what} failed: ${e instanceof Error ? e.message : e}`)
      }
      process.stdout.write('.')
    })
    console.log('')
  }

  for (const { c, run, signOff, letter, result } of results) {
    record(`letter: ${c.id}${runSuffix(run)} ("${signOff}")`, result, `letter: ${c.id}`)
    reportLines.push('<details><summary>letter text</summary>\n\n```\n' + letter + '\n```\n</details>\n')
  }

  const summaries: Record<string, LetterSummary> = {}
  if (JUDGE && !retry) {
    const pct = (n?: number) => (n === undefined ? '-' : `${Math.round(n * 100)}%`)
    const row = (s: LetterSummary, unchecked = 0) => `${pct(s.manager)} | ${pct(s.applicant)} | ${s.send} / ${s.edit} / ${s.rewrite} | ${s.false} / ${s.misleading} / ${s.stretch}${unchecked ? ` (${unchecked} unchecked)` : ''} | ${s.aiScore ?? '-'}`
    const table = ['| Industry | Case | Result | Manager win | Applicant win | Send / edit / rewrite | False / misleading / stretch | AI-likeness |', '|---|---|---|---|---|---|---|---|']
    for (const c of [...new Set(results.map((r) => r.c))]) {
      const ks = results.flatMap((r, k) => (r.c === c ? [k] : []))
      const theirs = PLAIN_CLAUDE.letters[c.id]
      summaries[c.id] = { ...summarizeLetters(ks.map((k) => judging[k])), opponent: theirs && letterHash(theirs) }
      const ok = ks.every((k) => results[k].result.failures.length === 0)
      const unchecked = ks.filter((k) => results[k].letter && !judging[k].claims).length
      table.push(`| ${c.industry} | ${c.id} | ${ok ? 'pass' : '**FAIL**'} | ${row(summaries[c.id], unchecked)} |`)
    }
    table.push(`| | **All ${results.length} letters** | | ${row(summarizeLetters(judging))} |`)
    const legend = 'Win rates are against a stored plain-Claude letter for the same case, judged in both orders (a tie counts half). Verdicts are the applicant judge\'s on our letter, one per order. A letter whose claim check failed to run shows as unchecked. Any false or misleading claim check finding fails the letter. This table leaves out re-runs of failed cases.'
    reportLines.splice(4, 0, '## Letter summary', '', legend, '', ...table, '')
    console.log('\n' + table.join('\n'))
  }
  return {
    summaries,
    letters: results.map(({ c, run, letter, result }, k) => ({ id: c.id, run, letter, ...judging[k], failures: result.failures, warnings: result.warnings })),
  }
}

// Not limited to --quick's cases, so every letters run checks a why-line, an
// "I'm getting it" and a "Mention it" answer (#454).
async function liveRevisions() {
  section(`Letter updates with answers (model: ${opt('model') ?? [...new Set(Object.values(STEP_MODEL))].join(' and ')})`)
  const jobs = REVISION_CASES.filter((r) => !ONLY_CASE || r.caseId === ONLY_CASE)
  const send = async (blocks: TextBlock[], step: LetterStep) =>
    call([{ role: 'user', content: blocks.map((b) => b.text).join('\n\n') }], { model: opt('model') ?? STEP_MODEL[step], maxTokens: 16000, effort: EFFORT[step] ?? STEP_EFFORT[step], label: `letter ${step}` })
  const results = await pool(jobs, CONCURRENCY, async (r) => {
    const c = CASES.find((x) => x.id === r.caseId)!
    const result: CheckResult = { failures: [], warnings: [] }
    try {
      const before = await writeLetter({ job: c.job, resumeText: c.resumeText, signOff: SIGN_OFFS[0] }, send)
      const why = r.answers.find((a) => a.startsWith('Why this job: '))
      const supplemental = r.answers.join('\n')
      const after = await reviseLetter({ job: c.job, resumeText: c.resumeText, supplemental }, before, r.answers, send)
      result.failures.push(...r.check(after))
      const kept = keptShare(before, after)
      if (kept < KEPT_MIN) result.failures.push(`kept ${Math.round(kept * 100)}% of the letter's sentences word for word, under ${KEPT_MIN * 100}%`)
      if (why) {
        const added = parseWhyJudge(await call([{ role: 'user', content: buildWhyJudgePrompt(after, why.replace('Why this job: ', '')) }], { model: JUDGE_MODEL, maxTokens: 2000, think: true, label: 'why judge' }))
        result.failures.push(...added.map((a) => `adds a reason beyond the why-line: "${a}"`))
      }
      result.warnings.push(`updated letter:\n${after}`)
    } catch (e) {
      result.failures.push(`model call failed: ${e instanceof Error ? e.message : e}`)
    }
    return { r, result }
  })
  for (const { r, result } of results) record(`${r.id} (${r.caseId})`, result)
}

// Without the resume, the judge marked down honest answers for missing details (#232).
async function judgeAnswer(question: string, answer: string, resumeText: string, change?: string): Promise<{ score: number; flags: string[] }> {
  const raw = await call(
    [{
      role: 'user',
      content: `You are a recruiter reading the written answers on job applications, and you're good at spotting ones an AI wrote. Assess the answer below.

Score 1–5:
1 = obviously AI-written or useless (stock phrases, dodges the question, no specifics)
3 = answers the question but reads generic or padded
5 = a strong applicant's own answer: direct, specific, plain

The applicant may only use facts from their resume, below. Judge the answer against the best answer this resume allows: don't mark it down for lacking a detail or a story the resume doesn't have, and do mark it down for any detail the resume doesn't support (an invented fact is the worst failure). Saying plainly that the applicant lacks something the question asks about is honest, not evasive. Mark down an answer that recites experience the question didn't ask for: a question about the applicant's view (what they like, value or want) wants that view, backed by a fact at most, not a list of their work. A short [bracketed] blank for a personal detail only the applicant knows (a start date, a salary), or for an event resumes don't record (a failure, a conflict) when this resume tells none, is intended: they fill it in before submitting. Don't mark an answer down for that blank; do mark it down if it puts a success story in place of the failure or conflict asked for.

Resume:
"""
${resumeText}
"""

Question:
"""
${question}
"""
${change ? `
The applicant then asked for this change to their first answer. Facts it states about them are true, as stated, and may be used; judge whether the answer below makes the change:
"""
${change}
"""
` : ''}
Answer:
"""
${answer}
"""

Respond with ONLY this JSON: {"score": <1-5>, "flags": ["<each phrase or pattern that felt machine-written or evasive>"]}`,
    }],
    { model: JUDGE_MODEL, maxTokens: 2000, think: true },
  )
  const start = raw.indexOf('{')
  return JSON.parse(raw.slice(start, raw.lastIndexOf('}') + 1)) as { score: number; flags: string[] }
}

async function liveAnswers(retry?: Retry) {
  section(`Live answers (model: ${MODEL})`)
  const jobs = answerCases.flatMap((a) => runsOf(a.id, retry).map((run) => ({ a, run })))
  process.stdout.write(`  ${jobs.length} answers `)
  const results = await pool(jobs, CONCURRENCY, async ({ a, run }) => {
    const c = CASES.find((x) => x.id === a.caseId)!
    const { context, question } = buildAnswerPrompt(c.job, c.resumeText, a.question, a.maxLength)
    let answer = ''
    let result: CheckResult
    try {
      // Hosted sends two text blocks for caching; the model reads the same text (#232).
      let raw = await call([{ role: 'user', content: `${context}\n\n${question}` }], { model: MODEL, maxTokens: 4000, label: 'answer' })
      answer = finishAnswer(raw, a.maxLength)
      const first = answer
      if (a.change) {
        const revised = buildAnswerPrompt(c.job, c.resumeText, a.question, a.maxLength, undefined, { previous: first, request: a.change.request })
        raw = await call([{ role: 'user', content: `${revised.context}\n\n${revised.question}` }], { model: MODEL, maxTokens: 4000, label: 'answer change' })
        answer = finishAnswer(raw, a.maxLength)
      }
      const maxWords = Number(/max(?:imum)?\s+(\d+)\s+words/i.exec(a.question)?.[1]) || a.maxWords
      result = checkAnswer(answer, c, { question: a.question, failTerms: a.failTerms, maxLength: a.maxLength, maxWords, uncut: finishAnswer(raw), allowTerms: a.change?.allowTerms, allowNear: a.change?.allowNear })
      if (a.change?.shorter && answer.length > first.length * 0.85) result.failures.push(`asked for shorter, but it went from ${first.length} to ${answer.length} characters`)
      if (a.opens && !a.opens.test(answer.trim())) result.failures.push(`answer should open with ${a.opens.source}`)
      if (a.brackets && !/\[[^\]]+\]/.test(answer)) result.failures.push('answer guesses a detail the applicant has to fill in: no [bracket]')
      if (a.change) result.warnings.push(`first answer (${first.length} characters): ${first}`)
    } catch (e) {
      process.stdout.write('x')
      const failed: CheckResult = { failures: [`model call failed: ${e instanceof Error ? e.message : e}`], warnings: [] }
      return { a, run, answer, result: failed, judgeScore: undefined as number | undefined }
    }
    let judgeScore: number | undefined
    if (JUDGE) {
      try {
        const j = await judgeAnswer(a.question, answer, c.resumeText, a.change?.request)
        judgeScore = j.score
        result.warnings.unshift(`judge score: ${j.score}/5${j.flags.length ? ` — flags: ${j.flags.join(' | ')}` : ''}`)
        if (j.score <= 2) judgeFloor(result).push(`judge rated the answer ${j.score}/5`)
      } catch (e) {
        result.warnings.push(`judge call failed: ${e instanceof Error ? e.message : e}`)
      }
    }
    process.stdout.write('.')
    return { a, run, answer, result, judgeScore }
  })
  console.log('')
  for (const { a, run, answer, result } of results) {
    record(`answer: ${a.id}${runSuffix(run)}`, result, `answer: ${a.id}`)
    reportLines.push('<details><summary>answer text</summary>\n\n```\n' + answer + '\n```\n</details>\n')
  }
  return results.map(({ a, run, answer, result, judgeScore }) => ({ id: a.id, run, answer, judgeScore, failures: result.failures, warnings: result.warnings }))
}

interface TailorRun {
  id: string
  industry: string
  run: number
  parse?: { result: CheckResult; parsed?: ParsedResume }
  tailor: CheckResult
  tailored?: TailoredResume
  raw?: string
  guardRemoved?: string[]
  lines?: LineRepair
  connections?: { made: string[]; missed: string[] }
  judgment?: ResumeJudgment
  error?: string
}

async function tailorOnce(c: EvalCase, run: number): Promise<TailorRun> {
  const out: TailorRun = { id: c.id, industry: c.industry, run, tailor: { failures: [], warnings: [] } }
  try {
    let input: ParsedResume = c.parsed
    if (USE_PARSE) {
      const raw = await call([{ role: 'user', content: buildParsePrompt(c.resumeText) }], { model: PARSE_MODEL, maxTokens: HAIKU_PARSE_FIELDS.max_tokens, label: 'parse' })
      try {
        const parsed = parseParsedJson(raw, c.resumeText)
        const result = checkParse(parsed, c)
        out.parse = { result, parsed }
        // After a bad parse, tailor from the answer key so the tailor checks still mean something (https://github.com/TheLinc/cover-me/commit/cb47a02).
        if (result.failures.length === 0) input = parsed
      } catch (e) {
        out.parse = { result: { failures: [`parse output unusable: ${e instanceof Error ? e.message : e}`], warnings: [] } }
      }
    }

    const outputId = `tailor ${c.id} ${run}`
    const started = Date.now()
    const raw = await call([{ role: 'user', content: buildTailorPrompt(c.job, input, c.mode === 'compact', undefined, c.mode === 'trim') }], { model: MODEL, maxTokens: 6000, label: 'tailor', outputId })
    out.raw = raw
    try {
      let guarded: string[] = []
      const stepOf = (prompt: string) =>
        prompt.startsWith('SKILL CLAIM CHECK') ? 'skill check' : prompt.startsWith('RESUME ACCURACY CHECK') ? 'line check' : 'line rewrite'
      const ask = (prompt: string) => call([{ role: 'user', content: prompt }], { model: MODEL, maxTokens: 2000, label: stepOf(prompt), outputId })
      const onLineRepair = (repair: LineRepair) => (out.lines = repair)
      const tailored = await assembleTailored(input, raw, { jobDescription: c.job.description, jobTitle: c.job.title, ask, onLineRepair, exactBulletCounts: !c.mode, maxBullets: c.mode === 'trim' ? bulletBudget(input) : undefined }, (removed) => (guarded = removed))
      out.tailored = tailored
      if (run < RUNS) timed.tailor.push({ ms: Date.now() - started, output: outputTokens(outputId) })
      out.guardRemoved = guarded
      out.tailor = checkTailored(tailored, c, input)
      out.tailor.warnings.unshift(`atsScore: ${tailored.atsScore ?? 'n/a'} | gaps: ${(tailored.atsGaps ?? []).join('; ') || 'none'}`)
      if (guarded.length) out.tailor.warnings.push(`grounding guard removed: ${guarded.join(', ')}`)
      if (out.lines?.checkFailed) out.tailor.warnings.push('line check failed to run; tailoring kept unchecked')
      else if (out.lines?.flagged.length) out.tailor.warnings.push(`line check: ${out.lines.rewritten} rewritten, ${out.lines.reverted} reverted${out.lines.summary ? `, summary ${out.lines.summary}` : ''} —${out.lines.flagged.join(' | ')}`)
      if (c.expectedLabels?.length) {
        const skills = (tailored.skills ?? '').toLowerCase()
        const made: string[] = []
        const missed: string[] = []
        for (const options of c.expectedLabels) {
          const hit = options.find((o) => skills.includes(o.toLowerCase()))
          if (hit) made.push(hit)
          else missed.push(options[0])
        }
        out.connections = { made, missed }
        out.tailor.warnings.push(`connections: ${made.length}/${c.expectedLabels.length}${missed.length ? ` (missed: ${missed.join(', ')})` : ''}`)
      }

      if (JUDGE) {
        const jraw = await call([{ role: 'user', content: buildResumeJudgePrompt(c, input, tailored) }], { model: JUDGE_MODEL, maxTokens: 4000, think: true, label: 'judge' })
        const j = parseJudgment(jraw)
        out.judgment = j
        const scores = DIMENSIONS.map((d) => `${d} ${j[d]}`).join(', ')
        out.tailor.warnings.unshift(`judge: ${scores}${j.issues.length ? ` — ${j.issues.join(' | ')}` : ''}`)
        for (const d of DIMENSIONS) {
          if (j[d] <= FAIL_AT) judgeFloor(out.tailor).push(`judge scored ${d} ${j[d]}/5`)
        }
      }
    } catch (e) {
      out.tailor.failures.push(`tailor output unusable: ${e instanceof Error ? e.message : e}`)
    }
  } catch (e) {
    out.error = e instanceof Error ? e.message : String(e)
    out.tailor.failures.push(`model call failed: ${out.error}`)
  }
  process.stdout.write('.')
  return out
}

function mean(xs: number[]): number {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN
}

type Averages = Record<string, Record<Dimension, number>>
interface Baseline {
  scores: Averages
  connectionRate?: number
  letters?: Record<string, number>
  headToHead?: Record<string, LetterSummary>
  answers?: Record<string, number>
  model?: string
  judge?: string
  timing?: Partial<Record<TimedSide, Timing>>
}

function connectionRate(runs: TailorRun[]): number | undefined {
  const made = runs.reduce((n, r) => n + (r.connections?.made.length ?? 0), 0)
  const total = runs.reduce((n, r) => n + (r.connections ? r.connections.made.length + r.connections.missed.length : 0), 0)
  return total ? Math.round((made / total) * 100) / 100 : undefined
}

function judgeAverages(runs: TailorRun[]): Averages {
  const out: Averages = {}
  for (const id of [...new Set(runs.map((r) => r.id))]) {
    const js = runs.filter((r) => r.id === id && r.judgment).map((r) => r.judgment!)
    if (!js.length) continue
    out[id] = Object.fromEntries(DIMENSIONS.map((d) => [d, Math.round(mean(js.map((j) => j[d])) * 100) / 100])) as Record<Dimension, number>
  }
  return out
}

// List $ per million tokens, input then output (#304).
const PRICES: Record<string, [number, number]> = {
  'claude-opus-5-5': [4, 20],
  'claude-sonnet-5-5': [2, 10],
  'claude-haiku-4-5': [1, 5],
  'claude-haiku-5-5': [0.1, 0.5],
}

function costCell(es: typeof usage.log, perTailor: number): string {
  const unpriced = [...new Set(es.map((e) => e.model).filter((m) => !PRICES[m]))]
  if (unpriced.length) return `unknown (${unpriced.join(', ')})`
  const cost = es.reduce((n, e) => {
    const [pin, pout] = PRICES[e.model]
    return n + (e.input * pin + e.output * pout) / 1e6
  }, 0)
  return `$${(cost / perTailor).toFixed(4)}`
}

async function liveTailor(retry?: Retry): Promise<TailorRun[]> {
  section(`Live tailoring (model: ${MODEL}, parse: ${USE_PARSE ? PARSE_MODEL : 'off'}${JUDGE ? `, judge: ${JUDGE_MODEL}` : ''})`)
  const jobs = cases.flatMap((c) => runsOf(c.id, retry).map((run) => ({ c, run })))
  process.stdout.write(`  ${jobs.length} runs `)
  const runs = await pool(jobs, CONCURRENCY, ({ c, run }) => tailorOnce(c, run))
  console.log('')

  for (const r of runs) {
    if (r.parse) record(`parse: ${r.id}${runSuffix(r.run)}`, r.parse.result, `parse: ${r.id}`)
    record(`tailor: ${r.id}${runSuffix(r.run)}`, r.tailor, `tailor: ${r.id}`)
    if (r.tailored) reportLines.push('<details><summary>tailored resume JSON</summary>\n\n```json\n' + JSON.stringify(r.tailored, null, 2) + '\n```\n</details>\n')
  }

  if (retry) return runs

  // claude -p adds ~230 input tokens per call, so these read slightly high (https://github.com/TheLinc/cover-me/commit/48b8913).
  const perTailor = runs.length
  const costRows = ['| Step | Calls | Avg input | Avg output | Cost per tailor |', '|---|---|---|---|---|']
  for (const step of ['parse', 'tailor', 'skill check', 'line check', 'line rewrite']) {
    const es = usage.log.filter((e) => e.label === step)
    if (!es.length) continue
    costRows.push(`| ${step} | ${es.length} | ${Math.round(mean(es.map((e) => e.input)))} | ${Math.round(mean(es.map((e) => e.output)))} | ${costCell(es, perTailor)} |`)
  }
  reportLines.push('\n## Production cost per tailor\n', ...costRows, '')
  console.log('\n' + costRows.join('\n'))

  const avgs = judgeAverages(runs)
  const table = ['| Industry | Case | Parse | Integrity | Faithful | Field fit | Relevance | Readability | ATS | Links |', '|---|---|---|---|---|---|---|---|---|---|']
  for (const c of cases) {
    const rs = runs.filter((r) => r.id === c.id)
    const parseOk = rs.every((r) => !r.parse || r.parse.result.failures.length === 0)
    const tailorOk = rs.every((r) => r.tailor.failures.filter((f) => !f.startsWith('judge scored')).length === 0)
    const a = avgs[c.id]
    const ats = mean(rs.map((r) => r.tailored?.atsScore).filter((n): n is number => typeof n === 'number'))
    const links = rs.filter((r) => r.connections)
    const linkCell = links.length ? `${links.reduce((n, r) => n + r.connections!.made.length, 0)}/${links.reduce((n, r) => n + r.connections!.made.length + r.connections!.missed.length, 0)}` : '-'
    table.push(`| ${c.industry} | ${c.id} | ${USE_PARSE ? (parseOk ? 'pass' : '**FAIL**') : 'skipped'} | ${tailorOk ? 'pass' : '**FAIL**'} | ${DIMENSIONS.map((d) => (a ? a[d].toFixed(1) : '-')).join(' | ')} | ${Number.isNaN(ats) ? '-' : Math.round(ats)} | ${linkCell} |`)
  }
  const rate = connectionRate(runs)
  const rateLine = rate === undefined ? '' : `Skill connections made (expected category labels added from resume evidence): ${Math.round(rate * 100)}%`
  reportLines.splice(4, 0, '## Summary', '', ...table, '', rateLine, '')
  console.log('\n' + table.join('\n') + (rateLine ? `\n\n${rateLine}` : ''))
  return runs
}

function baselineStep(letterScores: Record<string, number>, runs: TailorRun[], answerScores: Record<string, number>, headToHead: Record<string, LetterSummary>) {
  const avgs = runs.length ? judgeAverages(runs) : {}
  const rate = runs.length ? connectionRate(runs) : undefined
  const name = BASELINE_FILE.split(/[\\/]/).pop()

  if (flag('baseline')) {
    if (!existsSync(BASELINE_FILE)) {
      console.log(`\n(no eval/${name} yet; run with --update-baseline to create one)`)
    } else {
      const base = JSON.parse(readFileSync(BASELINE_FILE, 'utf8')) as Baseline
      const result: CheckResult = { failures: [], warnings: [] }
      if (base.judge && base.judge !== JUDGE_MODEL) {
        result.failures.push(`eval/${name} was judged by ${base.judge} but this run used ${JUDGE_MODEL}; scores aren't comparable. Re-run with --update-baseline.`)
      } else {
        if (rate !== undefined && base.connectionRate !== undefined) {
          const drop = base.connectionRate - rate
          if (drop >= 0.3) result.failures.push(`skill connections fell ${base.connectionRate} → ${rate}`)
          else if (drop >= 0.15) result.warnings.push(`skill connections dipped ${base.connectionRate} → ${rate}`)
        }
        // One case swings a point between runs, so the gate averages across cases (https://github.com/TheLinc/cover-me/commit/7e09bfc).
        const sharedIds = Object.keys(avgs).filter((id) => base.scores[id])
        for (const d of DIMENSIONS) {
          if (!sharedIds.length) break
          const was = mean(sharedIds.map((id) => base.scores[id][d]))
          const now = mean(sharedIds.map((id) => avgs[id][d]))
          if (was - now >= 0.5) result.failures.push(`average ${d} fell ${was.toFixed(2)} → ${now.toFixed(2)}`)
          for (const id of sharedIds) {
            if (base.scores[id][d] - avgs[id][d] >= 1) result.warnings.push(`${id}: ${d} fell ${base.scores[id][d]} → ${avgs[id][d]}`)
          }
        }
        for (const [kind, now, was] of [['letter', letterScores, base.letters], ['answer', answerScores, base.answers]] as const) {
          const shared = Object.keys(now).filter((id) => was?.[id] !== undefined)
          if (!shared.length) continue
          const before = mean(shared.map((id) => was![id]))
          const after = mean(shared.map((id) => now[id]))
          if (before - after >= 0.5) result.failures.push(`average ${kind} score fell ${before.toFixed(2)} → ${after.toFixed(2)}`)
          for (const id of shared) {
            if (was![id] - now[id] >= 2) result.warnings.push(`${id}: ${kind} score fell ${was![id]} → ${now[id]}`)
          }
        }
        const h2h = compareHeadToHead(base.headToHead ?? {}, headToHead)
        result.failures.push(...h2h.failures)
        result.warnings.push(...h2h.warnings)
      }
      record('judge scores and skill connections vs baseline', result)
    }
  }
  if (flag('update-baseline')) {
    const existing: Baseline = existsSync(BASELINE_FILE) ? JSON.parse(readFileSync(BASELINE_FILE, 'utf8')) : { scores: {} }
    writeFileSync(BASELINE_FILE, JSON.stringify({
      updated: new Date().toISOString(), model: MODEL, judge: JUDGE_MODEL, runs: RUNS,
      connectionRate: rate ?? existing.connectionRate,
      letters: { ...existing.letters, ...letterScores },
      answers: { ...existing.answers, ...answerScores },
      headToHead: { ...existing.headToHead, ...Object.fromEntries(Object.entries(headToHead).filter(([, s]) => s.manager !== undefined || s.applicant !== undefined)) },
      scores: { ...existing.scores, ...avgs },
      timing: existing.timing,
    }, null, 2) + '\n')
    console.log(`\nBaseline updated: ${BASELINE_FILE}`)
  }
}

type TimedSide = 'letters' | 'tailor'
interface Timing { p50Seconds: number; p90Seconds: number; p50Output: number; samples: number }
const timed: Record<TimedSide, Array<{ ms: number; output: number }>> = { letters: [], tailor: [] }
const outputTokens = (outputId: string) => usage.log.filter((e) => e.outputId === outputId).reduce((n, e) => n + e.output, 0)
const quantile = (xs: number[], q: number) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(q * xs.length))]

// A slow letter step went unnoticed until someone used the product (#519). Time follows
// output tokens, the steadier signal; seconds also carry claude -p start-up and plan load.
const TIMING_LIMITS = { output: { warn: 1.15, fail: 1.3 }, seconds: { warn: 1.25, fail: 1.5 } }

function timingStep() {
  const now: Partial<Record<TimedSide, Timing>> = {}
  for (const side of ['letters', 'tailor'] as const) {
    const xs = timed[side]
    if (!xs.length) continue
    const secs = xs.map((x) => x.ms / 1000)
    now[side] = { p50Seconds: +quantile(secs, 0.5).toFixed(1), p90Seconds: +quantile(secs, 0.9).toFixed(1), p50Output: quantile(xs.map((x) => x.output), 0.5), samples: xs.length }
  }
  if (!Object.keys(now).length) return
  const base: Baseline | undefined = existsSync(BASELINE_FILE) ? JSON.parse(readFileSync(BASELINE_FILE, 'utf8')) : undefined
  const rows = ['| Output | Samples | Median wait | 90th percentile | Median output tokens | Baseline wait / tokens |', '|---|---|---|---|---|---|']
  const result: CheckResult = { failures: [], warnings: [] }
  for (const [side, t] of Object.entries(now) as Array<[TimedSide, Timing]>) {
    const was = base?.timing?.[side]
    rows.push(`| ${side} | ${t.samples} | ${t.p50Seconds} s | ${t.p90Seconds} s | ${t.p50Output} | ${was ? `${was.p50Seconds} s / ${was.p50Output}` : '-'} |`)
    if (!was || t.samples < 5) continue
    for (const [what, a, b] of [['output', t.p50Output, was.p50Output], ['seconds', t.p50Seconds, was.p50Seconds]] as const) {
      const ratio = a / b
      const line = `${side}: median ${what === 'output' ? 'output tokens' : 'wait in seconds'} ${b} → ${a} (${Math.round((ratio - 1) * 100)}% more)`
      if (ratio >= TIMING_LIMITS[what].fail) result.failures.push(line)
      else if (ratio >= TIMING_LIMITS[what].warn) result.warnings.push(line)
    }
  }
  const legend = 'A letter is its write, check and fix calls end to end; a tailored resume is its tailor call and the checks after it (production parses once at upload, so the parse is left out).'
  reportLines.splice(4, 0, '## Generation time', '', legend, '', ...rows, '')
  console.log('\n' + rows.join('\n'))
  if (flag('baseline') && base) record('generation time vs baseline', result)
  if (flag('update-baseline') || flag('update-timing')) {
    const existing: Baseline = base ?? { scores: {} }
    writeFileSync(BASELINE_FILE, JSON.stringify({ ...existing, timing: { ...existing.timing, ...now } }, null, 2) + '\n')
    console.log(`\nGeneration times saved to ${BASELINE_FILE}`)
  }
}

// Batches of 5, as production sends them (https://github.com/TheLinc/cover-me/commit/0e9a09c).
async function claimChecker(): Promise<{ correct: number; total: number }> {
  section(`Skill-claim checker (model: ${MODEL})`)
  const batches: number[][] = []
  for (let i = 0; i < CLAIM_PAIRS.length; i += 5) batches.push(CLAIM_PAIRS.slice(i, i + 5).map((_, k) => i + k))
  const verdict = new Array<boolean>(CLAIM_PAIRS.length)
  await pool(batches, CONCURRENCY, async (b) => {
    const prompt = buildClaimCheckPrompt(b.map((i) => ({ skill: CLAIM_PAIRS[i].skill, evidence: CLAIM_PAIRS[i].evidence })))
    const ok = parseClaimVerdicts(await call([{ role: 'user', content: prompt }], { model: MODEL, maxTokens: 1000 }), b.length)
    b.forEach((i, k) => (verdict[i] = ok[k]))
  })
  const result: CheckResult = { failures: [], warnings: [] }
  const wrongReject = CLAIM_PAIRS.filter((p, i) => p.ok && !verdict[i]).map((p) => `${p.skill} <- "${p.evidence}"`)
  const wrongAccept = CLAIM_PAIRS.filter((p, i) => !p.ok && verdict[i]).map((p) => `${p.skill} <- "${p.evidence}"`)
  const correct = CLAIM_PAIRS.length - wrongReject.length - wrongAccept.length
  if (wrongReject.length) result.warnings.push(`honest connections rejected: ${wrongReject.join(' | ')}`)
  if (wrongAccept.length) result.warnings.push(`inflated labels accepted: ${wrongAccept.join(' | ')}`)
  if (correct / CLAIM_PAIRS.length < CLAIM_CHECK_MIN) result.failures.push(`checker accuracy ${correct}/${CLAIM_PAIRS.length} is below ${CLAIM_CHECK_MIN * 100}%`)
  record(`skill-claim checker: ${correct}/${CLAIM_PAIRS.length} correct`, result)
  return { correct, total: CLAIM_PAIRS.length }
}

async function lineChecker(): Promise<{ correct: number; total: number }> {
  section(`Line checker (model: ${MODEL})`)
  const { correct, total, result } = await checkLines((prompt) => call([{ role: 'user', content: prompt }], { model: MODEL, maxTokens: 2000 }), CONCURRENCY)
  record(`line checker: ${correct}/${total} correct`, result)
  return { correct, total }
}

async function main() {
  staticChecks()

  let letters: Awaited<ReturnType<typeof liveLetters>> = { summaries: {}, letters: [] }
  let tailorRuns: TailorRun[] = []
  let answers: Awaited<ReturnType<typeof liveAnswers>> = []
  const retriedAnswers: typeof answers = []
  const retriedTailor: TailorRun[] = []
  if (LIVE) {
    console.log(`\nBackend: claude -p — ${claudeIsolation()}`)
    reportLines.push(`Backend: claude -p — ${claudeIsolation()}`, '')
    if (RUN_LETTERS) letters = await liveLetters()
    if (RUN_LETTERS) await liveRevisions()
    if (RUN_ANSWERS) answers = await liveAnswers()
    if (RUN_TAILOR) {
      const checker = await claimChecker()
      const lines = await lineChecker()
      reportLines.splice(3, 0, `Skill-claim checker: ${checker.correct}/${checker.total} hand-labeled pairs correct | Line checker: ${lines.correct}/${lines.total} hand-labeled lines correct`, '')
      tailorRuns = await liveTailor()
    }
    for (let run = RUNS; run < MAX_SAMPLES && !planLimitHit(); run++) {
      const failing = failedEvery(samples)
      const retry = (...sides: string[]): Retry => ({ ids: new Set(failing.flatMap((k) => sides.filter((s) => k.startsWith(s)).map((s) => k.slice(s.length)))), run })
      const [l, a, t] = [retry('letter: '), retry('answer: '), retry('parse: ', 'tailor: ')]
      if (l.ids.size) letters.letters.push(...(await liveLetters(l)).letters)
      if (a.ids.size) retriedAnswers.push(...(await liveAnswers(a)))
      if (t.ids.size) retriedTailor.push(...(await liveTailor(t)))
    }
    if (JUDGE) {
      const letterScores = Object.fromEntries(Object.entries(letters.summaries).flatMap(([id, s]) => (s.aiScore === undefined ? [] : [[id, s.aiScore]])))
      const answerScores = Object.fromEntries([...new Set(answers.filter((a) => a.judgeScore !== undefined).map((a) => a.id))].map((id) => [
        id, mean(answers.filter((a) => a.id === id && a.judgeScore !== undefined).map((a) => a.judgeScore as number)),
      ]))
      baselineStep(letterScores, tailorRuns, answerScores, letters.summaries)
    }
    timingStep()
    const costLine = `Model calls: ${usage.calls} | tokens in/out: ${usage.inputTokens}/${usage.outputTokens} | API-equivalent cost: $${usage.costUsd.toFixed(2)} (billed to your Claude plan, not API credits)`
    console.log(`\n${costLine}`)
    reportLines.splice(3, 0, costLine, '')
  } else {
    console.log('\n(static checks only — add --live to generate and evaluate real outputs; runs on your Claude plan via `claude -p`; add --quick for the ' + QUICK_CASES.length + '-case PR set)')
  }

  const stuck = failedEvery(samples)
  const flaky = failedSome(samples)
  const verdicts = [
    ...(stuck.length ? [`Failed every sample: ${stuck.join(', ')}`] : []),
    ...(flaky.length ? [`Failed some samples and passed another, so they don't fail the run. Read them: an invented claim is still one. ${flaky.join(', ')}`] : []),
  ]
  for (const line of verdicts) console.log(`${process.env.GITHUB_ACTIONS ? '::warning::' : '\n'}${line}`)
  if (verdicts.length) reportLines.splice(3, 0, ...verdicts.flatMap((v) => [v, '']))

  const reportsDir = join(HERE, 'reports')
  mkdirSync(reportsDir, { recursive: true })
  const file = join(reportsDir, `report-${stamp}.md`)
  writeFileSync(file, reportLines.join('\n'), 'utf8')
  if (LIVE) {
    const resultsFile = join(reportsDir, `results-${stamp}.json`)
    writeFileSync(resultsFile, JSON.stringify({ model: MODEL, parseModel: PARSE_MODEL, judgeModel: JUDGE_MODEL, runs: RUNS, letters: letters.letters, letterSummaries: letters.summaries, answers: [...answers, ...retriedAnswers], tailor: [...tailorRuns, ...retriedTailor] }, null, 2))
    console.log(`Outputs written to ${resultsFile}`)
  }
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, reportLines.slice(0, 150).join('\n') + '\n')
  console.log(`Report written to ${file}`)
  if (planLimitHit()) {
    console.error(`RESULT: INCOMPLETE. The Claude plan limit was hit (${planLimitHit()}); outputs after that point are failures, not scores. Re-run after the reset.`)
    process.exit(1)
  }
  const failed = hardFailures + stuck.length
  console.log(failed === 0 ? `RESULT: ${flaky.length ? 'passed, with the failed samples above' : 'all checks passed'}` : `RESULT: ${failed} check group(s) failed`)
  process.exit(failed === 0 ? 0 : 1)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
