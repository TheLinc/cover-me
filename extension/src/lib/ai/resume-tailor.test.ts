import { expect, test, vi } from 'vitest'
import type { ParsedResume } from '../../types'
import { streamSonnet } from './claude'
import { callOpenAI } from './openai'
import { tailorResume } from './resume-tailor'

vi.mock('./claude', () => ({ streamSonnet: vi.fn() }))
vi.mock('./openai', () => ({ callOpenAI: vi.fn(), OPENAI_MODEL: 'gpt' }))

const JOB = { title: 'Office Manager', company: 'Harbor & Pine', description: 'Run the front office.', url: 'https://example.com/job' }
const PARSED = {
  name: 'Sam Lee', email: 'sam@example.com', phone: '', website: '',
  experience: [{ title: 'Office Lead', company: 'Lakeside Dental', location: '', dates: '2020 – Present', bullets: ['Ran the front desk'] }],
  education: [], skills: '', otherSections: [], sectionOrder: ['experience'],
} as unknown as ParsedResume
const reply = async (prompt: unknown) => {
  const text = typeof prompt === 'string' ? prompt : (prompt as Array<{ content: string }>)[0].content
  return text.startsWith('Tailor this') ? '{"summary": "", "experience": [{"job": 0, "text": "Ran the front desk", "from": [0]}]}' : '{}'
}

test('Claude writes at low effort and is told to plan without drafting; OpenAI gets the same prompt without that part (#557)', async () => {
  vi.mocked(streamSonnet).mockImplementation(reply)
  vi.mocked(callOpenAI).mockImplementation(reply)
  await tailorResume({ job: JOB, resumeText: 'Sam Lee', parsed: PARSED }, 'claude', 'sk-test')
  await tailorResume({ job: JOB, resumeText: 'Sam Lee', parsed: PARSED }, 'openai', 'sk-test')

  const sent = (calls: unknown[][]) => calls.map((c) => ({ text: typeof c[0] === 'string' ? c[0] : (c[0] as Array<{ content: string }>)[0].content, effort: c[5] })).find((c) => c.text.startsWith('Tailor this'))
  const [claude, openai] = [sent(vi.mocked(streamSonnet).mock.calls), sent(vi.mocked(callOpenAI).mock.calls)]
  expect(claude?.effort).toBe('low')
  expect(claude?.text).toContain('Think only to decide')
  expect(openai?.text).not.toContain('HOW TO WORK')
  expect(openai?.text).toBe(claude?.text.replace(/\nHOW TO WORK\..*\n/, ''))
})
