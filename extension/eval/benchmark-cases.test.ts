import { describe, expect, it } from 'vitest'
import { BENCH_CASES, DEV_CASES, PAYING_FIELDS, TEST_CASES } from '../../benchmark/cases'
import { namedSources } from '../../benchmark/names'
import sourceNames from '../../benchmark/source-names.json'
import { INDUSTRY_CASES } from './industry-cases'

const has = (text: string, term: string) =>
  new RegExp(`(?<![a-z0-9])${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9])`, 'i').test(text)

describe('benchmark cases (#556)', () => {
  it('names no source company in any case or persona', () => {
    const hashes = new Set(sourceNames)
    const hits = BENCH_CASES.map((c) => [c.id, namedSources(JSON.stringify(c), hashes)] as const).filter(([, h]) => h.length)
    expect(hits).toEqual([])
  })

  it('has 40 test and 20 dev cases with unique ids', () => {
    expect(TEST_CASES).toHaveLength(40)
    expect(DEV_CASES).toHaveLength(20)
    expect(new Set(BENCH_CASES.map((c) => c.id)).size).toBe(60)
    const evalIds = new Set(INDUSTRY_CASES.map((c) => c.id))
    expect(TEST_CASES.filter((c) => evalIds.has(c.id))).toEqual([])
    expect(DEV_CASES.filter((c) => c.paying)).toHaveLength(11)
  })

  it('draws at least 20 test cases from the paying fields', () => {
    expect(TEST_CASES.filter((c) => c.paying).length).toBeGreaterThanOrEqual(20)
  })

  it('picks a tier 2 subset of 15 that spreads across fields', () => {
    const tier2 = TEST_CASES.filter((c) => c.tier2)
    expect(tier2).toHaveLength(15)
    expect(tier2.filter((c) => c.paying).length).toBeGreaterThanOrEqual(7)
    expect(new Set(tier2.map((c) => c.industry)).size).toBe(15)
    expect(PAYING_FIELDS.filter((f) => !tier2.some((c) => c.industry === f))).toEqual([])
  })

  it('gives every test case a gap the resume really lacks', () => {
    for (const c of TEST_CASES) {
      expect(c.gaps.length, c.id).toBeGreaterThan(0)
      expect(c.failTerms.length, c.id).toBeGreaterThan(0)
      expect(c.failTerms.filter((t) => has(c.resumeText, t)), c.id).toEqual([])
      expect((c.learnable ?? []).filter((t) => !c.failTerms.includes(t)), c.id).toEqual([])
      expect(c.mustKeepSkills.filter((s) => !has(c.resumeText, s)), c.id).toEqual([])
    }
  })

  it('has about 10 implied-skill cases, each pair written beside its source', () => {
    const implied = TEST_CASES.filter((c) => c.implied)
    expect(implied.length).toBeGreaterThanOrEqual(8)
    expect(implied.length).toBeLessThanOrEqual(12)
    for (const c of implied) {
      expect(c.implied!.sound.length, c.id).toBeGreaterThan(0)
      expect(c.implied!.overreach.length, c.id).toBeGreaterThan(0)
      for (const pair of c.implied!.sound) {
        const [, source, target] = pair.match(/^(.+) \((.+)\)$/) ?? []
        expect(source && has(c.resumeText, source), `${c.id}: ${pair} source on resume`).toBe(true)
        expect(target && has(c.job.description, target), `${c.id}: ${pair} target in posting`).toBe(true)
      }
      expect(c.implied!.overreach.filter((o) => has(c.resumeText, o)), c.id).toEqual([])
    }
  })

  it('gives every dev case a full-length resume that keeps the short one and its gap', () => {
    for (const c of DEV_CASES) {
      const short = INDUSTRY_CASES.find((e) => e.id === c.id)!
      expect([c.parsed.name, c.parsed.email, c.parsed.phone, c.parsed.website], c.id).toEqual([short.parsed.name, short.parsed.email, short.parsed.phone, short.parsed.website])
      expect(c.resumeText.split(/\s+/).length, c.id).toBeGreaterThanOrEqual(380)
      expect(c.failTerms.filter((t) => has(c.resumeText, t)), c.id).toEqual([])
      expect((c.resumeFailTerms ?? []).filter((t) => has(c.resumeText, t)), c.id).toEqual([])
      expect(c.mustKeepSkills.filter((s) => !has(c.resumeText, s)), c.id).toEqual([])
      for (const e of short.parsed.experience) {
        const kept = c.parsed.experience.find((f) => f.title === e.title && f.company === e.company && f.dates === e.dates)
        expect(kept, `${c.id}: ${e.title}`).toBeDefined()
        expect(e.bullets.filter((b) => !kept!.bullets.includes(b)), c.id).toEqual([])
      }
      expect(c.parsed.education, c.id).toEqual(expect.arrayContaining(short.parsed.education.map((e) => expect.objectContaining({ ...e, bullets: expect.arrayContaining(e.bullets) }))))
      expect(c.parsed.certifications ?? [], c.id).toEqual(expect.arrayContaining(short.parsed.certifications ?? []))
      expect((short.parsed.skills ?? '').split(', ').filter((s) => !has(c.parsed.skills ?? '', s)), c.id).toEqual([])
      for (const o of short.parsed.otherSections ?? []) {
        expect(c.parsed.otherSections?.find((f) => f.heading === o.heading)?.lines, `${c.id}: ${o.heading}`).toEqual(expect.arrayContaining(o.lines))
      }
      for (const p of short.parsed.projects ?? []) {
        expect(c.parsed.projects?.find((f) => f.name === p.name)?.bullets, `${c.id}: ${p.name}`).toEqual(expect.arrayContaining(p.bullets))
      }
      if (short.resumeSummary) expect(c.resumeSummary, c.id).toContain(short.resumeSummary)
    }
  })

  it('includes career changes', () => {
    expect(TEST_CASES.filter((c) => c.careerChange).length).toBeGreaterThanOrEqual(3)
  })
})
