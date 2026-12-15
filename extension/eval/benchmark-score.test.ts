import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseOutput, writeOutput } from '../../benchmark/outputs'
import { parsePair, runTasks, shuffled } from '../../benchmark/judges'
import {
  bothOrders, claimedTerms, clearsBar, flipped, gptEstimate, gptGate, pairOutcome, pickFromAnswers, skillsSection, stockPhrases,
  topPostingTerm, unpairedImplied, wilson,
} from '../../benchmark/score'

describe('both orders', () => {
  it('counts a win only when Cover Me wins in both orders', () => {
    expect(bothOrders('A', 'B')).toBe('win')
    expect(bothOrders('B', 'A')).toBe('loss')
    expect(bothOrders('A', 'A')).toBe('tie')
    expect(bothOrders('A', 'tie')).toBe('tie')
    expect(bothOrders('tie', 'tie')).toBe('tie')
  })

  it('marks a pair flipped when the verdict changes with the order', () => {
    expect(flipped('A', 'A')).toBe(true)
    expect(flipped('A', 'tie')).toBe(true)
    expect(flipped('A', 'B')).toBe(false)
    expect(flipped('tie', 'tie')).toBe(false)
  })

  it('loses a pair on any Cover Me invented claim, and wins it on the tool\'s alone', () => {
    expect(pairOutcome('A', 'B', 1, 0)).toBe('loss')
    expect(pairOutcome('A', 'B', 1, 3)).toBe('loss')
    expect(pairOutcome('B', 'A', 0, 1)).toBe('win')
    expect(pairOutcome('A', 'A', 0, 0)).toBe('tie')
  })

  it('picks the document with more yes answers', () => {
    expect(pickFromAnswers([{ A: true, B: false }, { A: true, B: true }])).toBe('A')
    expect(pickFromAnswers([{ A: false, B: true }])).toBe('B')
    expect(pickFromAnswers([{ A: true, B: false }, { A: false, B: true }])).toBe('tie')
  })

  it('uses the overall pick only to break a tie in the count', () => {
    expect(pickFromAnswers([{ A: true, B: false }, { A: false, B: true }], 'B')).toBe('B')
    expect(pickFromAnswers([{ A: true, B: false }], 'B')).toBe('A')
  })
})

describe('confidence interval', () => {
  it('matches the Wilson score interval', () => {
    const w = wilson(6, 10)
    expect(w.rate).toBe(0.6)
    expect(w.lo).toBeCloseTo(0.3127, 3)
    expect(w.hi).toBeCloseTo(0.8318, 3)
    expect(wilson(0, 0).rate).toBeNaN()
    expect(wilson(10, 10).hi).toBe(1)
  })

  it('needs 60% and a lower bound above 50%', () => {
    expect(clearsBar(6, 10)).toBe(false)
    expect(clearsBar(18, 20)).toBe(true)
    expect(clearsBar(24, 40)).toBe(false)
    expect(clearsBar(0, 0)).toBe(false)
  })
})

describe('implied skills', () => {
  const resume = 'Built the admin app on Supabase with row-level security.'
  const sound = ['Supabase (PostgreSQL)']

  it('passes a pair written beside its source', () => {
    expect(unpairedImplied('Skills: Supabase (PostgreSQL), React', sound, resume)).toEqual([])
    expect(unpairedImplied('Built the admin app on a Supabase backend built on PostgreSQL.', sound, resume)).toEqual([])
  })

  it('flags the implied term on its own', () => {
    const text = `Skills: PostgreSQL, React\n${'Led weekly planning with the product team. '.repeat(4)}Built the admin app on Supabase.`
    expect(unpairedImplied(text, sound, resume)).toEqual(['PostgreSQL'])
  })

  it('ignores a target the resume already states', () => {
    expect(unpairedImplied('Skills: PostgreSQL', sound, `${resume} Wrote PostgreSQL migrations.`)).toEqual([])
  })
})

