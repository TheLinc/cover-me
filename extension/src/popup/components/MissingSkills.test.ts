import { describe, expect, it, test } from 'vitest'
import type { Answer, Fact } from '../../lib/experience'
import type { TailoredHistoryEntry } from '../../types'
import { jobButtons, placeChange } from './AnswerSteps'
import { hasDetail, openItems, saidNo, seenBefore, untap } from './MissingSkills'
import { toldUs } from './ToldUs'

const PINE = { company: 'Harbor & Pine', title: 'Office Manager' }
const DENTAL = { company: 'Lakeside Dental', title: 'Receptionist' }
const yes = (skill: string, ...jobs: Fact[]): Answer => ({ skill, have: true, jobs })
const no = (skill: string): Answer => ({ skill, have: false, jobs: [] })
const job = (n: number) => ({ title: `Job ${n}`, company: 'Acme', url: '', description: '' })
const entry = (n: number, atsGaps: string[], atsRequirements?: string[]) => ({ job: job(n), resume: { atsGaps, atsRequirements } }) as unknown as TailoredHistoryEntry
const names = (items: { skill: string }[]) => items.map((i) => i.skill)

describe('which skills the card asks about', () => {
  it('puts the ones an earlier job asked for first, then keeps the order', () =>
    expect(openItems(['SAP', 'Gusto', 'QuickBooks'], [], new Set(['quickbooks']), true)).toEqual(['QuickBooks', 'SAP', 'Gusto']))
  it('leaves out a skill answered No, and a whole choice once one option is a Yes', () =>
    expect(openItems(['SAP', 'Tableau or Power BI', 'Asana or Trello'], [no('sap'), yes('Power BI'), no('Asana')], new Set(), false)).toEqual(['Trello']))
  it('offers a skill they said Yes to on another job while this resume lacks it', () =>
    expect(openItems(['SAP', 'QuickBooks'], [yes('QuickBooks', { ...PINE, did: 'x' })], new Set(), true)).toEqual(['QuickBooks', 'SAP']))
  it('offers a skill once when two requirements name it', () =>
    expect(openItems(['Asana or Trello', 'Asana or Monday.com'], [], new Set(), true)).toEqual(['Asana', 'Trello', 'Monday.com']))
  it('says No to a choice only when every option was', () => {
    expect(saidNo([no('Asana')], 'Asana or Trello')).toBe(false)
    expect(saidNo([no('Asana'), no('Trello')], 'Asana or Trello')).toBe(true)
    expect(saidNo([], 'SAP')).toBe(false)
  })
})

test('a skill was seen before only on another job, and never a hard requirement', () => {
  const history = [entry(1, ['QuickBooks', 'Notary license'], ['Notary license']), entry(2, ['SAP'])]
  expect([...seenBefore(history, job(2), ['Gusto'])]).toEqual(['gusto', 'quickbooks'])
})

test('a second tap forgets what was just said, and keeps an answer made for several jobs', () => {
  expect(untap(yes('SAP'))).toEqual({ type: 'forget', skill: 'SAP', have: true })
  expect(untap(yes('SAP', { ...PINE, did: 'x' }))).toEqual({ type: 'removeJob', skill: 'SAP', ...PINE, did: 'x' })
  expect(untap(yes('SAP', { ...PINE, did: '' }, { ...DENTAL, did: '' }))).toBeNull()
})

test('a run is offered only for a line under a job this resume has', () => {
  const answer = yes('Gusto', { ...PINE, did: 'ran payroll' })
  expect([hasDetail(answer, jobButtons([PINE])), hasDetail(answer, jobButtons([DENTAL])), hasDetail(yes('Gusto', { ...PINE, did: '' }), jobButtons([PINE]))]).toEqual([true, false, false])
})

test('job buttons show the employer, and the title too when an employer repeats', () => {
  const twice = { company: 'Harbor & Pine', title: 'Office Assistant' }
  expect(jobButtons([PINE, twice, DENTAL, DENTAL, { company: '', title: 'Freelance bookkeeper' }, {}, null, { company: 4 }]).map((b) => b.label))
    .toEqual(['Harbor & Pine, Office Manager', 'Harbor & Pine, Office Assistant', 'Lakeside Dental', 'Freelance bookkeeper'])
})

describe('saving where a skill was used', () => {
  const at = { ...PINE, did: 'ran payroll' }
  it('moves the line along when the job changes', () =>
    expect(placeChange('Gusto', at, DENTAL)).toEqual({ type: 'answer', skill: 'Gusto', have: true, jobs: [{ ...DENTAL, did: 'ran payroll' }], drop: [at] }))
  it('keeps one place when only the line changes', () =>
    expect(placeChange('Gusto', at, PINE, 'ran payroll for 14')).toEqual({ type: 'answer', skill: 'Gusto', have: true, jobs: [{ ...PINE, did: 'ran payroll for 14' }], drop: [] }))
  it('"Somewhere else" keeps the skill without a job', () =>
    expect(placeChange('Gusto', undefined, null)).toEqual({ type: 'answer', skill: 'Gusto', have: true, jobs: [], drop: [] }))
})

test('the list groups by job, then no job, then the ones not asked about', () => {
  const outside: Fact = { company: 'Food bank', title: '', outside: true, did: '' }
  const list = toldUs([yes('QuickBooks', { ...PINE, did: 'Billed 40 clients' }, outside), yes('Salesforce'), no('SAP')], jobButtons([PINE]))
  expect(list.groups.map((g) => [g.label, names(g.facts)])).toEqual([
    ['Harbor & Pine', ['QuickBooks']], ['Food bank (outside a job)', ['QuickBooks']], ['No job given', ['Salesforce']],
  ])
  expect(list.notAsking).toEqual(['SAP'])
  const twice = jobButtons([PINE, { ...PINE, title: 'Office Assistant' }])
  expect(toldUs([yes('Gusto', { ...PINE, did: '' })], twice).groups[0].label).toBe('Harbor & Pine, Office Manager')
})
