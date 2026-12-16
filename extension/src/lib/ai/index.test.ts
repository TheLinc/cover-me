import { beforeEach, expect, test, vi } from 'vitest'
import { callClaude } from './claude'
import { callOpenAI } from './openai'
import { generateCoverLetter, reviseCoverLetter } from './index'

vi.mock('./claude', () => ({ callClaude: vi.fn() }))
vi.mock('./openai', () => ({ callOpenAI: vi.fn() }))
const claude = vi.mocked(callClaude)
const openai = vi.mocked(callOpenAI)

const JOB = { title: 'Backend Engineer', company: 'Acme', description: 'Build event pipelines in Go.', url: 'https://example.com/job' }
const RESUME = 'Sam Lee\nEngineer at Initech. Rebuilt the billing export in TypeScript.'
const DRAFT = 'Dear Hiring Manager,\n\nI delve into billing exports at Initech.\n\nKind regards,\nSam Lee'
const FIXED = 'Dear Hiring Manager,\n\nI rebuilt the billing export at Initech.\n\nKind regards,\nSam Lee'
const CHECK = '{"unsupported": [], "missing": []}'
const DETAIL = '{"question": "What came of the billing export?", "role": "Engineer, Initech"}'

const text = (prompt: unknown) => typeof prompt === 'string' ? prompt : (prompt as Array<{ content: Array<{ text: string }> }>)[0].content.map((b) => b.text).join('\n')
const reply = (prompt: unknown) => {
  const t = text(prompt)
  if (t.includes("Find the posting's main requirement")) return DETAIL
  if (t.includes('Check the cover letter below')) return CHECK
  if (t.includes('what a check of it found')) return FIXED
  if (t.includes('The applicant has just answered questions')) return `${FIXED}\n\nI'm completing ACLS.`
  return DRAFT
}

beforeEach(() => {
  claude.mockReset().mockImplementation(async (messages) => reply(messages))
  openai.mockReset().mockImplementation(async (prompt) => reply(prompt))
})

test('Claude gets the resume and posting on every step, cached for the steps on the same model (#558)', async () => {
  await expect(generateCoverLetter(JOB, RESUME, 'claude', 'sk-test')).resolves.toEqual({ letter: FIXED, detail: { question: 'What came of the billing export?', role: 'Engineer, Initech' } })
  expect(claude).toHaveBeenCalledTimes(4)
  for (const [messages, key] of claude.mock.calls) {
    expect(key).toBe('sk-test')
    const content = (messages as Array<{ content: Array<{ text: string; cache_control?: unknown }> }>)[0].content
    const check = content.some((b) => b.text.includes('Check the cover letter below'))
    expect(content.map((b) => b.cache_control)).toEqual(check ? [undefined, undefined, undefined] : [{ type: 'ephemeral' }, { type: 'ephemeral' }, undefined])
    expect(content[0].text).toContain('Rebuilt the billing export')
  }
  expect(claude.mock.calls.map((c) => c[3])).toEqual(['medium', 'low', 'medium', 'medium'])
  expect(claude.mock.calls.map((c) => c[5])).toEqual(['claude-opus-5-5', 'claude-opus-5-5', 'claude-sonnet-5-5', 'claude-opus-5-5'])
})

test('the own-key letter reports each step, and thinking lines only from the write step (#519)', async () => {
  claude.mockImplementation(async (messages, _key, _signal, _effort, onThinking) => {
    onThinking?.('Matching the posting. The resume ')
    onThinking?.('shows billing work. ')
    return reply(messages)
  })
  const progress: string[] = []
  await expect(generateCoverLetter(JOB, RESUME, 'claude', 'sk-test', undefined, undefined, undefined, (p) => progress.push(p))).resolves.toMatchObject({ letter: FIXED })
  expect(progress).toEqual(['', 'Planning: Matching the posting.', 'Planning: The resume shows billing work.', 'Checking', 'Fixing'])
  expect(claude.mock.calls.map((c) => typeof c[4])).toEqual(['function', 'undefined', 'undefined', 'undefined'])
})

test('OpenAI gets each step as one plain-text prompt', async () => {
  await expect(generateCoverLetter(JOB, RESUME, 'openai', 'sk-test')).resolves.toMatchObject({ letter: FIXED })
  const prompt = openai.mock.calls[0][0] as string
  expect(prompt).toContain('Rebuilt the billing export')
  expect(prompt).toContain('Build event pipelines in Go.')
  expect(claude).not.toHaveBeenCalled()
})

test('an update is one call with the letter and the answers (#454)', async () => {
  const letter = await reviseCoverLetter(JOB, RESUME, 'claude', 'sk-test', 'Getting (not held yet): ACLS', FIXED, ['Getting (not held yet): ACLS'])
  expect(letter).toBe(`${FIXED}\n\nI'm completing ACLS.`)
  expect(claude).toHaveBeenCalledTimes(1)
  expect(text(claude.mock.calls[0][0])).toContain(FIXED)
})

test('an empty or broken update is an error, not a blank letter (#454)', async () => {
  claude.mockResolvedValue('')
  await expect(reviseCoverLetter(JOB, RESUME, 'claude', 'sk-test', undefined, FIXED, ['Has: PMP'])).rejects.toThrow("didn't come out right")
})
