import { describe, expect, it, test } from 'vitest'
import type { TailoredResume } from '../types'
import type { Answer, Fact } from './experience'
import { choices, isCredential, keepable, lastFrom, pickFacts, splitGaps } from './facts'

const RESUME = 'Dana Reyes\nOffice Manager, Harbor &\nPine\nReceptionist, Lakeside Dental'
const PINE = { company: 'Harbor & Pine', title: 'Office Manager' }
const yes = (skill: string, ...jobs: Fact[]): Answer => ({ skill, have: true, jobs })
const at = (job: { company: string; title: string }, did = ''): Fact => ({ ...job, did })
const pick = (answers: Answer[], description: string, more: Partial<Parameters<typeof pickFacts>[0]> = {}) =>
  pickFacts({ answers, description, resumeText: RESUME, use: 'resume', notes: '', ...more })

const FOOD_BANK: Fact = { company: 'Food bank volunteer', title: '', outside: true, did: 'tracked donations' }
const SKILL_ONLY = 'For the skills list only, not the summary: QuickBooks.'
test.each<[string, Fact[], string, string]>([
  ['a job with a line', [at(PINE, 'ran weekly invoicing for 40 clients.')], 'At Harbor & Pine, as Office Manager, my work included QuickBooks: ran weekly invoicing for 40 clients.', 'same'],
  ['a job with no line', [at(PINE)], SKILL_ONLY, 'At Harbor & Pine, as Office Manager, my work included QuickBooks.'],
  ['no title', [at({ company: 'Harbor & Pine', title: '' }, 'did billing')], 'At Harbor & Pine, my work included QuickBooks: did billing.', 'same'],
  ['no employer', [at({ company: '', title: 'Receptionist' }, 'did billing')], 'As Receptionist, my work included QuickBooks: did billing.', 'same'],
  ['a job this resume leaves out', [at({ company: 'Brightline', title: 'Clerk' }, 'closed the books')], SKILL_ONLY, 'I have experience with QuickBooks.'],
  ['no job', [], SKILL_ONLY, 'I have experience with QuickBooks.'],
  ['outside a job', [FOOD_BANK], SKILL_ONLY, 'Outside a job (Food bank volunteer), my work included QuickBooks: tracked donations.'],
])('%s', (_, jobs, resume, text) => {
  expect(pick([yes('QuickBooks', ...jobs)], 'QuickBooks needed')).toEqual({ notes: resume, skills: ['QuickBooks'] })
  expect(pick([yes('QuickBooks', ...jobs)], 'QuickBooks needed', { use: 'text' }).notes).toBe(text === 'same' ? resume : text)
})

test.each(['resume', 'text'] as const)('a certificate reads as something they have: %s', (use) =>
  expect(pick([yes('Notary license')], 'Notary license a plus', { use }).notes).toBe('I have Notary license.'))

