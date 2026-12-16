import type { AIProvider, JobData } from '../../types'
import { debugGroup } from '../debug'
import { LETTER_PROGRESS } from '../progress-steps'
import { callClaude } from './claude'
import { reviseLetter, STEP_EFFORT, STEP_MODEL, writeLetterWithDetail, type Detail, type LetterStep, type TextBlock } from './letter'
import { callOpenAI } from './openai'
import { derivePlanningProgress } from './tailor-progress'

function sender(provider: AIProvider, apiKey: string, signal?: AbortSignal, onProgress?: (progress: string) => void) {
  return async (blocks: TextBlock[], step: LetterStep) => {
    const prompt = blocks.map((b) => b.text).join('\n\n')
    await debugGroup(`Cover letter — ${step} step (BYOK)`, { provider, prompt })
    if (step === 'write' || step === 'check' || step === 'fix') onProgress?.(LETTER_PROGRESS[step])
    let thought = ''
    const onThinking = step === 'write' && onProgress
      ? (text: string) => {
          thought += text
          const line = derivePlanningProgress(thought)
          if (line) onProgress(line)
        }
      : undefined
    return provider === 'claude' ? callClaude([{ role: 'user', content: blocks }], apiKey, signal, STEP_EFFORT[step], onThinking, STEP_MODEL[step]) : callOpenAI(prompt, apiKey, undefined, signal)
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
  onProgress?: (progress: string) => void,
): Promise<{ letter: string; detail?: Detail }> {
  const result = await writeLetterWithDetail({ job, resumeText, supplemental, recent }, sender(provider, apiKey, signal, onProgress))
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
