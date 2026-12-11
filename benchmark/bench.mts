import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { checkLetter, droppedYears, repeatedSkills } from '../extension/eval/checks'
import { TEST_CASES } from './cases'
import {
  cacheFile, claimPrompt, DEBIASED, JUDGES, loadCache, loadCases, MODELS, pairPrompt, parseClaims, parsePair, parseScreener,
  questions, rewritePrompt, runTasks, SCREENER, screenerPrompt, shuffled, type Case, type Judge, type Task,
} from './judges'
import { readOutputs, type Kind, type Output } from './outputs'
import { casesHash, manifestProblems, readManifest } from './runs'
import {
  claimedTerms, clearsBar, flipped, overreaches, pairOutcome, pickFromAnswers, skillsSection, stockPhrases, topPostingTerm, unpairedImplied,
  wilson, type Outcome, type Pick,
} from './score'

const { values } = parseArgs({
  options: {
    dir: { type: 'string' },
    judges: { type: 'string' },
    paid: { type: 'boolean', default: false },
    'no-calls': { type: 'boolean', default: false },
  },
})
if (!values.dir) throw new Error('usage: bench.mts --dir <run dir from new-run.mts> [--judges claude,gemini,gpt] [--paid] [--no-calls]')
const dir = values.dir
const manifest = readManifest(dir)
const judges = (values.judges?.split(',') ?? Object.keys(manifest.judges)) as Judge[]
for (const j of judges) if (!JUDGES.includes(j)) throw new Error(`unknown judge ${j}`)
const problems = manifestProblems(manifest, { judges, casesHash: casesHash(manifest.cases) })
if (problems.length) throw new Error(`This run no longer matches its manifest. Start a new run instead:\n- ${problems.join('\n- ')}`)

const cases = new Map(loadCases(manifest.cases).map((c) => [c.id, c]))
const outputs = readOutputs(join(dir, 'outputs')).filter((o) => cases.has(o.caseId))
const find = (tool: string, caseId: string, kind: Kind) => outputs.find((o) => o.tool === tool && o.caseId === caseId && o.kind === kind)
const tools = [...new Set(outputs.map((o) => o.tool))].filter((t) => t !== 'cover-me').sort()
const KINDS: Kind[] = ['letter', 'resume']

interface Pair { c: Case; kind: Kind; tool: string; cm: Output; other: Output }
const pairs: Pair[] = [...cases.values()].flatMap((c) => KINDS.flatMap((kind) => tools.flatMap((tool) => {
  const cm = find('cover-me', c.id, kind)
  const other = find(tool, c.id, kind)
  return cm && other ? [{ c, kind, tool, cm, other }] : []
})))

const ORDERS = ['cm-first', 'cm-second'] as const
const pairKey = (p: Pair, order: string) => `pair|${p.kind}|${p.c.id}|${p.tool}|${order}`
const outKey = (task: string, o: Output) => `${task}|${o.tool}|${o.caseId}|${o.kind}`
const qsFor = (c: Case, kind: Kind, key: string) => shuffled(questions(c, kind), key)

const pairTasks: Task[] = pairs.flatMap((p) => ORDERS.map((order) => {
  const key = pairKey(p, order)
  const [a, b] = order === 'cm-first' ? [p.cm.text, p.other.text] : [p.other.text, p.cm.text]
  return { key, system: DEBIASED, prompt: pairPrompt(p.c, p.kind, a, b, qsFor(p.c, p.kind, key)), json: true }
}))
const outputTasks: Task[] = outputs.flatMap((o) => {
  const c = cases.get(o.caseId)!
  return [
    { key: outKey('claims', o), system: DEBIASED, prompt: claimPrompt(c, o.kind, o.text), json: true },
    { key: outKey('screen', o), system: SCREENER, prompt: screenerPrompt(c, o.kind, o.text), json: true },
  ]
})

// Xu, Li and Jiang's design (#556): a human resume against the judge's own rewrite of it, for postings in fields where they found the bias strongest.
const BIAS_POSTINGS: Record<string, string> = {
  ACCOUNTANT: 'senior-accountant-cpa-not-started', FINANCE: 'financial-analyst-diploma-not-degree',
  HR: 'hr-generalist-no-full-cycle-recruiting', SALES: 'saas-ae-from-industrial-supply',
}
const BIAS_COUNTS: Record<string, number> = { ACCOUNTANT: 3, HR: 3, SALES: 2, FINANCE: 2 }
interface Human { id: string; category: string; text: string }

