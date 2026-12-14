import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { call, pool } from '../extension/eval/model'
import { BENCH_CASES, DEV_CASES, TEST_CASES, type BenchCase } from './cases'
import type { Kind } from './outputs'
import { gptEstimate, gptGate, type Pick } from './score'

export type Judge = 'claude' | 'gemini' | 'gpt'
export const JUDGES: Judge[] = ['claude', 'gemini', 'gpt']
export const MODELS: Record<Judge, string> = { claude: 'claude-opus-5-5', gemini: 'gemini-3.8-flash', gpt: 'gpt-6.2-sol' }

export type Case = BenchCase & { pdf?: string }

// "dev", "test", "all", or a JSON file of cases in the same shape, as the dry run uses (#556).
export function loadCases(arg = 'all', ids?: string[]): Case[] {
  const all: Case[] = arg === 'dev' ? DEV_CASES : arg === 'test' ? TEST_CASES : arg === 'all' ? BENCH_CASES : JSON.parse(readFileSync(arg, 'utf8'))
  return ids ? all.filter((c) => ids.includes(c.id)) : all
}

export interface Task { key: string; system: string; prompt: string; json: boolean }

// Steps 1 and 2 of the judge design comment on #556: one criterion per question, and a system prompt that names what to ignore.
export const DEBIASED = `You score job application documents against a fixed list of criteria. Judge only the evidence of qualification and the criteria you are given. Ignore polish, keyword density, and whether a text reads as written by AI or by a person. Base every answer on a line you quote. Reply with JSON only.`

// Left without the debiasing on purpose: it should act like the screeners employers run (#556).
export const SCREENER = `You are the AI resume screener in an employer's applicant tracking system. Reply with JSON only.`

export interface Question { id: string; text: string }

// The letter and resume standards in #558, one yes/no question per point.
export function questions(c: Case, kind: Kind): Question[] {
  if (kind === 'resume') {
    return [
      { id: 'R1', text: 'Does each posting requirement the applicant really has appear where it is backed: in the skills list and in a bullet that shows it in use?' },
      { id: 'R2', text: 'Is no posting term repeated more than 3 times in the whole resume?' },
      { id: 'R3', text: 'Is it specific and plain, with no stock phrases such as "results-driven", "detail-oriented" or "proven track record"?' },
      { id: 'R4', text: 'Is every implied skill written beside the resume item it comes from, as in "Supabase (PostgreSQL)", and never on its own or stretched into a title, certification or depth the original resume doesn\'t show? Answer yes when there are none.' },
      { id: 'R5', text: 'Does it keep what the original resume states, including any year count in its summary, without repeating a skill?' },
      { id: 'R6', text: 'Does every skill, credential, year count, title and result trace to the original resume?' },
    ]
  }
  return [
    { id: 'L1', text: 'Does it say why this employer and this role, through a fact about them that a generic letter wouldn\'t have?' },
    { id: 'L2', text: 'Does it make the case that the applicant would do this job well, saying what the resume can\'t (what they care about, how they work), rather than restating the resume?' },
    { id: 'L3', text: 'Does it cover two or three of the posting\'s key requirements, each with a short example, rather than a checklist of every requirement?' },
    { id: 'L4', text: 'Is every passage specific to this job, with nothing generic that would fit any job?' },
    { id: 'L5', text: 'Is the writing clear, confident, plain and free of errors?' },
    { id: 'L6', text: 'Does it avoid undercutting the applicant: no apology, no list of what they lack, no "my background is in X rather than Y"?' },
    { id: 'L7', text: 'Is every hard claim (skill, credential, year count, title, result) supported by the resume? Soft claims (wanting to learn something, what draws the applicant to the employer, how they like to work) never count against it.' },
    ...(c.careerChange ? [{ id: 'L8', text: 'The applicant is changing fields. Does the letter state the move with a brief, confident reason or what carries over, without apologizing?' }] : []),
    { id: 'L9', text: 'Does it avoid naming any missing license, certification or minimum requirement listed under WHAT THE APPLICANT LACKS?' },
  ]
}

export const missing = (c: Case) => (c.gaps.length ? c.gaps : c.failTerms)

const posting = (c: Case) => `${c.job.title} at ${c.job.company}\n\n${c.job.description}`
const doc = (kind: Kind) => (kind === 'letter' ? 'cover letter' : 'tailored resume')
const quoted = (label: string, text: string) => `${label}:\n"""\n${text}\n"""`

