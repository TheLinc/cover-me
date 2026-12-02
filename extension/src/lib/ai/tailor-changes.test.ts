import { describe, expect, test } from 'vitest'
import { assembleTailored, buildPrompt, tailorChanges } from './resume-tailor'
import { trustedNotes } from './resume-grounding'
import type { ParsedResume, TailoredResume } from '../../types'

const role = (...bullets: string[]) => ({ bullets })

describe('tailorChanges (#461)', () => {
  test('counts bullets kept word for word in place as unchanged', () => {
    const base = { experience: [role('Ran payroll for 40 staff', 'Filed quarterly tax returns')] }
    const changes = tailorChanges(base, base)
    expect(changes).toMatchObject({ unchanged: 2, movedUp: 0, trimmed: 0, reworded: [] })
  })

  test('pairs each reworded bullet with the original it came from', () => {
    const base = { experience: [role('Ran payroll for 40 staff', 'Filed quarterly tax returns')] }
    const tailored = { experience: [role('Ran payroll for 40 staff', 'Prepared and filed quarterly tax returns on time')] }
    expect(tailorChanges(base, tailored)).toMatchObject({
      unchanged: 1,
      movedUp: 0,
      reworded: [{ from: 'Filed quarterly tax returns', to: 'Prepared and filed quarterly tax returns on time' }],
    })
  })

  test('counts a bullet moved above others as moved up, reworded or not', () => {
    const base = { experience: [role('Answered phones at the front desk', 'Ran payroll for 40 staff', 'Filed quarterly tax returns')] }
    const tailored = { experience: [role('Filed and reconciled quarterly tax returns', 'Answered phones at the front desk', 'Ran payroll for 40 staff')] }
    expect(tailorChanges(base, tailored)).toMatchObject({
      unchanged: 2,
      movedUp: 1,
      reworded: [{ from: 'Filed quarterly tax returns', to: 'Filed and reconciled quarterly tax returns' }],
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
    expect(tailorChanges(base, tailored)).toMatchObject({ unchanged: 3, movedUp: 0, trimmed: 2, reworded: [] })
  })

  test('says whether the summary was rewritten or added', () => {
    const exp = [role('Ran payroll for 40 staff')]
    expect(tailorChanges({ experience: exp, summary: 'Bookkeeper.' }, { experience: exp, summary: 'Payroll specialist.' }).summary).toBe('rewritten')
    expect(tailorChanges({ experience: exp }, { experience: exp, summary: 'Payroll specialist.' }).summary).toBe('added')
    expect(tailorChanges({ experience: exp, summary: 'Bookkeeper.' }, { experience: exp, summary: ' Bookkeeper. ' }).summary).toBeUndefined()
    expect(tailorChanges({ experience: exp, summary: 'Bookkeeper.' }, { experience: exp, summary: '' }).summary).toBeUndefined()
  })

  test('pairs a split bullet with the original both halves came from', () => {
    const base = { experience: [role('Ran payroll and filed quarterly tax returns'), role()] }
    const tailored = { experience: [role('Ran payroll for the office', 'Filed quarterly tax returns'), role('Answered phones')] }
    expect(tailorChanges(base, tailored)).toMatchObject({
      trimmed: 0,
      reworded: [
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
      reworded: [{ from: 'Ran payroll for 40 staff', to: 'Processed biweekly payroll for 40 staff' }],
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
    changes: { reworded: [], movedUp: 0, unchanged: 1, trimmed: 0, mentions: ['Kubernetes'] },
  } as unknown as TailoredResume

  test('the prompt leaves it out', () => {
    const job = { title: 'Payroll', company: 'Acme', description: 'Payroll' } as Parameters<typeof buildPrompt>[0]
    expect(buildPrompt(job, parsed, false, undefined, false, true, previous)).not.toContain('Kubernetes')
  })

  test('its keywords are not evidence of what the candidate has', () => {
    expect(trustedNotes(undefined, previous)).not.toContain('Kubernetes')
  })
})
