import type { AIProvider, JobData } from '../../types'
import { debugGroup } from '../debug'
import { callClaude } from './claude'
import { STEP_EFFORT, writeLetter, type LetterStep, type TextBlock } from './letter'
import { callOpenAI } from './openai'

export async function generateCoverLetter(
  job: JobData,
  resumeText: string,
  provider: AIProvider,
  apiKey: string,
  supplemental?: string,
  recent?: string[],
  signal?: AbortSignal,
): Promise<string> {
  const send = async (blocks: TextBlock[], step: LetterStep) => {
    const prompt = blocks.map((b) => b.text).join('\n\n')
    await debugGroup(`Cover letter — ${step} step (BYOK)`, { provider, prompt })
    return provider === 'claude' ? callClaude([{ role: 'user', content: blocks }], apiKey, signal, STEP_EFFORT[step]) : callOpenAI(prompt, apiKey, undefined, signal)
  }
  const letter = await writeLetter({ job, resumeText, supplemental, recent }, send)
  if (!letter) throw new Error('Empty response from AI. Please try again.')
  return letter
}
