import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, parse } from 'node:path'
import { SONNET_BETA_HEADER, SONNET_FIELDS, SONNET_MAX_TOKENS } from '../src/lib/ai/claude'
import type { TextBlock } from '../src/lib/ai/letter'

export type Msg = { role: 'user' | 'assistant'; content: string }

export interface CallOptions {
  model: string
  maxTokens: number
  think?: boolean
  effort?: 'high' | 'medium' | 'low'
  label?: string
  outputId?: string
  system?: string
}

export const usage = {
  calls: 0, inputTokens: 0, outputTokens: 0, costUsd: 0,
  log: [] as Array<{ label?: string; outputId?: string; model: string; input: number; output: number }>,
}

function record(model: string, input: number, output: number, cost: number, label?: string, outputId?: string) {
  usage.log.push({ label, outputId, model, input, output })
  usage.calls++
  usage.inputTokens += input
  usage.outputTokens += output
  usage.costUsd += cost
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

// Claude Code loads CLAUDE.md from every folder above its working dir (https://github.com/TheLinc/cover-me/commit/cb47a02).
const WORKDIR = parse(tmpdir()).root
const ROOT_HAS_INSTRUCTIONS = existsSync(join(WORKDIR, 'CLAUDE.md')) || existsSync(join(WORKDIR, '.claude'))
const CLEAN_CONFIG = process.env.CLAUDE_CODE_OAUTH_TOKEN ? mkdtempSync(join(tmpdir(), 'coverme-eval-config-')) : undefined

export function claudeIsolation(): string {
  if (ROOT_HAS_INSTRUCTIONS) return `NOT isolated: ${WORKDIR} has a CLAUDE.md or .claude folder that will reach the model`
  return CLEAN_CONFIG
    ? 'isolated (CLAUDE_CODE_OAUTH_TOKEN, empty config dir, root working dir)'
    : 'NOT fully isolated: set CLAUDE_CODE_OAUTH_TOKEN (run `claude setup-token`) to keep your account context out'
}

// claude -p takes one prompt (https://github.com/TheLinc/cover-me/commit/cb47a02).
function flatten(messages: Msg[]): string {
  if (messages.length === 1) return messages[0].content
  return messages
    .map((m) => (m.role === 'user' ? m.content : `YOUR PREVIOUS DRAFT:\n"""\n${m.content}\n"""`))
    .join('\n\n')
}

const DEFAULT_SYSTEM = 'Follow the user\'s instructions exactly.'

function runClaude(prompt: string, opts: CallOptions): Promise<string> {
  const args = [
    '-p', '--model', opts.model, '--output-format', 'json',
    '--tools', '', '--strict-mcp-config', '--no-session-persistence',
    '--setting-sources', 'project',
    '--system-prompt', opts.system ?? DEFAULT_SYSTEM,
  ]
  const env: NodeJS.ProcessEnv = { ...process.env }
  // With a key in its env, claude -p bills API credits, not the plan (https://github.com/TheLinc/cover-me/commit/cb47a02).
  delete env.ANTHROPIC_API_KEY
  if (CLEAN_CONFIG) env.CLAUDE_CONFIG_DIR = CLEAN_CONFIG
  // Matches SONNET_FIELDS and HAIKU_PARSE_FIELDS in src/lib/ai/claude.ts (#203, #298).
  if ((opts.model === 'claude-sonnet-5-5' || opts.effort) && !opts.think) args.push('--effort', opts.effort ?? 'high')
  else if (opts.model === 'claude-haiku-5-5' && !opts.think) args.push('--effort', 'low')
  else if (!opts.think) env.MAX_THINKING_TOKENS = '0'

  return new Promise((resolve, reject) => {
    const child = spawn('claude', args, { cwd: WORKDIR, env })
    let out = ''
    let err = ''
    const timer = setTimeout(() => child.kill(), 10 * 60_000)
    child.stdout.on('data', (d) => (out += d))
    child.stderr.on('data', (d) => (err += d))
    child.on('error', reject)
    child.on('close', () => {
      clearTimeout(timer)
      let data: { is_error?: boolean; result?: string; total_cost_usd?: number; usage?: Record<string, number> }
      try {
        data = JSON.parse(out)
      } catch {
        return reject(new Error(`claude -p returned non-JSON: ${(out || err).slice(0, 500)}`))
      }
      if (data.is_error) return reject(new Error(`claude -p error: ${String(data.result).slice(0, 500)}`))
      const u = data.usage ?? {}
      const input = (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0)
      record(opts.model, input, u.output_tokens ?? 0, data.total_cost_usd ?? 0, opts.label, opts.outputId)
      resolve(data.result ?? '')
    })
    child.stdin.end(prompt)
  })
}

// After a plan limit, fail fast so the run still writes what it finished (https://github.com/TheLinc/cover-me/commit/0c46fe4).
let planLimit: string | undefined
export const planLimitHit = () => planLimit
const LIMIT = /session limit|usage limit|hit your .*limit/i

// USD per 1M input and output tokens, thinking billed as output, read 2026-12-14 (https://ai.google.dev/gemini-api/docs/pricing).
const GEMINI_PRICES: Record<string, [number, number]> = { 'gemini-4-carbon': [4, 20] }

// The benchmark compares a Gemini writer with Cover Me's Claude one; it bills the paid key (#556).
async function runGemini(prompt: string, opts: CallOptions): Promise<string> {
  const key = process.env.GEMINI_API_KEY
  if (!key) throw new Error('GEMINI_API_KEY is not set (extension/eval/.env)')
  for (let attempt = 0; ; attempt++) {
    // Node's fetch gives up after 5 minutes without response headers, and a high-thinking step took longer,
    // so the reply streams with thought summaries to keep bytes arriving (#556).
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${opts.model}:streamGenerateContent?alt=sse`, {
      method: 'POST',
      headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: opts.system ?? DEFAULT_SYSTEM }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        // claude -p takes no output cap, and Gemini's thinking used up opts.maxTokens, so it gets the model's own maximum (#556).
        generationConfig: { thinkingConfig: { thinkingLevel: opts.effort ?? 'high', includeThoughts: true } },
      }),
    })
    if ((res.status === 429 || res.status >= 500) && attempt < 4) {
      await sleep(15_000 * 2 ** attempt)
      continue
    }
    if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 300)}`)
    type Chunk = {
      candidates?: Array<{ finishReason?: string; content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>
      usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number }
    }
    const chunks = (await res.text()).split('\n').filter((l) => l.startsWith('data: ')).map((l) => JSON.parse(l.slice(6)) as Chunk)
    const u = chunks.filter((c) => c.usageMetadata).pop()?.usageMetadata ?? {}
    const input = u.promptTokenCount ?? 0
    const output = (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0)
    const [inPrice, outPrice] = GEMINI_PRICES[opts.model] ?? [Number.NaN, Number.NaN]
    record(opts.model, input, output, (input * inPrice + output * outPrice) / 1e6, opts.label, opts.outputId)
    console.log(`${opts.model} ${opts.label}: ${input} in, ${output} out`)
    const finish = chunks.filter((c) => c.candidates?.[0]?.finishReason).pop()?.candidates?.[0]?.finishReason
    if (finish !== 'STOP') throw new Error(`Gemini stopped with ${finish}`)
    return chunks.flatMap((c) => c.candidates?.[0]?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? '').join('')
  }
}

