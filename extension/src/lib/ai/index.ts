import type { AIProvider, JobData } from '../../types'
import { debugGroup } from '../debug'
import { LETTER_PROGRESS } from '../progress-steps'
import { callClaude } from './claude'
import { STEP_EFFORT, STEP_MODEL, writeLetter, type LetterStep, type TextBlock } from './letter'
import { callOpenAI } from './openai'
import { derivePlanningProgress } from './tailor-progress'

export async function generateCoverLetter(
  job: JobData,
  resumeText: string,
  provider: AIProvider,
  apiKey: string,
  supplemental?: string,
  recent?: string[],
  signal?: AbortSignal,
  onProgress?: (progress: string) => void,
): Promise<string> {
  const send = async (blocks: TextBlock[], step: LetterStep) => {
    const prompt = blocks.map((b) => b.text).join('\n\n')
    await debugGroup(`Cover letter — ${step} step (BYOK)`, { provider, prompt })
    onProgress?.(LETTER_PROGRESS[step])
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
  const letter = await writeLetter({ job, resumeText, supplemental, recent }, send)
  if (!letter) throw new Error('Empty response from AI. Please try again.')
  return letter
}
