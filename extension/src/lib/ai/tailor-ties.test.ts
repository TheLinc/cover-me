import { describe, expect, test } from 'vitest'
import type { ParsedResume, TailoredResume } from '../../types'
import { finishTailored, tiesFor, type TailorInput } from './resume-writer'
import { resumePages } from '../pdf/layout'

const JOB = { title: 'Developer', company: 'Acme', url: 'https://example.com', description: 'We run PostgreSQL, TypeScript and AWS.' }
const parsed: ParsedResume = {
  name: 'Maya Chen', phone: '', email: 'maya@example.com', website: '', education: [],
  experience: [{ title: 'Developer', company: 'OpenShelf', location: '', dates: '2022 - now', bullets: ['Built OpenShelf on Supabase'] }],
  skills: 'TypeScript, Supabase, Vercel',
}
const MISSING = { tier1Covered: ['TypeScript'], tier1Missing: ['PostgreSQL'], tier2Covered: [], tier2Missing: ['AWS'], gatingGaps: [] }
const ask = async (prompt: string) => (prompt.startsWith('TOOL TIES') ? '{"ties": [{"i": 0, "skill": "PostgreSQL", "via": "Supabase"}]}' : '{"fixes": []}')
const tailor = async (skills: string[], previous?: TailoredResume) => {
  const input: TailorInput<ParsedResume> = { job: JOB, resumeText: '', upload: parsed, previous }
  const match = Promise.resolve(MISSING)
  const raw = JSON.stringify({ summary: '', experience: [{ job: 0, text: 'Built OpenShelf on Supabase' }], skills: skills.map((skill) => ({ skill })) })
  return (await finishTailored(input, raw, { pages: resumePages, ask, match, ties: tiesFor(input, match, ask) })).resume as unknown as TailoredResume
}

describe('a tailored resume and tool ties', () => {
  test('the tailor returns a suggested tie with its points and leaves adding it to the extension', async () => {
    const resume = await tailor(['TypeScript', 'Supabase', 'Vercel'])
    expect(resume.toolTies).toEqual([{ skill: 'PostgreSQL', via: 'Supabase', points: 35 }])
    expect(resume.atsGaps).toEqual(['PostgreSQL', 'AWS'])
    expect(resume.atsScore).toBe(35)
    expect(resume.skills).toBe('TypeScript, Supabase, Vercel')
  })

  test('a tie names a product or language, never a kind of work (#653)', async () => {
    const input: TailorInput<ParsedResume> = { job: { ...JOB, description: 'We ship AI-powered features.' }, resumeText: '', upload: parsed }
    const match = Promise.resolve({ ...MISSING, tier1Missing: ['AI-powered features'], tier2Missing: [] })
    expect(await tiesFor(input, match, async () => '{"ties": [{"i": 0, "skill": "AI-powered features", "via": "Supabase"}]}')).toEqual([])
  })

  test('a tie in the last version is not read as something the candidate has', async () => {
    const first = await tailor(['TypeScript', 'Supabase'])
    const previous = { ...first, editedAt: '2026-12-16' }
    const again = await tailor(['PostgreSQL', 'TypeScript', 'Supabase'], previous)
    expect(again.skills).toBe('TypeScript, Supabase')
  })

})