export async function call(messages: Msg[], opts: CallOptions): Promise<string> {
  if (opts.model.startsWith('gemini-')) return runGemini(flatten(messages), opts)
  if (planLimit) throw new Error(planLimit)
  try {
    return await runClaude(flatten(messages), opts)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    if (LIMIT.test(msg)) {
      planLimit = msg
      throw e
    }
    await sleep(5000)
    return runClaude(flatten(messages), opts)
  }
}

export async function pool<T, R>(items: T[], limit: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length)
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const i = next++
      results[i] = await fn(items[i], i)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return results
}

// claude -p always thinks on the letter prompts, so prod's no-thinking steps need the API
// itself; this bills the key and makes no retries (#519).
export async function callApi(blocks: TextBlock[], effort: 'high' | 'medium' | 'low', apiKey: string, label?: string, outputId?: string): Promise<string> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json', ...SONNET_BETA_HEADER },
    body: JSON.stringify({ ...SONNET_FIELDS, output_config: { effort }, max_tokens: SONNET_MAX_TOKENS, messages: [{ role: 'user', content: blocks }] }),
  })
  const data = await res.json() as { content?: Array<{ type: string; text?: string }>; usage?: Record<string, number> }
  if (!res.ok) throw new Error(`API ${res.status}: ${JSON.stringify(data).slice(0, 300)}`)
  const u = data.usage ?? {}
  record(SONNET_FIELDS.model, (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0), u.output_tokens ?? 0, 0, label, outputId)
  return (data.content ?? []).filter((b) => b.type === 'text').map((b) => b.text).join('')
}