describe('which facts go', () => {
  it('sends nothing for an everyday word', () => {
    expect(pick([yes('Word'), yes('Teams')], 'You will spread the word and work across teams.').skills).toEqual([])
    expect(pick([yes('Excel')], 'Excel at customer service.').skills).toEqual([])
    expect(pick([yes('Microsoft Word')], 'Strong Word skills').skills).toEqual(['Microsoft Word'])
    expect(pick([yes('Word')], 'Strong Microsoft Word skills').skills).toEqual(['Word'])
  })
  it('takes a short employer name only as a whole word', () =>
    expect(pick([yes('QuickBooks', at({ company: 'EY', title: 'Office Manager' }, 'closed the books'))], 'QuickBooks', { resumeText: 'Office Manager, Lakeside Dental. They promoted me.' }).notes).toBe(SKILL_ONLY))
  it('finds a job whose title they edited, or whose apostrophe differs', () => {
    const edited = { company: 'Harbor & Pine', title: 'Office Manager and Bookkeeper' }
    const last = { experience: [edited] } as TailoredResume
    expect(pick([yes('QuickBooks', at(edited, 'did billing'))], 'QuickBooks', { last }).notes).toContain('At Harbor & Pine, as Office Manager and Bookkeeper')
    expect(pick([yes('QuickBooks', at({ company: "Macy's", title: '' }, 'did billing'))], 'QuickBooks', { resumeText: 'Clerk, Macy’s' }).notes).toContain("At Macy's")
  })
  it('leaves out a job that was only on the file they replaced', () => {
    const old = { company: 'Brightline', title: 'Clerk' }
    const last = { experience: [old], source: { uploadedAt: 'May' } } as unknown as TailoredResume
    const notes = (uploadedAt: string) => pick([yes('QuickBooks', at(old, 'did billing'))], 'QuickBooks', { last: lastFrom(last, uploadedAt) }).notes
    expect([notes('May').includes('At Brightline'), notes('June')]).toEqual([true, SKILL_ONLY])
  })
  it('never sends a No', () => expect(pick([{ skill: 'SAP', have: false, jobs: [] }], 'SAP needed', { notes: 'Hi' })).toEqual({ notes: 'Hi', skills: [] }))
  it('sends 10 at most: must-haves, then facts with a job, then bare names', () => {
    const extra = Array.from({ length: 11 }, (_, i) => `Tool${i}`)
    const answers = [...extra.map((s) => yes(s)), yes('Gusto'), yes('Xero', at(PINE, 'closed the books'))]
    const { skills } = pick(answers, `Gusto required. Preferred: ${extra.join(', ')}, Xero`)
    expect(skills).toHaveLength(10)
    expect(skills.slice(0, 3)).toEqual(['Gusto', 'Xero', 'Tool0'])
  })
  it('keeps typed notes whole and drops facts when there is no room', () => {
    const notes = 'x'.repeat(9_990)
    expect(pick([yes('QuickBooks')], 'QuickBooks', { notes })).toEqual({ notes, skills: [] })
    expect(pick([yes('QuickBooks')], 'QuickBooks', { notes: 'x'.repeat(10_500) }).notes).toHaveLength(10_500)
  })
  it('drops the least useful fact first when only some fit', () =>
    expect(pick([yes('Xero'), yes('Gusto')], 'Gusto. Preferred: Xero', { notes: 'x'.repeat(9_930) }).skills).toEqual(['Gusto']))
  it("sends one the posting words differently when it was missing from this resume, and puts it first", () => {
    const last = { atsGaps: ['Briefing senior leadership', 'Tableau or Power BI'] } as TailoredResume
    expect(pick([yes('Gusto'), yes('Briefing senior leadership'), yes('Power BI')], 'Gusto. Present to executives', { last }).skills)
      .toEqual(['Briefing senior leadership', 'Power BI', 'Gusto'])
  })
  it('writes the saved spelling', () => expect(pick([yes('Gusto', at(PINE, 'moved payroll to gusto'))], 'payroll in Gusto').notes).toContain('my work included Gusto: moved'))
})

test.each([
  ['Tableau or Power BI', ['Tableau', 'Power BI']],
  ['Asana, Trello, or Monday.com', ['Asana', 'Trello', 'Monday.com']],
  ['SAP or Oracle experience', ['SAP', 'Oracle']],
  ['QuickBooks or similar', ['QuickBooks']],
  ['QuickBooks', ['QuickBooks']],
  ['Salesforce, HubSpot, or similar CRM', ['Salesforce', 'HubSpot']],
  ['Tableau, Power BI, or a similar tool', ['Tableau', 'Power BI']],
  ['PL/SQL', ['PL/SQL']],
  ['CI/CD', ['CI/CD']],
  ['written or verbal reports', ['written or verbal reports']],
])('%s offers %j', (gap, want) => expect(choices(gap)).toEqual(want))

test.each([['Notary license', true], ['PMP certification', true], ["Bachelor's degree", true], ['Office administration', false], ['Master scheduling', false], ['Certified Medical Assistant', true], ['Provider credentialing', false], ['Certified payroll', false], ['Software licensing', false]])(
  '%s is a credential: %s', (skill, is) => expect(isCredential(skill)).toBe(is))
test.each([['QuickBooks', true], ['Month-end close', true], ['Year-end reporting', true], ['3+ years of Excel', false], ['Two years of payroll', false], ['x'.repeat(81), false]])('%s can be kept: %s', (skill, is) => expect(keepable(skill)).toBe(is))

describe('splitGaps', () => {
  it('shows each unmet requirement once, apart from the keywords', () => {
    const gaps = ['Kubernetes', 'Go', 'Kubernetes (required)', 'Requires 4yr, candidate ~2.5yr']
    expect(splitGaps(gaps, ['Kubernetes (required)', 'Requires 4yr, candidate ~2.5yr'])).toEqual({
      requirements: ['Kubernetes (required)', 'Requires 4yr, candidate ~2.5yr'],
      keywords: ['Go'],
    })
  })

  it('keeps a result saved before requirements were recorded as one keyword list', () => {
    expect(splitGaps(['Go', 'RN license'])).toEqual({ requirements: [], keywords: ['Go', 'RN license'] })
  })

  it('drops a requirement an edit filled', () => {
    expect(splitGaps(['Go'], ['RN license'])).toEqual({ requirements: [], keywords: ['Go'] })
  })
})
