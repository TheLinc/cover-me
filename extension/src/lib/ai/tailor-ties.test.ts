import { describe, expect, test } from 'vitest'
import type { ParsedResume } from '../../types'
import { assembleTailored, buildPrompt } from './resume-tailor'

const JOB = { title: 'Developer', company: 'Acme', url: 'https://example.com', description: 'We run PostgreSQL, TypeScript and AWS.' }
const parsed: ParsedResume = {
  name: 'Maya Chen', phone: '', email: 'maya@example.com', website: '', education: [],
  experience: [{ title: 'Developer', company: 'OpenShelf', location: '', dates: '2022 - now', bullets: ['Built OpenShelf on Supabase'] }],
  skills: 'TypeScript, Supabase, Vercel',
}
const raw = (skills: string[], match: object) => JSON.stringify({ summary: '', experience: [{ bullets: ['Built OpenShelf on Supabase'] }], skills: skills.map((skill) => ({ skill })), keywordMatch: match })
const MISSING = { tier1Covered: ['TypeScript'], tier1Missing: ['PostgreSQL'], tier2Covered: [], tier2Missing: ['AWS'], gatingGaps: [] }
const ask = async (prompt: string) => (prompt.startsWith('TOOL TIES') ? '{"ties": [{"i": 0, "skill": "PostgreSQL", "via": "Supabase"}]}' : '{"flags": [], "summary": null}')

describe('a tailored resume and tool ties', () => {
  test('the tailor returns a suggested tie with its points and leaves adding it to the extension', async () => {
    const resume = await assembleTailored(parsed, raw(['TypeScript', 'Supabase', 'Vercel'], MISSING), { jobDescription: JOB.description, ask })
    expect(resume.toolTies).toEqual([{ skill: 'PostgreSQL', via: 'Supabase', points: 35 }])
    expect(resume.atsGaps).toEqual(['PostgreSQL', 'AWS'])
    expect(resume.atsScore).toBe(35)
    expect(resume.skills).toBe('TypeScript, Supabase, Vercel')
  })

  test('a tie in the last version is not read as something the candidate has', async () => {
    const first = await assembleTailored(parsed, raw(['TypeScript', 'Supabase'], MISSING), { jobDescription: JOB.description, ask })
    const previous = { ...first, editedAt: '2026-12-16' }
    const again = await assembleTailored(parsed, raw(['PostgreSQL', 'TypeScript', 'Supabase'], MISSING), { jobDescription: JOB.description, previous, ask })
    expect(again.skills).toBe('TypeScript, Supabase')
    expect(buildPrompt(JOB, parsed, false, undefined, false, true, previous)).not.toContain('toolTies')
  })

})
