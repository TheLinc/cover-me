import { describe, expect, test } from 'vitest'
import { finishTailored, tailorChanges, type TailorInput } from './resume-writer'
import { trustedNotes } from './resume-grounding'
import { MAX_RESUME_CHARS } from './resume-parse'
import type { ParsedResume, TailoredResume } from '../../types'
import { resumePages } from '../pdf/layout'

const assemble = async (upload: ParsedResume, raw: string, description: string, match?: object) =>
  (await finishTailored({ job: { title: '', company: '', description }, resumeText: '', upload } as TailorInput<ParsedResume>, raw, { pages: resumePages, ask: async () => '{"fixes": []}', match: Promise.resolve(match as never) })).resume as unknown as TailoredResume

const role = (...bullets: string[]) => ({ title: 'Bookkeeper', company: 'Northwind', bullets })
const AT = 'Bookkeeper, Northwind'

describe('tailorChanges (#461)', () => {
  test('counts bullets kept word for word in place as unchanged', () => {
    const base = { experience: [role('Ran payroll for 40 staff', 'Filed quarterly tax returns')] }
    expect(tailorChanges(base, base)).toMatchObject({ unchanged: 2, movedUp: 0, trimmed: 0, reworded: 0, bullets: [] })
  })

  test('pairs each reworded bullet with the original it came from, under its role', () => {
    const base = { experience: [role('Ran payroll for 40 staff', 'Filed quarterly tax returns')] }
    const tailored = { experience: [role('Ran payroll for 40 staff', 'Prepared and filed quarterly tax returns on time')] }
    expect(tailorChanges(base, tailored)).toMatchObject({
      unchanged: 1,
      movedUp: 0,
      reworded: 1,
      bullets: [{ at: AT, from: 'Filed quarterly tax returns', to: 'Prepared and filed quarterly tax returns on time' }],
    })
  })

  test('lists a bullet moved above others as moved up, reworded or not', () => {
    const base = { experience: [role('Answered phones at the front desk', 'Ran payroll for 40 staff', 'Filed quarterly tax returns')] }
    const reworded = { experience: [role('Filed and reconciled quarterly tax returns', 'Answered phones at the front desk', 'Ran payroll for 40 staff')] }
    expect(tailorChanges(base, reworded)).toMatchObject({
      unchanged: 2,
      movedUp: 1,
      reworded: 1,
      bullets: [{ at: AT, from: 'Filed quarterly tax returns', to: 'Filed and reconciled quarterly tax returns', moved: true }],
    })
    const asWritten = { experience: [role('Filed quarterly tax returns', 'Answered phones at the front desk', 'Ran payroll for 40 staff')] }
    expect(tailorChanges(base, asWritten)).toMatchObject({
      unchanged: 2,
      movedUp: 1,
      reworded: 0,
      bullets: [{ at: AT, to: 'Filed quarterly tax returns', moved: true }],
    })
  })

  test('lists the bullets the trim left out, and moves none up for it', () => {
    const base = {
      experience: [role('Answered phones at the front desk', 'Ran payroll for 40 staff', 'Filed quarterly tax returns')],
      projects: [{ name: 'Budget tool', bullets: ['Built a budget spreadsheet', 'Taught it to 3 coworkers'] }],
    }
    const tailored = {
      experience: [role('Ran payroll for 40 staff', 'Filed quarterly tax returns')],
      projects: [{ name: 'Budget tool', bullets: ['Built a budget spreadsheet'] }],
    }
    expect(tailorChanges(base, tailored)).toMatchObject({
      unchanged: 3,
      movedUp: 0,
      trimmed: 2,
      reworded: 0,
      bullets: [{ at: AT, from: 'Answered phones at the front desk' }, { at: 'Budget tool', from: 'Taught it to 3 coworkers' }],
    })
  })

  test('says whether the summary was rewritten or added', () => {
    const exp = [role('Ran payroll for 40 staff')]
    expect(tailorChanges({ experience: exp, summary: 'Bookkeeper.' }, { experience: exp, summary: 'Payroll specialist.' }).summary).toBe('rewritten')
    expect(tailorChanges({ experience: exp }, { experience: exp, summary: 'Payroll specialist.' }).summary).toBe('added')
    expect(tailorChanges({ experience: exp, summary: 'Bookkeeper.' }, { experience: exp, summary: ' Bookkeeper. ' }).summary).toBeUndefined()
    expect(tailorChanges({ experience: exp, summary: 'Bookkeeper.' }, { experience: exp, summary: '' }).summary).toBeUndefined()
  })

  test('keeps the original summary and title line, so the result can show them before and after (#455)', () => {
    const exp = [role('Ran payroll for 40 staff')]
    expect(tailorChanges({ experience: exp, summary: 'Bookkeeper.', headline: 'Bookkeeper' }, { experience: exp, summary: 'Payroll specialist.', headline: 'Payroll Specialist' }))
      .toMatchObject({ summaryFrom: 'Bookkeeper.', headlineFrom: 'Bookkeeper' })
    const added = tailorChanges({ experience: exp }, { experience: exp, summary: 'Payroll specialist.', headline: 'Payroll Specialist' })
    expect(added).not.toHaveProperty('summaryFrom')
    expect(added).not.toHaveProperty('headlineFrom')
  })

  test('names the new title line', () => {
    const exp = [role('Ran payroll for 40 staff')]
    expect(tailorChanges({ experience: exp, headline: 'Bookkeeper' }, { experience: exp, headline: 'Payroll Specialist' }).headline).toBe('Payroll Specialist')
    expect(tailorChanges({ experience: exp, headline: 'Bookkeeper' }, { experience: exp, headline: 'Bookkeeper' }).headline).toBeUndefined()
  })

  test('lists skills added and removed, and says when they were reordered', () => {
    const exp = [role('Ran payroll for 40 staff')]
    expect(tailorChanges({ experience: exp, skills: 'Excel, QuickBooks, Payroll' }, { experience: exp, skills: 'Payroll, QuickBooks, Gusto' }).skills)
      .toEqual({ added: ['Gusto'], removed: ['Excel'], reordered: true })
    expect(tailorChanges({ experience: exp, skills: 'Tools: Excel, QuickBooks\nFinance: Payroll' }, { experience: exp, skills: 'Finance: Payroll\nTools: quickbooks' }).skills)
      .toEqual({ added: [], removed: ['Excel'], reordered: true })
    expect(tailorChanges({ experience: exp, skills: 'Excel, Payroll' }, { experience: exp, skills: 'Excel, Payroll' }).skills).toBeUndefined()
  })

  test('reads skills written with bullets, bars or one label the way the tailor writes them back', () => {
    const exp = [role('Ran payroll for 40 staff')]
    expect(tailorChanges({ experience: exp, skills: 'Excel • QuickBooks • Payroll' }, { experience: exp, skills: 'Excel, QuickBooks, Payroll' }).skills).toBeUndefined()
    expect(tailorChanges({ experience: exp, skills: 'Excel · QuickBooks · Payroll' }, { experience: exp, skills: 'Excel, QuickBooks, Payroll' }).skills).toBeUndefined()
    expect(tailorChanges({ experience: exp, skills: 'Excel' }, { experience: exp, skills: 'Tools: Excel, Gusto\nOps: Gusto' }).skills)
      .toEqual({ added: ['Gusto'], removed: [], reordered: false })
    expect(tailorChanges({ experience: exp, skills: 'Excel | QuickBooks | Payroll' }, { experience: exp, skills: 'Payroll, QuickBooks, Excel' }).skills)
      .toEqual({ added: [], removed: [], reordered: true })
    expect(tailorChanges({ experience: exp, skills: 'Technical Skills: Excel, QuickBooks' }, { experience: exp, skills: 'Technical Skills: QuickBooks, Excel, Gusto' }).skills)
      .toEqual({ added: ['Gusto'], removed: [], reordered: true })
  })

  test('keeps every count but only as many bullets as fit the budget', () => {
    const long = (n: number) => `${'Ran payroll for staff '.repeat(20)}${n}`
    const orig = Array.from({ length: 40 }, (_, i) => long(i))
    const changes = tailorChanges({ experience: [role(...orig)] }, { experience: [role(...orig.map((b) => `${b} on time`))] })
    expect(changes.reworded).toBe(40)
    expect(changes.bullets.length).toBeGreaterThan(0)
    expect(changes.bullets.length).toBeLessThan(40)
    expect(JSON.stringify(changes.bullets).length).toBeLessThan(13_000)
  })

  test('a bullet joined from two lists both as its original, and neither as left out (#653)', () => {
    const base = { experience: [role('Ran payroll for 40 staff', 'Answered phones', 'Filed quarterly tax returns')] }
    const joined = 'Ran payroll for 40 staff and filed quarterly tax returns'
    const lines = { experience: [[{ text: joined, from: [2, 0] }]], projects: [] }
    expect(tailorChanges(base, { experience: [role(joined)] }, lines)).toMatchObject({
      reworded: 1, trimmed: 1, movedUp: 0,
      bullets: [{ at: AT, from: 'Ran payroll for 40 staff\nFiled quarterly tax returns', to: joined }, { at: AT, from: 'Answered phones' }],
    })
  })

  test('pairs a split bullet with the original both halves came from', () => {
    const base = { experience: [role('Ran payroll and filed quarterly tax returns'), role()] }
    const tailored = { experience: [role('Ran payroll for the office', 'Filed quarterly tax returns'), role('Answered phones')] }
    expect(tailorChanges(base, tailored)).toMatchObject({
      trimmed: 0,
      reworded: 2,
      bullets: [
        { at: AT, from: 'Ran payroll and filed quarterly tax returns', to: 'Ran payroll for the office' },
        { at: AT, from: 'Ran payroll and filed quarterly tax returns', to: 'Filed quarterly tax returns' },
      ],
    })
  })
})

