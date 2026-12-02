import { describe, expect, test } from 'vitest'
import { assembleTailored, buildPrompt, tailorChanges } from './resume-tailor'
import { trustedNotes } from './resume-grounding'
import { MAX_RESUME_CHARS } from './resume-parse'
import type { ParsedResume, TailoredResume } from '../../types'

const role = (...bullets: string[]) => ({ bullets })

describe('tailorChanges (#461)', () => {
  test('counts bullets kept word for word in place as unchanged', () => {
    const base = { experience: [role('Ran payroll for 40 staff', 'Filed quarterly tax returns')] }
    const changes = tailorChanges(base, base)
    expect(changes).toMatchObject({ unchanged: 2, movedUp: 0, trimmed: 0, reworded: 0, pairs: [] })
  })

  test('pairs each reworded bullet with the original it came from', () => {
    const base = { experience: [role('Ran payroll for 40 staff', 'Filed quarterly tax returns')] }
    const tailored = { experience: [role('Ran payroll for 40 staff', 'Prepared and filed quarterly tax returns on time')] }
    expect(tailorChanges(base, tailored)).toMatchObject({
      unchanged: 1,
      movedUp: 0,
      reworded: 1,
      pairs: [{ from: 'Filed quarterly tax returns', to: 'Prepared and filed quarterly tax returns on time' }],
    })
  })

  test('counts a bullet moved above others as moved up, reworded or not', () => {
    const base = { experience: [role('Answered phones at the front desk', 'Ran payroll for 40 staff', 'Filed quarterly tax returns')] }
    const tailored = { experience: [role('Filed and reconciled quarterly tax returns', 'Answered phones at the front desk', 'Ran payroll for 40 staff')] }
    expect(tailorChanges(base, tailored)).toMatchObject({
      unchanged: 2,
      movedUp: 1,
      reworded: 1,
      pairs: [{ from: 'Filed quarterly tax returns', to: 'Filed and reconciled quarterly tax returns' }],
    })
  })

  test('counts bullets the trim left out, and moves none up for it', () => {
    const base = {
      experience: [role('Answered phones at the front desk', 'Ran payroll for 40 staff', 'Filed quarterly tax returns')],
      projects: [role('Built a budget spreadsheet', 'Taught it to 3 coworkers')],
    }
    const tailored = {
      experience: [role('Ran payroll for 40 staff', 'Filed quarterly tax returns')],
      projects: [role('Built a budget spreadsheet')],
    }
    expect(tailorChanges(base, tailored)).toMatchObject({ unchanged: 3, movedUp: 0, trimmed: 2, reworded: 0, pairs: [] })
  })

  test('says whether the summary was rewritten or added', () => {
    const exp = [role('Ran payroll for 40 staff')]
    expect(tailorChanges({ experience: exp, summary: 'Bookkeeper.' }, { experience: exp, summary: 'Payroll specialist.' }).summary).toBe('rewritten')
    expect(tailorChanges({ experience: exp }, { experience: exp, summary: 'Payroll specialist.' }).summary).toBe('added')
    expect(tailorChanges({ experience: exp, summary: 'Bookkeeper.' }, { experience: exp, summary: ' Bookkeeper. ' }).summary).toBeUndefined()
    expect(tailorChanges({ experience: exp, summary: 'Bookkeeper.' }, { experience: exp, summary: '' }).summary).toBeUndefined()
  })

  test('keeps every count but only as many wordings as fit the budget', () => {
    const long = (n: number) => `${'Ran payroll for staff '.repeat(20)}${n}`
    const orig = Array.from({ length: 40 }, (_, i) => long(i))
    const changes = tailorChanges({ experience: [role(...orig)] }, { experience: [role(...orig.map((b) => `${b} on time`))] })
    expect(changes.reworded).toBe(40)
    expect(changes.pairs.length).toBeGreaterThan(0)
    expect(changes.pairs.length).toBeLessThan(40)
    expect(JSON.stringify(changes.pairs).length).toBeLessThan(13_000)
  })

  test('pairs a split bullet with the original both halves came from', () => {
    const base = { experience: [role('Ran payroll and filed quarterly tax returns'), role()] }
    const tailored = { experience: [role('Ran payroll for the office', 'Filed quarterly tax returns'), role('Answered phones')] }
    expect(tailorChanges(base, tailored)).toMatchObject({
      trimmed: 0,
      reworded: 2,
      pairs: [
        { from: 'Ran payroll and filed quarterly tax returns', to: 'Ran payroll for the office' },
        { from: 'Ran payroll and filed quarterly tax returns', to: 'Filed quarterly tax returns' },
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
    experience: [{ bullets: ['Processed biweekly payroll for 40 staff', 'Answered phones at the front desk'] }],
    keywordMatch: { tier1Covered: ['Payroll', 'Biweekly payroll'] },
  })

  test('own-key tailoring stores what changed and the keywords it now mentions', async () => {
    const resume = await assembleTailored(parsed, raw, { jobDescription: 'Payroll specialist, biweekly payroll' })
    expect(resume.changes).toEqual({
      reworded: 1,
      pairs: [{ from: 'Ran payroll for 40 staff', to: 'Processed biweekly payroll for 40 staff' }],
      movedUp: 1,
      unchanged: 1,
      trimmed: 0,
      summary: 'rewritten',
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
    changes: { reworded: 0, pairs: [], movedUp: 0, unchanged: 1, trimmed: 0, mentions: ['Kubernetes'] },
  } as unknown as TailoredResume

  test('the prompt leaves it out', () => {
    const job = { title: 'Payroll', company: 'Acme', description: 'Payroll' } as Parameters<typeof buildPrompt>[0]
    expect(buildPrompt(job, parsed, false, undefined, false, true, previous)).not.toContain('Kubernetes')
  })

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
    const raw = JSON.stringify({ experience: roles.map((r) => ({ bullets: r.bullets.map((b) => `Checked receipts and approvals: ${b}`) })) })
    const resume = await assembleTailored(parsed, raw, { jobDescription: 'Bookkeeper' })
    expect(resume.changes?.reworded).toBe(110)
    expect(JSON.stringify(resume).length, 'Tailored resume JSON passes MAX_RESUME_JSON (backend/supabase/functions/_shared/history-upload.ts), past which Regenerate, history upload and editor save refuse it. Shrink what changes stores (PAIR_BUDGET in resume-tailor.ts), never the limit.').toBeLessThan(50_000)
  })
})