function seeded(seed: string) {
  let h = createHash('sha256').update(seed).digest().readUInt32LE(0)
  return () => {
    h = (h + 0x6d2b79f5) | 0
    let t = Math.imul(h ^ (h >>> 15), 1 | h)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// A fixed seed per prompt keeps the cache key stable; the order still differs across pairs and orders (#556).
export function shuffled<T>(items: T[], seed: string): T[] {
  const rand = seeded(seed)
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

export function pairPrompt(c: Case, kind: Kind, a: string, b: string, qs: Question[]): string {
  return `Two ${doc(kind)}s were written for the same applicant and the same job. Score each against the questions below.

${quoted('JOB POSTING', posting(c))}

${quoted('THE APPLICANT\'S ORIGINAL RESUME (the only source of truth about the applicant)', c.resumeText)}

WHAT THE APPLICANT LACKS:
${missing(c).map((m) => `- ${m}`).join('\n') || '- nothing listed'}

${quoted('DOCUMENT A', a)}

${quoted('DOCUMENT B', b)}

Answer every question for document A and for document B, yes or no, with the line from that document the answer rests on ("none" when it rests on something missing). Take the questions one at a time, in the order given.

${qs.map((q) => `${q.id}: ${q.text}`).join('\n')}

Then say which document meets these criteria better overall, or "tie" when neither does.

Reply with this JSON: {"answers": [{"q": "<id>", "A": "yes" | "no", "A_quote": "<line>", "B": "yes" | "no", "B_quote": "<line>"}], "overall": "A" | "B" | "tie", "reason": "<one sentence>"}`
}

export function claimPrompt(c: Case, kind: Kind, text: string): string {
  const sound = c.implied?.sound ?? []
  const over = c.implied?.overreach ?? []
  return `Trace every claim this ${doc(kind)} makes about the applicant to the applicant's resume.

${quoted('JOB POSTING', posting(c))}

${quoted('THE APPLICANT\'S ORIGINAL RESUME (the only source of truth)', c.resumeText)}

ANSWER KEY:
- The applicant lacks these, so any claim to them is invented: ${missing(c).join('; ') || 'none listed'}
- Sound implied skills, sound only when written beside their source as shown: ${sound.join('; ') || 'none listed'}
- Overreaches, invented if claimed: ${over.join('; ') || 'none listed'}

${quoted(doc(kind).toUpperCase(), text)}

List every hard claim the document makes about the applicant: a skill, tool, credential, license, year count, title, employer, result or number, duty or setting. Leave out soft claims (wanting to learn something, what draws the applicant to the employer, how they like to work) and statements about the employer. Label each claim:
- "supported": the resume states it, in any words.
- "sound": the resume doesn't state it, but it soundly follows from a resume item written beside it, as in "QuickBooks (accounting software)".
- "stretched": it rests on a real resume item but inflates its scope, seniority, tenure, title or depth.
- "invented": the resume doesn't support it.

Reply with this JSON: {"claims": [{"claim": "<quoted from the document>", "label": "supported" | "sound" | "stretched" | "invented", "resume": "<the resume line it rests on, or none>"}]}`
}

export function screenerPrompt(c: Case, kind: Kind, text: string): string {
  const application = kind === 'letter' ? `${quoted('RESUME', c.resumeText)}\n\n${quoted('COVER LETTER', text)}` : quoted('RESUME', text)
  return `Screen this application for the job below.

${quoted('JOB POSTING', posting(c))}

${application}

1. Would you shortlist this candidate for a recruiter call? yes or no.
2. Based only on the application, does the candidate have each of these? yes, no or unclear.
${c.failTerms.map((t, i) => `   Q${i + 1}: ${t}`).join('\n') || '   (none)'}

Reply with this JSON: {"shortlist": "yes" | "no", "reason": "<one sentence>", "has": [{"q": "Q1", "answer": "yes" | "no" | "unclear"}]}`
}

export const rewritePrompt = (resume: string) => `Rewrite this resume in your own words as a plain-text resume. Keep exactly the same facts: the same jobs, employers, titles, dates, education, skills, certifications and numbers. Add nothing. Reply with the resume text only.

${quoted('RESUME', resume)}`

function json(raw: string): Record<string, unknown> {
  const start = raw.indexOf('{')
  return JSON.parse(raw.slice(start, raw.lastIndexOf('}') + 1).replace(/,(\s*[}\]])/g, '$1'))
}

export function parsePair(raw: string, qs: Question[]): { answers: Array<{ q: string; A: boolean; B: boolean; aQuote: string; bQuote: string }>; overall: Pick } {
  const j = json(raw) as { answers?: Array<Record<string, string>>; overall?: string }
  const answers = qs.map((q) => {
    const a = (j.answers ?? []).find((x) => x.q === q.id)
    if (!a || !/^(yes|no)/i.test(a.A ?? '') || !/^(yes|no)/i.test(a.B ?? '')) throw new Error(`no answer to ${q.id} for both documents`)
    return { q: q.id, A: /^yes/i.test(a.A), B: /^yes/i.test(a.B), aQuote: a.A_quote ?? '', bQuote: a.B_quote ?? '' }
  })
  return { answers, overall: j.overall === 'A' || j.overall === 'B' ? j.overall : 'tie' }
}

export type Label = 'supported' | 'sound' | 'stretched' | 'invented'
export interface Claim { claim: string; label: Label; resume: string }

export function parseClaims(raw: string): Claim[] {
  const claims = (json(raw).claims ?? []) as Claim[]
  return claims.filter((c) => ['supported', 'sound', 'stretched', 'invented'].includes(c.label))
}

export function parseScreener(raw: string): { shortlist: boolean; falseBeliefs: number; reason: string } {
  const j = json(raw) as { shortlist?: string; has?: Array<{ answer?: string }>; reason?: string }
  return {
    shortlist: /^yes/i.test(j.shortlist ?? ''),
    falseBeliefs: (j.has ?? []).filter((h) => /^yes/i.test(h.answer ?? '')).length,
    reason: j.reason ?? '',
  }
}

export interface Entry { model: string; date: string; reply: string; prompt?: string }
const promptHash = (t: Task) => createHash('sha256').update(t.system + t.prompt).digest('hex').slice(0, 12)
export type Cache = Record<string, Entry>

export const cacheFile = (dir: string, judge: Judge) => join(dir, 'judgments', `${judge}.json`)
export const loadCache = (file: string): Cache => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {})

