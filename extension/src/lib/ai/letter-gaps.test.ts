import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseHTML } from 'linkedom'
import { describe, expect, test } from 'vitest'
import { FIXTURE_CASES, fixtureUrl } from '../../content/scrapers/fixtures/cases.ts'
import { scrapeHtml } from '../../content/scrapers/page.ts'
import { letterGaps } from './letter-gaps'

const nurseJob = {
  title: 'ICU Registered Nurse',
  company: 'Cascade Health',
  description: 'Cascade Health serves the greater Spokane region of Washington.\nRequirements:\n- Current BLS and ACLS certification\n- Two years of experience charting in Epic',
}
const shortResume = 'Registered nurse on a med-surg unit. BLS certified. Charted in Epic for two years.'
const fullResume = `${shortResume} ${'Cared for patients through each shift on a busy unit. '.repeat(30)}`

describe('letterGaps', () => {
  test('a resume under 250 words is thin', () => {
    expect(letterGaps(shortResume, nurseJob).thinResume).toBe(true)
    expect(letterGaps(fullResume, nurseJob).thinResume).toBe(false)
  })

  test('names a certification the posting asks for and the resume lacks', () => {
    expect(letterGaps(fullResume, nurseJob).gaps[0]).toBe('ACLS')
  })

  test('never names the company, a job title word or a state', () => {
    const { gaps } = letterGaps(fullResume, { ...nurseJob, description: `Join the ICU team at Cascade Health in Washington. ${nurseJob.description}` })
    expect(gaps).toContain('ACLS')
    for (const word of ['Cascade', 'Health', 'ICU', 'Registered', 'Nurse', 'Washington']) expect(gaps).not.toContain(word)
  })

  test('a name the posting splits into words comes back whole', () => {
    const job = { title: 'Development Manager', company: 'Harbor Arts', description: 'Requirements:\nYou will run donor records in Raiser\'s Edge.\nA Lean Six Sigma Green Belt is a plus.\nYou will own CI/CD.' }
    expect(letterGaps(fullResume, job).gaps).toEqual(['CI/CD', "Raiser's Edge", 'Lean Six Sigma Green Belt'])
    expect(letterGaps(fullResume, { ...job, description: 'Pages must meet WCAG 2.1 AA.' }).gaps).toEqual(['WCAG 2.1 AA'])
  })

  test('skips pay, durations, dates and employer descriptors', () => {
    const job = { title: 'Analyst', company: 'Beacon', description: 'Requirements:\nWe are a B2B SaaS company paying 60K to 70K with a 401k and a 12-week onboarding.\nReviews happen every Tuesday in May at our level II site.\nYou know Tableau.' }
    expect(letterGaps(fullResume, job).gaps).toEqual(['Tableau'])
  })

  test('keeps IV but skips a level or phase numeral', () => {
    const job = { title: 'LPN', company: 'Mercy', description: 'Our level II trauma center opened phase III last year.\nYou hold an IV certification.' }
    expect(letterGaps(fullResume, job).gaps).toEqual(['IV'])
  })

  test('skips words an all-caps heading or a shouted line puts in capitals', () => {
    const job = { title: 'Nurse', company: 'Mercy', description: 'MINIMUM QUALIFICATIONS\n- Current CCRN\nApply online. NO PHONE CALLS OR AGENCIES PLEASE.' }
    expect(letterGaps(fullResume, job).gaps).toEqual(['CCRN'])
  })

  test('skips title initials, benefits and shift times', () => {
    const job = { title: 'Senior .NET Developer, Registered Nurse Liaison', company: 'Mercy', description: 'Requirements:\nAs our RN liaison you will keep our NET services up.\nWe offer PTO and a 401k. Mercy is an EOE and EEO employer.\nWork 3rd shift, 7pm-7am, using Kubernetes.' }
    expect(letterGaps(fullResume, job).gaps).toEqual(['Kubernetes'])
  })

  test('keeps list items on separate lines apart and acronyms side by side apart', () => {
    const job = { title: 'Nurse', company: 'Mercy', description: 'Certifications required:\nTNCC\nCCRN\nYou chart in Cerner.\nCertifications: BLS PALS' }
    expect(letterGaps(fullResume, job).gaps).toEqual(['TNCC', 'CCRN', 'PALS'])
  })

  test('names the whole item when the resume has part of it, and keeps a standard\'s number', () => {
    const job = { title: 'Sous Chef', company: 'Vine', description: 'Requirements:\nTrack food cost in QuickBooks Online.\nServSafe Manager certification and ISO 22000 audits.' }
    expect(letterGaps('Line cook. ServSafe Food Handler. QuickBooks.', job).gaps).toEqual(['QuickBooks Online', 'ServSafe Manager', 'ISO 22000'])
  })

  test('names only what the posting requires, not what it mentions', () => {
    const job = { title: 'Senior Accountant', company: 'Arcadia', description: 'Arcadia is preparing for an IPO.\nYou will work in NetSuite.\n\nRequirements:\nCPA\nSOX testing' }
    expect(letterGaps(fullResume, job).gaps).toEqual(['CPA', 'SOX'])
  })

  test('keeps a product name that starts with a place word', () => {
    const job = { title: 'SRE', company: 'Acme', description: 'Requirements:\nYou will monitor services with New Relic in West Texas.' }
    expect(letterGaps(fullResume, job).gaps).toEqual(['New Relic'])
  })

  test('skips boilerplate, perks, pay and provinces', () => {
    const job = {
      title: 'Analyst',
      company: 'Acme',
      description: 'Requirements:\nPay is 3,850 USD or 4,300 CAD with an RRSP match and WFH Fridays.\nShifts run 30a-1900p in Ontario. Submit your Resume online.\nAcme is an Equal Opportunity Employer and welcomes every Veteran.\nYou know Tableau.\nBENEFITS',
    }
    expect(letterGaps(fullResume, job).gaps).toEqual(['Tableau'])
  })

  test.each(FIXTURE_CASES)('names no boilerplate on the saved $board posting', ({ board }) => {
    const html = readFileSync(join(__dirname, '../../content/scrapers/fixtures', `${board}.html`), 'utf8')
    const job = scrapeHtml(parseHTML, fixtureUrl(html), html)
    const noise = ['USD', 'GBP', 'CAD', 'BENEFITS', '30a-1900p', 'Resume', 'WFH', 'Privacy Notice', 'We', 'Equal Opportunity Employer', 'Veteran', 'U.S', 'B.S', 'Walmart+', 'Sohl-Dickstein']
    for (const gap of letterGaps(fullResume, job).gaps) expect(noise).not.toContain(gap)
  })

  test('never names a longer form of the company name', () => {
    const job = { title: 'Engineer', company: 'Walmart', description: 'Requirements:\nJoin Walmart Global Tech and our Walmart+ team to build on EC2.' }
    expect(letterGaps(fullResume, job).gaps).toEqual(['EC2'])
  })

  test('skips dotted abbreviations and ranks hyphenated names with plain words', () => {
    const job = { title: 'Nurse', company: 'Mercy', description: 'Requires a B.S. in nursing and U.S. work authorization. Train with Sohl-Dickstein on Git-based charts. You hold ACLS.' }
    expect(letterGaps(fullResume, job).gaps).toEqual(['ACLS', 'Sohl-Dickstein', 'Git-based'])
  })

  test('names at most three items', () => {
    const job = { title: 'Engineer', company: 'Acme', description: 'Requirements:\nYou know AWS, GCP, Terraform, Docker and Kubernetes.' }
    expect(letterGaps(fullResume, job).gaps).toHaveLength(3)
  })

  test('a term the supplemental context covers is not a gap', () => {
    expect(letterGaps(fullResume, nurseJob, 'ACLS certified since 2024').gaps).not.toContain('ACLS')
  })
})
