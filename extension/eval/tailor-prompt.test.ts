import { expect, test } from 'vitest'
import { CASES } from './fixtures'
import { buildPrompt } from '../src/lib/ai/resume-tailor'

const words = (s: string) => s.split(/\s+/).filter(Boolean).length

// Holds the prompt at today's size: rules added to the letter prompt added thinking and wait (#557, docs/quality/log.md 2026-12-14 and 2026-12-21).
test.each(CASES.map((c) => [c.id, c] as const))('the tailor prompt keeps its rules under 5,100 words: %s', (_, c) => {
  const prompt = buildPrompt(c.job, c.parsed, c.mode === 'compact', undefined, c.mode === 'trim')
  const rules = words(prompt) - words(JSON.stringify(c.parsed, null, 2)) - words(c.job.description.slice(0, 15000))
  expect(rules).toBeLessThan(5100)
})