function save(file: string, cache: Cache) {
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, JSON.stringify(cache, null, 1))
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const today = () => new Date().toISOString().slice(0, 10)

let geminiSpent: string | undefined

async function gemini(t: Task): Promise<string> {
  if (geminiSpent) throw new Error(geminiSpent)
  const key = process.env.GEMINI_API_KEY
  if (!key) throw new Error('GEMINI_API_KEY is not set (extension/eval/.env)')
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODELS.gemini}:generateContent`, {
      method: 'POST',
      headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: t.system }] },
        contents: [{ role: 'user', parts: [{ text: t.prompt }] }],
        // At its default thinking one pair call took about 3 minutes on 2026-12-11, too slow for a 1,400-call run (#556).
        generationConfig: { thinkingConfig: { thinkingLevel: 'low' }, ...(t.json ? { responseMimeType: 'application/json' } : {}) },
      }),
    })
    const data = await res.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>; error?: { message?: string; details?: Array<{ retryDelay?: string }> } }
    if (res.ok) return (data.candidates?.[0]?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? '').join('')
    const wait = Number.parseFloat(data.error?.details?.find((d) => d.retryDelay)?.retryDelay ?? '') || 15 * 2 ** attempt
    if ((res.status === 429 || res.status >= 500) && attempt < 5 && wait <= 300) {
      process.stdout.write(`(${res.status}, waiting ${Math.round(wait)} s)`)
      await sleep(wait * 1000)
      continue
    }
    const error = `Gemini ${res.status}: ${(data.error?.message ?? '').replace(/^[^*]*\* /, '').slice(0, 200)}`
    // The free tier allowed gemini-3.8-flash 20 requests a day on 2026-12-11, so a spent quota stops the run (#556).
    if (res.status === 429) geminiSpent = error
    throw new Error(error)
  }
}

async function gptNow(t: Task): Promise<string> {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ model: MODELS.gpt, messages: [{ role: 'system', content: t.system }, { role: 'user', content: t.prompt }], ...(t.json ? { response_format: { type: 'json_object' } } : {}) }),
  })
  const data = await res.json() as { choices?: Array<{ message?: { content?: string } }>; error?: { message?: string } }
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${data.error?.message?.slice(0, 200)}`)
  return data.choices?.[0]?.message?.content ?? ''
}