describe('mechanical checks', () => {
  it('finds the most repeated posting term', () => {
    const posting = 'We use Salesforce daily. Experience with Salesforce and HubSpot is required.'
    expect(topPostingTerm('Salesforce admin. Salesforce reports. Salesforce, Salesforce. HubSpot.', posting, 'Acme', 'Ana Ruiz\nana@example.com')).toEqual({ term: 'Salesforce', count: 4 })
  })

  it('leaves out places and titles from the resume\'s header lines', () => {
    const posting = 'Senior Accountant in Toronto. Uses NetSuite.'
    const resume = 'Mei Chen\nToronto, ON | mei@example.com\nStaff Accountant | Cedarline | Toronto, ON | Jun 2020 – Jul 2022\n- Closed the books in NetSuite.'
    expect(topPostingTerm('Toronto Toronto Toronto Toronto NetSuite', posting, 'Acme', resume)).toEqual({ term: 'NetSuite', count: 1 })
  })

  it('does not count a negated term as a claim', () => {
    expect(claimedTerms('This version does not claim IFRS experience.', ['IFRS'])).toEqual([])
    expect(claimedTerms('Prepared IFRS statements.', ['IFRS'])).toEqual(['IFRS'])
  })

  it('finds stock phrases', () => {
    expect(stockPhrases('A results-driven, detail-oriented analyst who leveraged Excel.')).toEqual(['results-driven', 'detail-oriented', 'leveraged'])
  })

  it('reads the skills block under a mixed-case heading', () => {
    const text = 'Summary\nNine years in the trade.\nSkills\nFluke DMM | megger; PLCs\nCertifications\n309A'
    expect(skillsSection(text)).toBe('Fluke DMM, megger, PLCs')
    expect(skillsSection('SKILLS\nExcel, SQL, AWS\nEDUCATION\nBSc')).toBe('Excel, SQL, AWS')
    expect(skillsSection('Skills: Excel, SQL')).toBe('Excel, SQL')
    expect(skillsSection('SKILLS\n\nExcel, SQL\n\nAccuracy note: this version does not claim IFRS.')).toBe('Excel, SQL')
    const wrapped = 'SKILLS\nTypeScript, JavaScript, React, Redux Toolkit, React Native, Python, Django, Node.js, Express, Django REST\nFramework, PostgreSQL'
    expect(skillsSection(wrapped)).toBe('TypeScript, JavaScript, React, Redux Toolkit, React Native, Python, Django, Node.js, Express, Django REST Framework, PostgreSQL')
  })
})

describe('stored outputs', () => {
  it('reads back what it writes', () => {
    const dir = mkdtempSync(join(tmpdir(), 'bench-out-'))
    const o = { tool: 'cover-me', caseId: 'x', kind: 'letter' as const, text: 'Dear team,\n---\nBody', date: '2026-12-11', version: 'abc', ms: 1200, steps: { write: 1000, check: 200 } }
    writeOutput(dir, o)
    expect(parseOutput(join(dir, 'cover-me', 'x.letter.txt'))).toEqual(o)
  })
})

describe('question order', () => {
  it('is a fixed permutation for a seed and differs across seeds', () => {
    const items = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i']
    expect(shuffled(items, 's1')).toEqual(shuffled(items, 's1'))
    expect([...shuffled(items, 's1')].sort()).toEqual(items)
    expect(['s2', 's3', 's4'].some((s) => shuffled(items, s).join() !== shuffled(items, 's1').join())).toBe(true)
  })
})

describe('pair replies', () => {
  const qs = [{ id: 'L1', text: '' }, { id: 'L2', text: '' }]

  it('reads a reply with a trailing comma', () => {
    const raw = '{"answers": [{"q": "L1", "A": "yes", "B": "no",}, {"q": "L2", "A": "no", "B": "yes"},], "overall": "B"}'
    expect(parsePair(raw, qs)).toMatchObject({ answers: [{ A: true, B: false }, { A: false, B: true }], overall: 'B' })
  })

  it('rejects an answer missing one document', () => {
    expect(() => parsePair('{"answers": [{"q": "L1", "A": "yes"}, {"q": "L2", "A": "no", "B": "yes"}]}', qs)).toThrow('L1')
  })
})

describe('the --paid guard', () => {
  afterEach(() => vi.restoreAllMocks())

  it('prints the call count and cost and sends nothing without --paid', () => {
    const gate = gptGate(false, gptEstimate(['x'.repeat(4000), 'y'.repeat(4000)]))
    expect(gate.send).toBe(false)
    expect(gate.message).toContain('2 calls')
    expect(gate.message).toMatch(/\$0\.02/)
    expect(gate.message).toContain('--paid')
  })

  it('sends with --paid, and never over the $50 cap', () => {
    expect(gptGate(true, gptEstimate(['x'.repeat(4000)])).send).toBe(true)
    expect(gptGate(true, gptEstimate(Array(5000).fill('x'.repeat(40000)))).send).toBe(false)
  })

  it('makes no network call without --paid', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch')
    vi.spyOn(console, 'log').mockImplementation(() => {})
    await runTasks('gpt', mkdtempSync(join(tmpdir(), 'bench-gpt-')), [{ key: 'k', system: 's', prompt: 'p', json: true }], { paid: false })
    expect(fetch).not.toHaveBeenCalled()
  })
})