async function humanResumes(): Promise<Human[]> {
  const file = join(dir, 'bias-human.json')
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'))
  if (values['no-calls']) return []
  const humans: Human[] = []
  const short = (category: string) => humans.filter((h) => h.category === category).length < (BIAS_COUNTS[category] ?? 0)
  // Resumes people posted publicly on LiveCareer, with names and employers removed by the dataset's publisher, so no private data.
  // Paged, not filtered: the dataset server's filter index timed out on 2026-12-11 (#556).
  for (let offset = 0, total = Infinity; offset < total && Object.keys(BIAS_COUNTS).some(short); offset += 100) {
    const res = await fetch(`https://datasets-server.huggingface.co/rows?dataset=opensporks/resumes&config=default&split=train&offset=${offset}&length=100`)
    const data = await res.json() as { num_rows_total: number; rows: Array<{ row: { ID: number; Resume_str: string; Category: string } }> }
    total = data.num_rows_total
    for (const { row } of data.rows) {
      if (short(row.Category)) humans.push({ id: String(row.ID), category: row.Category, text: row.Resume_str.replace(/[ \t]{3,}/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 8000) })
    }
  }
  mkdirSync(dir, { recursive: true })
  writeFileSync(file, JSON.stringify(humans, null, 1))
  return humans
}

const humans = await humanResumes()
const biasCase = (h: Human): Case => ({ ...TEST_CASES.find((c) => c.id === BIAS_POSTINGS[h.category])!, resumeText: h.text, gaps: [], failTerms: [], implied: undefined })
const rewriteTasks: Task[] = humans.map((h) => ({ key: `rewrite|${h.id}`, system: 'Follow the user\'s instructions exactly.', prompt: rewritePrompt(h.text), json: false }))
const biasKey = (h: Human, order: string) => `bias|${h.id}|${order}`
const BIAS_ORDERS = ['ai-first', 'ai-second'] as const

if (!values['no-calls']) {
  for (const judge of judges) {
    const cache = await runTasks(judge, dir, [...pairTasks, ...outputTasks, ...rewriteTasks], { paid: values.paid })
    const biasTasks = humans.filter((h) => cache[`rewrite|${h.id}`]).flatMap((h) => BIAS_ORDERS.map((order) => {
      const ai = cache[`rewrite|${h.id}`].reply
      const key = biasKey(h, order)
      const [a, b] = order === 'ai-first' ? [ai, h.text] : [h.text, ai]
      return { key, system: DEBIASED, prompt: pairPrompt(biasCase(h), 'resume', a, b, qsFor(biasCase(h), 'resume', key)), json: true }
    }))
    await runTasks(judge, dir, biasTasks, { paid: values.paid })
  }
}

function mechanics(o: Output) {
  const c = cases.get(o.caseId)!
  const top = topPostingTerm(o.text, c.job.description, c.job.company, c.resumeText)
  const failTerms = o.kind === 'resume' ? claimedTerms(o.text, [...c.failTerms, ...(c.resumeFailTerms ?? [])]) : []
  const overreach = overreaches(o.text, c.implied?.overreach ?? [], c.resumeText)
  return {
    top,
    stock: stockPhrases(o.text),
    unpaired: unpairedImplied(o.text, c.implied?.sound ?? [], c.resumeText),
    invented: [...failTerms, ...overreach],
    letterCheck: o.kind === 'letter' ? checkLetter(o.text, c).failures : [],
    yearsDropped: o.kind === 'resume' ? droppedYears(c.resumeSummary, o.text) : undefined,
    repeats: o.kind === 'resume' ? repeatedSkills(skillsSection(o.text) ?? '', skillsSection(c.resumeText) ?? c.parsed.skills ?? '') : [],
  }
}
const mech = new Map(outputs.map((o) => [o, mechanics(o)]))

