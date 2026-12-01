import type { AIProvider, JobData } from '../../types'
import { debugGroup } from '../debug'
import { callClaude } from './claude'
import { pickSignOff, writeLetter, type LetterStep, type TextBlock } from './letter'
import { callOpenAI } from './openai'

export async function generateCoverLetter(
  job: JobData,
  resumeText: string,
  provider: AIProvider,
  apiKey: string,
  supplemental?: string,
  recent?: string[],
): Promise<string> {
  const send = async (blocks: TextBlock[], step: LetterStep) => {
    await debugGroup(`Cover letter — ${step} step (BYOK)`, { provider, prompt: blocks.map((b) => b.text).join('\n\n') })
    return provider === 'claude'
      ? callClaude([{ role: 'user', content: blocks }], apiKey)
      : callOpenAI(blocks.map((b) => b.text).join('\n\n'), apiKey)
  }
  const letter = await writeLetter({ job, resumeText, supplemental, recent, signOff: pickSignOff() }, send)
  if (!letter) throw new Error('Empty response from AI. Please try again.')
  return letter
}
