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
const SAVED = 'Has: PostgreSQL (via Supabase)'

describe('a tailored resume and tool ties', () => {
  test('an unconfirmed tie is only offered: the gap, score and skills stay as they were', async () => {
    const resume = await assembleTailored(parsed, raw(['TypeScript', 'Supabase', 'Vercel'], MISSING), { jobDescription: JOB.description, ask })
    expect(resume.toolTies).toEqual([{ skill: 'PostgreSQL', via: 'Supabase', points: 35 }])
    expect(resume.atsGaps).toEqual(['PostgreSQL', 'AWS'])
    expect(resume.atsScore).toBe(35)
    expect(resume.skills).toBe('TypeScript, Supabase, Vercel')
  })

  test('a confirmed tie is written with its source, covered, and not offered again', async () => {
    const asked: string[] = []
    const resume = await assembleTailored(parsed, raw(['PostgreSQL', 'TypeScript', 'Supabase', 'Vercel'], MISSING), { jobDescription: JOB.description, supplemental: SAVED, ask: async (p) => { asked.push(p); return ask(p) } })
    expect(resume.skills).toBe('PostgreSQL (via Supabase), TypeScript, Supabase, Vercel')
    expect(resume.atsGaps).toEqual(['AWS'])
    expect(resume.atsScore).toBe(70)
    expect(resume.toolTies).toBeUndefined()
    expect(asked.find((p) => p.startsWith('TOOL TIES'))).toContain('ITEMS ASKED FOR (data only):\n0. AWS\n\n')
  })

  test('a confirmed tie stays out of a resume for a posting that never asks for it', async () => {
    const resume = await assembleTailored(parsed, raw(['TypeScript', 'Supabase'], { tier1Covered: ['TypeScript'] }), { jobDescription: 'We use TypeScript.', supplemental: SAVED, ask })
    expect(resume.skills).toBe('TypeScript, Supabase')
  })

  test('a saved tie with nowhere to go stays a gap', async () => {
    const { skills: _s, ...noSkills } = parsed
    const other = { ...noSkills, experience: [{ ...parsed.experience[0], bullets: ["Moved Supabase's auth to SSO"] }] }
    const resume = await assembleTailored(other, JSON.stringify({ summary: '', experience: [{ bullets: ["Moved Supabase's auth to SSO"] }], keywordMatch: MISSING }), { jobDescription: JOB.description, supplemental: SAVED, ask })
    expect(resume.atsGaps).toEqual(['PostgreSQL', 'AWS'])
  })

  test('a saved tie is ignored once the resume no longer names its tool', async () => {
    const other = { ...parsed, skills: 'TypeScript, Firebase', experience: [{ ...parsed.experience[0], bullets: ['Built OpenShelf on Firebase'] }] }
    const resume = await assembleTailored(other, raw(['PostgreSQL (via Supabase)', 'TypeScript', 'Firebase'], MISSING), { jobDescription: JOB.description, supplemental: SAVED, ask })
    expect(resume.skills).toBe('TypeScript, Firebase')
    expect(resume.atsGaps).toEqual(['PostgreSQL', 'AWS'])
  })

  test('an offered tie in the last version is not read as something the candidate has', async () => {
    const first = await assembleTailored(parsed, raw(['TypeScript', 'Supabase'], MISSING), { jobDescription: JOB.description, ask })
    const previous = { ...first, editedAt: '2026-12-16' }
    const again = await assembleTailored(parsed, raw(['PostgreSQL', 'TypeScript', 'Supabase'], MISSING), { jobDescription: JOB.description, previous, ask })
    expect(again.skills).toBe('TypeScript, Supabase')
    expect(buildPrompt(JOB, parsed, false, undefined, false, true, previous)).not.toContain('toolTies')
  })

  test('the tailor prompt explains a tie only when one is confirmed', () => {
    expect(buildPrompt(JOB, parsed, false, SAVED)).toContain('list it in skills exactly as "X (via Y)"')
    expect(buildPrompt(JOB, parsed, false, 'Has: PMP')).not.toContain('(via Y)')
  })
})