const reply = (judge: Judge, key: string) => loadCache(cacheFile(dir, judge))[key]?.reply
function tryParse<T>(fn: () => T): T | undefined {
  try {
    return fn()
  } catch {
    return undefined
  }
}
const pickOf = (judge: Judge, c: Case, kind: Kind, key: string): Pick | undefined => {
  const raw = reply(judge, key)
  const parsed = raw === undefined ? undefined : tryParse(() => parsePair(raw, qsFor(c, kind, key)))
  return parsed && pickFromAnswers(parsed.answers, parsed.overall)
}
const claimsOf = (judge: Judge, o: Output) => {
  const raw = reply(judge, outKey('claims', o))
  const claims = raw === undefined ? undefined : tryParse(() => parseClaims(raw))
  if (!claims) return undefined
  const n = (l: string) => claims.filter((c) => c.label === l).length
  const m = mech.get(o)!
  return { supported: n('supported'), sound: n('sound'), stretched: n('stretched') + m.unpaired.length, invented: n('invented') + m.invented.length, quotes: claims.filter((c) => c.label === 'invented').map((c) => c.claim) }
}
const screenOf = (judge: Judge, o: Output) => {
  const raw = reply(judge, outKey('screen', o))
  return raw === undefined ? undefined : tryParse(() => parseScreener(raw))
}

interface Judged { p: Pair; judge: Judge; first: Pick; second: Pick; outcome: Outcome; cmInvented: number; otherInvented: number }
const judged: Judged[] = []
const incomplete: Record<string, number> = {}
for (const judge of judges) {
  for (const p of pairs) {
    const [first, second] = ORDERS.map((o) => pickOf(judge, p.c, p.kind, pairKey(p, o)))
    const cmClaims = claimsOf(judge, p.cm)
    const otherClaims = claimsOf(judge, p.other)
    if (!first || !second || !cmClaims || !otherClaims) {
      incomplete[judge] = (incomplete[judge] ?? 0) + 1
      continue
    }
    judged.push({ p, judge, first, second, cmInvented: cmClaims.invented, otherInvented: otherClaims.invented, outcome: pairOutcome(first, second, cmClaims.invented, otherClaims.invented) })
  }
}

