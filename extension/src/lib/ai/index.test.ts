import { beforeEach, expect, test, vi } from 'vitest'
import { callClaude } from './claude'
import { callOpenAI } from './openai'
import { generateCoverLetter } from './index'

vi.mock('./claude', () => ({ callClaude: vi.fn() }))
vi.mock('./openai', () => ({ callOpenAI: vi.fn() }))
const claude = vi.mocked(callClaude)
const openai = vi.mocked(callOpenAI)

const JOB = { title: 'Backend Engineer', company: 'Acme', description: 'Build event pipelines in Go.', url: 'https://example.com/job' }
const RESUME = 'Sam Lee\nEngineer at Initech. Rebuilt the billing export in TypeScript.'
const DRAFT = 'Dear Hiring Manager,\n\nI delve into billing exports at Initech.\n\nKind regards,\nSam Lee'
const FIXED = 'Dear Hiring Manager,\n\nI rebuilt the billing export at Initech.\n\nKind regards,\nSam Lee'
const CHECK = '{"unsupported": [], "missing": []}'

beforeEach(() => {
  claude.mockReset()
  openai.mockReset()
})

test('Claude gets the resume and posting on every step, cached for the two on the same model (#558)', async () => {
  claude.mockResolvedValueOnce(DRAFT).mockResolvedValueOnce(CHECK).mockResolvedValueOnce(FIXED)
  await expect(generateCoverLetter(JOB, RESUME, 'claude', 'sk-test')).resolves.toBe(FIXED)
  expect(claude).toHaveBeenCalledTimes(3)
  for (const [i, [messages, key]] of claude.mock.calls.entries()) {
    expect(key).toBe('sk-test')
    const content = (messages as Array<{ content: Array<{ text: string; cache_control?: unknown }> }>)[0].content
    expect(content.map((b) => b.cache_control)).toEqual(i === 1 ? [undefined, undefined, undefined] : [{ type: 'ephemeral' }, { type: 'ephemeral' }, undefined])
    expect(content[0].text).toContain('Rebuilt the billing export')
  }
  expect(claude.mock.calls.map((c) => c[3])).toEqual(['medium', 'medium', 'medium'])
  expect(claude.mock.calls.map((c) => c[5])).toEqual(['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-opus-5-5'])
})

test('the own-key letter reports each step, and thinking lines only from the write step (#519)', async () => {
  claude.mockImplementation(async (_messages, _key, _signal, effort, onThinking) => {
    onThinking?.('Matching the posting. The resume ')
    onThinking?.('shows billing work. ')
    return [DRAFT, CHECK, FIXED][claude.mock.calls.length - 1]
  })
  const progress: string[] = []
  await expect(generateCoverLetter(JOB, RESUME, 'claude', 'sk-test', undefined, undefined, undefined, (p) => progress.push(p))).resolves.toBe(FIXED)
  expect(progress).toEqual(['', 'Planning: Matching the posting.', 'Planning: The resume shows billing work.', 'Checking', 'Fixing'])
  expect(claude.mock.calls.map((c) => typeof c[4])).toEqual(['function', 'undefined', 'undefined'])
})

test('OpenAI gets each step as one plain-text prompt', async () => {
  openai.mockResolvedValueOnce(DRAFT).mockResolvedValueOnce(CHECK).mockResolvedValueOnce(FIXED)
  await expect(generateCoverLetter(JOB, RESUME, 'openai', 'sk-test')).resolves.toBe(FIXED)
  const prompt = openai.mock.calls[0][0] as string
  expect(prompt).toContain('Rebuilt the billing export')
  expect(prompt).toContain('Build event pipelines in Go.')
  expect(claude).not.toHaveBeenCalled()
})