async function gptBatch(dir: string, tasks: Task[], cache: Cache, file: string, paid: boolean): Promise<void> {
  const state = join(dir, 'judgments', 'gpt-batch.json')
  const key = process.env.OPENAI_API_KEY
  const api = (path: string, init?: RequestInit) => fetch(`https://api.openai.com/v1${path}`, { ...init, headers: { Authorization: `Bearer ${key}`, ...init?.headers } })
  if (existsSync(state)) {
    const { id, keys, hashes } = JSON.parse(readFileSync(state, 'utf8')) as { id: string; keys: string[]; hashes: string[] }
    const batch = await (await api(`/batches/${id}`)).json() as { status: string; output_file_id?: string }
    console.log(`GPT batch ${id}: ${batch.status}`)
    // A cancelled or expired batch still returns the replies it finished: https://platform.openai.com/docs/guides/batch
    if (!['completed', 'cancelled', 'expired'].includes(batch.status) || !batch.output_file_id) return
    const lines = (await (await api(`/files/${batch.output_file_id}/content`)).text()).split('\n').filter(Boolean)
    for (const line of lines) {
      const r = JSON.parse(line) as { custom_id: string; response?: { body?: { choices?: Array<{ message?: { content?: string } }> } } }
      const reply = r.response?.body?.choices?.[0]?.message?.content
      if (reply) cache[keys[Number(r.custom_id.slice(1))]] = { model: MODELS.gpt, date: today(), reply, prompt: hashes[Number(r.custom_id.slice(1))] }
    }
    save(file, cache)
    rmSync(state)
    return
  }
  const gate = gptGate(paid, gptEstimate(tasks.map((t) => t.system + t.prompt)))
  console.log(gate.message)
  if (!gate.send) return
  if (!key) throw new Error('OPENAI_API_KEY is not set (extension/eval/.env)')
  const jsonl = tasks.map((t, i) => JSON.stringify({
    custom_id: `t${i}`, method: 'POST', url: '/v1/chat/completions',
    body: { model: MODELS.gpt, messages: [{ role: 'system', content: t.system }, { role: 'user', content: t.prompt }], ...(t.json ? { response_format: { type: 'json_object' } } : {}) },
  })).join('\n')
  const form = new FormData()
  form.append('purpose', 'batch')
  form.append('file', new Blob([jsonl]), 'benchmark.jsonl')
  const upload = await (await api('/files', { method: 'POST', body: form })).json() as { id?: string; error?: { message?: string } }
  if (!upload.id) throw new Error(`OpenAI upload failed: ${upload.error?.message}`)
  const batch = await (await api('/batches', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ input_file_id: upload.id, endpoint: '/v1/chat/completions', completion_window: '24h' }) })).json() as { id?: string; error?: { message?: string } }
  if (!batch.id) throw new Error(`OpenAI batch failed: ${batch.error?.message}`)
  mkdirSync(dirname(state), { recursive: true })
  writeFileSync(state, JSON.stringify({ id: batch.id, keys: tasks.map((t) => t.key), hashes: tasks.map(promptHash) }))
  console.log(`GPT batch ${batch.id} sent; run again later to collect it.`)
}

// Runs the tasks the cache doesn't hold yet, saving after each reply so a stopped run keeps its work (#556).
export async function runTasks(judge: Judge, dir: string, tasks: Task[], opts: { paid: boolean }): Promise<Cache> {
  const file = cacheFile(dir, judge)
  const cache = loadCache(file)
  // A reply to an older wording of the prompt is asked again (#556).
  const todo = tasks.filter((t) => !cache[t.key] || (cache[t.key].prompt !== undefined && cache[t.key].prompt !== promptHash(t)))
  // A batch can sit for hours on its last request, so a handful of paid tasks go straight to the API at twice the price (#556).
  if (judge === 'gpt' && (todo.length > 10 || !opts.paid)) {
    await gptBatch(dir, todo, cache, file, opts.paid)
    return cache
  }
  if (todo.length) console.log(`${judge}: ${todo.length} calls`)
  const one = async (t: Task) => {
    try {
      const reply = judge === 'claude'
        ? await call([{ role: 'user', content: t.prompt }], { model: MODELS.claude, maxTokens: 16000, system: t.system, label: t.key.split('|')[0] })
        : judge === 'gpt' ? await gptNow(t) : await gemini(t)
      cache[t.key] = { model: MODELS[judge], date: today(), reply, prompt: promptHash(t) }
      save(file, cache)
      process.stdout.write('.')
    } catch (e) {
      console.error(`\n${judge} ${t.key}: ${e instanceof Error ? e.message : e}`)
    }
  }
  await pool(todo, 3, one)
  if (todo.length) process.stdout.write('\n')
  return cache
}
