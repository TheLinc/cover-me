import type { AIProvider, JobData } from '../../types'
import { debugGroup } from '../debug'
import { callClaude } from './claude'
import { reviseLetter, writeLetterWithDetail, type Detail, type LetterStep, type TextBlock } from './letter'
import { callOpenAI } from './openai'

function sender(provider: AIProvider, apiKey: string, signal?: AbortSignal) {
  return async (blocks: TextBlock[], step: LetterStep) => {
    const prompt = blocks.map((b) => b.text).join('\n\n')
    await debugGroup(`Cover letter — ${step} step (BYOK)`, { provider, prompt })
    return provider === 'claude' ? callClaude([{ role: 'user', content: blocks }], apiKey, signal) : callOpenAI(prompt, apiKey, undefined, signal)
  }
}

export async function generateCoverLetter(
  job: JobData,
  resumeText: string,
  provider: AIProvider,
  apiKey: string,
  supplemental?: string,
  recent?: string[],
  signal?: AbortSignal,
): Promise<{ letter: string; detail?: Detail }> {
  const result = await writeLetterWithDetail({ job, resumeText, supplemental, recent }, sender(provider, apiKey, signal))
  if (!result.letter) throw new Error('Empty response from AI. Please try again.')
  return result
}

export async function reviseCoverLetter(
  job: JobData,
  resumeText: string,
  provider: AIProvider,
  apiKey: string,
  supplemental: string | undefined,
  letter: string,
  answers: string[],
  signal?: AbortSignal,
): Promise<string> {
  const revised = await reviseLetter({ job, resumeText, supplemental }, letter, answers, sender(provider, apiKey, signal))
  if (!revised) throw new Error("The update didn't come out right, so your letter is unchanged. Please try again.")
  return revised
}