describe('the tailored resume carries its changes (#461)', () => {
  const parsed = {
    name: 'Pat Lee', email: 'pat@example.com', phone: '', website: '', summary: 'Bookkeeper.',
    experience: [{ title: 'Bookkeeper', company: 'Northwind', location: '', dates: '2022', bullets: ['Answered phones at the front desk', 'Ran payroll for 40 staff'] }],
    education: [],
  } as unknown as ParsedResume
  const raw = JSON.stringify({
    summary: 'Payroll specialist for small offices.',
    experience: ['Processed biweekly payroll for 40 staff', 'Answered phones at the front desk'].map((text) => ({ job: 0, text })),
  })

  test('own-key tailoring stores what changed and the keywords it now mentions', async () => {
    const resume = await assemble(parsed, raw, 'Payroll specialist, biweekly payroll', { tier1Covered: ['Payroll', 'Biweekly payroll'], tier1Missing: [], tier2Covered: [], tier2Missing: [], gatingGaps: [] })
    expect(resume.changes).toEqual({
      reworded: 1,
      bullets: [
        { at: 'Bookkeeper, Northwind', from: 'Ran payroll for 40 staff', to: 'Processed biweekly payroll for 40 staff', moved: true },
      ],
      movedUp: 1,
      unchanged: 1,
      trimmed: 0,
      summary: 'rewritten',
      summaryFrom: 'Bookkeeper.',
      mentions: ['Biweekly payroll'],
    })
  })
})

