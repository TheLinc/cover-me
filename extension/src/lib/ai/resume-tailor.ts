import type { AIProvider, JobData, ParsedResume, TailoredResume } from '../../types'
import { debugGroup, debugLog } from '../debug'
import { streamSonnet } from './claude'
import { callOpenAI, OPENAI_MODEL } from './openai'
import { pageCounter } from '../pdf/layout'
import type { AskModel } from './resume-grounding'
import { buildPrompt, CHECK_EFFORT, finishTailored, MATCH_EFFORT, matchKeywords, TAILOR_EFFORT, TAILOR_MODEL, tiesFor, type TailorInput } from './resume-writer'
import { derivePlanningProgress, deriveTailorProgress } from './tailor-progress'

export function isValidResume(r: unknown): r is TailoredResume {
  if (!r || typeof r !== 'object') return false
  const resume = r as Record<string, unknown>
  return typeof resume.name === 'string' &&
    typeof resume.email === 'string' &&
    Array.isArray(resume.experience)
}

export interface TailorOptions {
  job: JobData
  resumeText: string
  parsed: ParsedResume
  supplemental?: string
  previous?: TailoredResume
  compact?: boolean
  includeSummary?: boolean
  ownDesign?: boolean
  keepHeadline?: boolean
  template?: string
}

export async function tailorResume(options: TailorOptions, provider: AIProvider, apiKey: string, onProgress?: (label: string) => void, signal?: AbortSignal): Promise<TailoredResume> {
  const { parsed: stored, ...rest } = options
  // linksKept and parseVersion only mark the stored parse as current (#238, #401).
  const { linksKept: _k, parseVersion: _v, ...parsed } = stored
  const input: TailorInput<ParsedResume> = { ...rest, upload: parsed }
  const prompt = buildPrompt(input, provider === 'claude')

  await debugGroup('Tailor — full prompt sent to model (BYOK)', {
    provider,
    model: provider === 'claude' ? TAILOR_MODEL : OPENAI_MODEL,
    promptLength: prompt.length,
    prompt,
  })

  const roleCount = parsed.experience.length
  let acc = ''
  const onText = (text: string): void => {
    acc += text
    onProgress?.(deriveTailorProgress(acc, roleCount))
  }
  let thought = ''
  const onThinking = (text: string): void => {
    thought += text
    const planning = derivePlanningProgress(thought)
    if (planning) onProgress?.(planning)
  }

  const ask = (effort: 'low' | 'medium' | 'high', model?: string): AskModel => async (p) => (provider === 'claude'
    ? streamSonnet([{ role: 'user', content: p }], apiKey, undefined, undefined, signal, effort, model)
    : callOpenAI(p, apiKey, undefined, signal))
  const match = matchKeywords(input, ask(MATCH_EFFORT, TAILOR_MODEL))
  // Tool ties were tuned on this effort and the default model (#455).
  const ties = tiesFor(input, match, ask('high'))
  const raw = provider === 'claude'
    ? await streamSonnet([{ role: 'user', content: prompt }], apiKey, onText, onProgress && onThinking, signal, TAILOR_EFFORT, TAILOR_MODEL)
    : await callOpenAI([{ role: 'user', content: prompt }], apiKey, onText, signal)

  await debugLog('Tailor — raw model response', raw)
  onProgress?.(deriveTailorProgress('"keywordMatch"', roleCount))
  const { resume, report } = await finishTailored(input, raw, { ask: ask(CHECK_EFFORT, TAILOR_MODEL), pages: pageCounter(), match, ties })
  signal?.throwIfAborted()
  await debugLog('Tailor — resume check', report)
  return resume as unknown as TailoredResume
}