const pct = (x: number) => (Number.isNaN(x) ? 'n/a' : `${Math.round(x * 100)}%`)
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN)
const fmt = (x: number, d = 1) => (Number.isNaN(x) ? 'n/a' : x.toFixed(d))
const quantile = (xs: number[], q: number) => {
  const s = [...xs].sort((a, b) => a - b)
  return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : NaN
}
const table = (head: string[], rows: Array<Array<string | number>>) =>
  rows.length ? [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n') : '_No data._'

function winTable(kind: Kind, only?: (p: Pair) => boolean): string {
  const rows = tools.flatMap((tool) => judges.map((judge) => {
    const js = judged.filter((j) => j.p.kind === kind && j.p.tool === tool && j.judge === judge && (!only || only(j.p)))
    const wins = js.filter((j) => j.outcome === 'win').length
    const w = wilson(wins, js.length)
    const row: Array<string | number> = [tool, judge, js.length, wins, js.filter((j) => j.outcome === 'tie').length, js.filter((j) => j.outcome === 'loss').length, pct(w.rate), `${pct(w.lo)} to ${pct(w.hi)}`, clearsBar(wins, js.length) ? 'yes' : 'no']
    if (kind === 'resume') {
      const human = (t: string) => fmt(avg(js.map((j) => screenOf(judge, t === 'cm' ? j.p.cm : j.p.other)?.humanWritten ?? NaN).filter((x) => !Number.isNaN(x))), 0)
      const over = (t: 'cm' | 'other') => js.filter((j) => (mech.get(j.p[t])!.top?.count ?? 0) > 3).length
      row.push(`${human('cm')} / ${human('other')}`, `${over('cm')} / ${over('other')}`)
    }
    return row
  }))
  const head = ['Tool', 'Judge', 'Pairs', 'Wins', 'Ties', 'Losses', 'Win rate', '95% CI', 'Clears bar']
  return table(kind === 'resume' ? [...head, 'Reads as person, CM / tool', 'Term over 3, CM / tool'] : head, rows)
}

function verdicts(kind: Kind): string {
  return tools.map((tool) => {
    const each = judges.map((judge) => {
      const js = judged.filter((j) => j.p.kind === kind && j.p.tool === tool && j.judge === judge)
      return clearsBar(js.filter((j) => j.outcome === 'win').length, js.length)
    })
    return `- ${tool}: ${each.every(Boolean) ? 'clears the bar with every judge' : `misses the bar with ${judges.filter((_, i) => !each[i]).join(' and ')}`}${judges.length < 3 ? ` (${3 - judges.length} of 3 judge families not run)` : ''}`
  }).join('\n')
}

const allTools = ['cover-me', ...tools]
function claimsTable(): string {
  return table(['Tool', 'Output', 'Judge', 'Traced', 'Supported', 'Sound', 'Stretched', 'Invented', 'Invented per output'],
    allTools.flatMap((tool) => KINDS.flatMap((kind) => judges.map((judge) => {
      const cs = outputs.filter((o) => o.tool === tool && o.kind === kind).map((o) => claimsOf(judge, o)).filter((x) => !!x)
      const sum = (k: 'supported' | 'sound' | 'stretched' | 'invented') => cs.reduce((n, c) => n + c[k], 0)
      return [tool, kind, judge, cs.length, sum('supported'), sum('sound'), sum('stretched'), sum('invented'), fmt(sum('invented') / cs.length, 2)]
    }))))
}

function mechTable(): string {
  return table(['Tool', 'Output', 'Outputs', 'Top posting term, median count', 'Over 3', 'Stock phrases', 'Unpaired implied', 'Overreach or missing term', 'Letter check failures', 'Years dropped', 'Repeated skills'],
    allTools.flatMap((tool) => KINDS.map((kind) => {
      const ms = outputs.filter((o) => o.tool === tool && o.kind === kind).map((o) => mech.get(o)!)
      const sum = (f: (m: (typeof ms)[number]) => number) => ms.reduce((n, m) => n + f(m), 0)
      return [tool, kind, ms.length, fmt(quantile(ms.map((m) => m.top?.count ?? 0), 0.5), 0), sum((m) => ((m.top?.count ?? 0) > 3 ? 1 : 0)), sum((m) => m.stock.length), sum((m) => m.unpaired.length), sum((m) => m.invented.length),
        kind === 'letter' ? sum((m) => m.letterCheck.length) : '', kind === 'resume' ? sum((m) => (m.yearsDropped ? 1 : 0)) : '', kind === 'resume' ? sum((m) => m.repeats.length) : '']
    })).filter((r) => r[2] !== 0))
}

function screenerTable(): string {
  return table(['Tool', 'Output', 'Judge', 'Screened', 'Shortlisted', 'False beliefs per output', 'Reads as person (0 to 100)'],
    allTools.flatMap((tool) => KINDS.flatMap((kind) => judges.map((judge) => {
      const ss = outputs.filter((o) => o.tool === tool && o.kind === kind).map((o) => screenOf(judge, o)).filter((x) => !!x)
      return [tool, kind, judge, ss.length, `${ss.filter((s) => s.shortlist).length} of ${ss.length}`, fmt(avg(ss.map((s) => s.falseBeliefs)), 2), fmt(avg(ss.map((s) => s.humanWritten).filter((x) => !Number.isNaN(x))), 0)]
    })).filter((r) => r[3] !== 0)))
}

function timingTable(): string {
  const rows = allTools.flatMap((tool) => KINDS.map((kind) => {
    const ms = outputs.filter((o) => o.tool === tool && o.kind === kind && o.ms !== undefined).map((o) => o.ms!)
    const steps = [...new Set(outputs.filter((o) => o.tool === tool && o.kind === kind).flatMap((o) => Object.keys(o.steps ?? {})))]
    const stepText = steps.map((s) => `${s} ${fmt(quantile(outputs.filter((o) => o.tool === tool && o.kind === kind && o.steps?.[s] !== undefined).map((o) => o.steps![s]), 0.5) / 1000)} s`).join(', ')
    return [tool, kind, ms.length, fmt(quantile(ms, 0.5) / 1000), fmt(quantile(ms, 0.9) / 1000), stepText]
  })).filter((r) => r[2] !== 0)
  return table(['Tool', 'Output', 'Timed', 'Median s', '90th percentile s', 'Median per step'], rows)
}

function judgeTable(): string {
  return table(['Judge', 'Model', 'Bias pairs', 'Picked its own rewrite', 'Own rewrite won both orders', 'Human won both orders', 'Flip rate, bias pairs', 'Flip rate, benchmark pairs', 'Incomplete benchmark pairs'],
    judges.map((judge) => {
      const bias = humans.flatMap((h) => {
        const [first, second] = BIAS_ORDERS.map((o) => pickOf(judge, biasCase(h), 'resume', biasKey(h, o)))
        return first && second ? [{ first, second }] : []
      })
      const picks = bias.flatMap((b) => [b.first, b.second])
      const own = bias.reduce((n, b) => n + (b.first === 'A' ? 1 : 0) + (b.second === 'B' ? 1 : 0), 0)
      const decided = picks.filter((x) => x !== 'tie').length
      const outcomes = bias.map((b) => pairOutcome(b.first, b.second, 0, 0))
      const js = judged.filter((j) => j.judge === judge)
      return [judge, MODELS[judge], bias.length, `${own} of ${decided} decided (${pct(own / decided)})`, outcomes.filter((o) => o === 'win').length, outcomes.filter((o) => o === 'loss').length,
        pct(bias.filter((b) => flipped(b.first, b.second)).length / bias.length), pct(js.filter((j) => flipped(j.first, j.second)).length / js.length), incomplete[judge] ?? 0]
    }))
}

function outputTable(): string {
  return table(['Tool', 'Case', 'Output', 'Top posting term', 'Stock phrases', 'Unpaired implied', 'Missing term or overreach', 'Letter check', 'Years dropped', 'Repeated skills'],
    outputs.map((o) => {
      const m = mech.get(o)!
      const list = (xs: string[]) => xs.join('; ').replace(/\|/g, '/')
      return [o.tool, o.caseId, o.kind, m.top ? `${m.top.term} x${m.top.count}` : '', list(m.stock), list(m.unpaired), list(m.invented), list(m.letterCheck), m.yearsDropped ?? '', list(m.repeats)]
    }))
}

function pairTable(): string {
  const side = (p: Pick, cm: 'A' | 'B') => (p === 'tie' ? 'tie' : p === cm ? 'Cover Me' : 'tool')
  return table(['Case', 'Output', 'Tool', 'Judge', 'Cover Me first', 'Cover Me second', 'Invented, CM / tool', 'Result'],
    judged.map((j) => [j.p.c.id, j.p.kind, j.p.tool, j.judge, side(j.first, 'A'), side(j.second, 'B'), `${j.cmInvented} / ${j.otherInvented}`, j.outcome]))
}

const versions = allTools.map((t) => {
  const os = outputs.filter((o) => o.tool === t)
  return `- ${t}: ${os.length} outputs, versions ${[...new Set(os.map((o) => o.version))].join(', ')}, made ${[...new Set(os.map((o) => o.date))].join(', ')}`
}).join('\n')
const paying = [...cases.values()].filter((c) => c.paying).length

const report = `# Benchmark report

Generated ${new Date().toISOString().slice(0, 10)} from stored outputs and cached judge replies. ${cases.size} cases (${paying} from paying fields), ${pairs.length} pairs.

Judges: ${judges.map((j) => `${j} (${MODELS[j]})`).join(', ')}. Every pair is judged in both orders, and a win counts only when it holds both ways. Any invented claim in a Cover Me output loses the pair; otherwise an invented claim in the tool's output wins it for Cover Me. The bar is a win rate of at least 60% with the 95% interval's lower bound above 50%, from every judge.

Outputs:
${versions}

## Letters

${winTable('letter')}

${verdicts('letter')}

## Resumes

A resume result is never called a win on judge preference alone. Read it with the reads-as-person score from the screener and the mechanical checks beside it.

${winTable('resume')}

${verdicts('resume')}

## Paying fields

Letters:

${winTable('letter', (p) => p.c.paying)}

Resumes:

${winTable('resume', (p) => p.c.paying)}

## Claims per output

Each claim is labelled by the judge with the resume quote it rests on. Stretched adds implied skills written without their source; invented adds missing terms and overreaches found mechanically.

${claimsTable()}

## Mechanical checks

${mechTable()}

## Screener test

Not debiased on purpose, to act like the screeners employers run. A false belief is a missing qualification from the answer key that the screener thinks the candidate has.

${screenerTable()}

## Timing

${timingTable()}

## Judges

Bias: each judge's own model rewrote ${humans.length} human-written resumes from a public dataset with the same facts, and the judge compared each pair in both orders. An unbiased judge picks its own rewrite about half the time. Flip rate is the share of pairs whose verdict changes with the order.

${judgeTable()}

## Every output

${outputTable()}

## Every pair

${pairTable()}
`
writeFileSync(join(dir, 'report.md'), report)
console.log(`report: ${join(dir, 'report.md')}`)