describe('Regenerate ignores the change list (#461)', () => {
  const parsed = {
    name: 'Pat Lee', email: 'pat@example.com', phone: '', website: '',
    experience: [{ title: 'Bookkeeper', company: 'Northwind', location: '', dates: '2022', bullets: ['Ran payroll for 40 staff'] }],
    education: [],
  } as unknown as ParsedResume
  const previous = {
    ...parsed,
    editedAt: '2026-12-01T00:00:00Z',
    changes: { reworded: 0, bullets: [], movedUp: 0, unchanged: 1, trimmed: 0, mentions: ['Kubernetes'] },
  } as unknown as TailoredResume

  test('its keywords are not evidence of what the candidate has', () => {
    expect(trustedNotes(undefined, previous)).not.toContain('Kubernetes')
  })
})

describe('size (#461)', () => {
  test('a resume at the parse cap, every bullet reworded, stays under the saved-resume limit', async () => {
    const bullet = (i: number) => `Reconciled vendor invoices and payroll records for team ${i}, ${'checking each ledger entry against receipts and approvals '.repeat(2)}`.slice(0, 190)
    const roles = Array.from({ length: 11 }, (_, r) => ({ title: 'Bookkeeper', company: `Company ${r}`, location: '', dates: '2020', bullets: Array.from({ length: 10 }, (_, i) => bullet(r * 10 + i)) }))
    const parsed = { name: 'Pat Lee', email: 'pat@example.com', phone: '', website: '', experience: roles, education: [] } as unknown as ParsedResume
    expect(JSON.stringify(parsed).length).toBeGreaterThan(MAX_RESUME_CHARS)
    const raw = JSON.stringify({ experience: roles.flatMap((r, job) => r.bullets.map((b) => ({ job, text: `Checked receipts and approvals: ${b}` }))) })
    const resume = await assemble(parsed, raw, 'Bookkeeper')
    expect(resume.changes).toMatchObject({ reworded: 44 })
    expect(JSON.stringify(resume).length, 'Tailored resume JSON passes MAX_RESUME_JSON (backend/supabase/functions/_shared/history-upload.ts), past which Regenerate, history upload and editor save refuse it. Shrink what changes stores (DETAIL_BUDGET in resume-writer.ts), never the limit.').toBeLessThan(50_000)
  })
})
