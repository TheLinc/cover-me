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
    const job = { title: 'Development Manager', company: 'Harbor Arts', description: 'You will run donor records in Raiser\'s Edge.\nA Lean Six Sigma Green Belt is a plus.\nYou will own CI/CD.' }
    expect(letterGaps(fullResume, job).gaps).toEqual(['CI/CD', "Raiser's Edge", 'Lean Six Sigma Green Belt'])
    expect(letterGaps(fullResume, { ...job, description: 'Pages must meet WCAG 2.1 AA.' }).gaps).toEqual(['WCAG 2.1 AA'])
  })

  test('skips pay, durations, dates and employer descriptors', () => {
    const job = { title: 'Analyst', company: 'Beacon', description: 'We are a B2B SaaS company paying 60K to 70K with a 401k and a 12-week onboarding.\nReviews happen every Tuesday in May at our level II site.\nYou know Tableau.' }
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
    const job = { title: 'Senior .NET Developer, Registered Nurse Liaison', company: 'Mercy', description: 'As our RN liaison you will keep our NET services up.\nWe offer PTO and a 401k. Mercy is an EOE and EEO employer.\nWork 3rd shift, 7pm-7am, using Kubernetes.' }
    expect(letterGaps(fullResume, job).gaps).toEqual(['Kubernetes'])
  })

  test('keeps list items on separate lines apart and acronyms side by side apart', () => {
    const job = { title: 'Nurse', company: 'Mercy', description: 'Certifications required:\nTNCC\nCCRN\nYou chart in Cerner.\nCertifications: BLS PALS' }
    expect(letterGaps(fullResume, job).gaps).toEqual(['TNCC', 'CCRN', 'PALS'])
  })

  test('names the whole item when the resume has part of it, and keeps a standard\'s number', () => {
    const job = { title: 'Sous Chef', company: 'Vine', description: 'Track food cost in QuickBooks Online.\nRequirements: ServSafe Manager certification and ISO 22000 audits.' }
    expect(letterGaps('Line cook. ServSafe Food Handler. QuickBooks.', job).gaps).toEqual(['ServSafe Manager', 'ISO 22000', 'QuickBooks Online'])
  })

  test('ranks what the posting requires ahead of what it mentions', () => {
    const job = { title: 'Senior Accountant', company: 'Arcadia', description: 'Arcadia is preparing for an IPO.\nYou will work in NetSuite.\n\nRequirements:\nCPA\nSOX testing' }
    expect(letterGaps(fullResume, job).gaps).toEqual(['CPA', 'SOX', 'IPO'])
  })

  test('keeps a product name that starts with a place word', () => {
    const job = { title: 'SRE', company: 'Acme', description: 'You will monitor services with New Relic in West Texas.' }
    expect(letterGaps(fullResume, job).gaps).toEqual(['New Relic'])
  })

  test('skips boilerplate, perks, pay and provinces', () => {
    const job = {
      title: 'Analyst',
      company: 'Acme',
      description: 'BENEFITS\nPay is 3,850 USD or 4,300 CAD with an RRSP match and WFH Fridays.\nShifts run 30a-1900p in Ontario. Submit your Resume online.\nAcme is an Equal Opportunity Employer and welcomes every Veteran.\nYou know Tableau.',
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
    const job = { title: 'Engineer', company: 'Walmart', description: 'Join Walmart Global Tech and our Walmart+ team to build on EC2.' }
    expect(letterGaps(fullResume, job).gaps).toEqual(['EC2'])
  })

  test('skips dotted abbreviations and ranks hyphenated names with plain words', () => {
    const job = { title: 'Nurse', company: 'Mercy', description: 'Requires a B.S. in nursing and U.S. work authorization. Train with Sohl-Dickstein on Git-based charts. You hold ACLS.' }
    expect(letterGaps(fullResume, job).gaps).toEqual(['ACLS', 'Sohl-Dickstein', 'Git-based'])
  })

  test('names at most three items', () => {
    const job = { title: 'Engineer', company: 'Acme', description: 'You know AWS, GCP, Terraform, Docker and Kubernetes.' }
    expect(letterGaps(fullResume, job).gaps).toHaveLength(3)
  })

  test('a term the supplemental context covers is not a gap', () => {
    expect(letterGaps(fullResume, nurseJob, 'ACLS certified since 2024').gaps).not.toContain('ACLS')
  })

  describe('a posting that takes either of two things (#577)', () => {
    const gapsFor = (resume: string, description: string) => letterGaps(resume, { title: 'Operations Coordinator', company: 'Harbor & Pine', description }).gaps

    test('neither choice is a gap when the resume has the other one', () => {
      const posting = 'Build KPI reports in Excel\n- Experience with an ERP system (NetSuite preferred)\n- Advanced Excel: pivot tables, VLOOKUP or XLOOKUP'
      expect(gapsFor('Skills: NetSuite, Excel (pivot tables, VLOOKUP), QuickBooks, Google Workspace, Asana', posting)).toEqual(['KPI'])
    })

    test.each([
      ['and/or', 'You keep records in HubSpot and/or Salesforce.', 'HubSpot'],
      ['a list ending in or', 'Experience with NetSuite, SAP or Oracle.', 'NetSuite'],
      ['a list with a comma before or', 'Experience with NetSuite, SAP, or Oracle.', 'SAP'],
      ['a chain of or', 'Experience with NetSuite or SAP or Oracle.', 'Oracle'],
      ['names of two words', 'You run reports in Google Analytics or Adobe Analytics.', 'Google Analytics'],
      ['a second noun', 'You have Epic experience or experience with Cerner.', 'Epic'],
      ['a choice after a level', '- Strong Excel or Google Sheets skills', 'Excel'],
      ['a name that starts with a dot', 'You build services in .NET or Java.', 'Java'],
      ['a category without a noun after it', '- CRM experience (HubSpot preferred)', 'HubSpot'],
      ['a chain of or that opens the line', '- NetSuite or SAP or Oracle', 'Oracle'],
      ['a list after such as', 'You code in a language such as Java, Python or Kotlin.', 'Java'],
      ['two names that start with the same word', '- Microsoft Excel or Microsoft Access', 'Excel'],
      ['a list that ends in or similar', '- Experience with NetSuite, SAP, or similar', 'SAP'],
      ['a numbered standard', '- OSHA 10 or NCCER certification', 'OSHA 10'],
      ['a list of examples after a category', '- Experience with an ERP system (SAP, Oracle, or NetSuite)', 'NetSuite'],
      ['a certified choice', '- BLS or ACLS', 'BLS Certified'],
      ['a choice the resume spells another way', '- JavaScript or TypeScript', 'Javascript'],
      ['a category that comes right after a verb elsewhere', '- Maintain ERP records\n- Experience with an ERP system (NetSuite preferred)', 'NetSuite'],
      ['a category after an adjective', '- Prior ERP experience (NetSuite preferred)', 'NetSuite'],
      ['an example that is a plus', '- Experience with an ERP system (NetSuite a plus)', 'NetSuite'],
      ['two names for one category', '- Experience with EMR/EHR systems (Epic preferred)', 'Epic'],
      ['a choice after a verb', '- Use HubSpot or Salesforce to track leads', 'HubSpot'],
      ['the full name of Excel', '- Microsoft Excel or Google Sheets', 'Excel'],
      ['a list of examples', 'You have used an ERP (e.g., SAP, Oracle, NetSuite).', 'NetSuite'],
      ['a category named again on another line', 'Keep our ERP data clean.\n- Experience with an ERP system (NetSuite preferred)', 'NetSuite'],
      ['a choice before a note in parentheses', 'You know NetSuite (preferred) or SAP.', 'NetSuite'],
    ])('reads %s as a choice', (_, posting, has) => {
      expect(gapsFor(`Skills: ${has}`, posting)).toEqual([])
    })

    test.each([
      ['neither choice is on the resume', 'You know HubSpot or Salesforce.', 'Excel', ['HubSpot', 'Salesforce']],
      ['the resume has something else from the line', 'You know Excel, plus HubSpot or Salesforce.', 'Excel', ['HubSpot', 'Salesforce']],
      ['the posting joins two things with a slash', '- BLS/ACLS certification', 'BLS', ['ACLS']],
      ['the line has a second choice', 'You use Excel or Sheets to build reports in HubSpot or Salesforce.', 'Excel', ['HubSpot', 'Salesforce']],
      ['the example belongs to another tool', 'You know Tableau, and an ERP system (NetSuite preferred).', 'NetSuite', ['Tableau']],
      ['the parentheses ask for more', 'You hold ACLS (BLS also required).', 'BLS', ['ACLS']],
      ['the parentheses name who issues it', 'You hold ACLS (AHA) certification.', 'BLS (AHA)', ['ACLS']],
      ['the parentheses name what it works with', 'You know Terraform (AWS).', 'AWS', ['Terraform']],
      ['another line asks for it alone', '- BLS or ACLS on hire\n- ACLS required within 6 months', 'BLS', ['ACLS']],
      ['the other choice is only an everyday word on the resume', 'A certificate in IT or Accounting.', 'made it last', ['Accounting']],
      ['a count says or more', 'You used Excel in two or more ERP rollouts.', 'Excel', ['ERP']],
      ['the other choice is a common noun', 'Experience in SEO or marketing with HubSpot.', 'SEO', ['HubSpot']],
      ['the other choice is an equivalent', '- BSN or equivalent with ACLS', 'BSN', ['ACLS']],
      ['the parentheses prefer another credential', '- Active RN license (BSN preferred)', 'BSN', ['RN']],
      ['the parentheses name places', '- CPA designation (Ontario or Alberta)', 'Toronto, Ontario', ['CPA']],
      ['a skills list ends in a choice', '- Advanced Excel, SQL, Tableau or Looker', 'Excel', ['SQL', 'Tableau', 'Looker']],
      ['the next sentence asks for it alone', 'BLS or ACLS on hire. ACLS is required within 6 months.', 'BLS', ['ACLS']],
      ['a product is named before its category', '- Experience with HubSpot CRM (Salesforce preferred)', 'Salesforce', ['HubSpot CRM']],
      ['the parentheses add a skill to the category', '- Experience with an ERP system (Excel also required)', 'Excel', ['ERP']],
      ['the parentheses add a skill to a product', '- Hands-on with the Snowflake platform (SQL required)', 'SQL', ['Snowflake']],
      ['a degree comes before the choice', "- Bachelor's degree in Accounting, CPA or CMA", "Bachelor's degree in Accounting", ['CPA', 'CMA']],
      ['a licence comes before the choice', '- Must have an active RN license, TNCC, ACLS or PALS', 'RN', ['TNCC', 'ACLS', 'PALS']],
      ['the same line asks for it again', '- BLS or ACLS on hire, ACLS required within 6 months', 'BLS', ['ACLS']],
      ['the parentheses ask for it again', '- BLS or ACLS on hire (ACLS required within 6 months)', 'BLS', ['ACLS']],
      ['the first choice is lowercase', '- Experience in accounting or QuickBooks', 'Excel\nWork Experience', ['QuickBooks']],
      ['the first choice is any experience', '- Work experience or ACLS', 'Excel\nWork Experience', ['ACLS']],
      ['the first choice is a trait', '- Strong communication or Salesforce skills', 'Strong team player', ['Salesforce']],
      ['the parentheses spell out the acronym', 'Knowledge of CMS (Centers for Medicare & Medicaid Services) billing rules', 'Medicare, Centers, Medicaid Services', ['CMS']],
      ['the examples are joined by and', '- Office applications (such as Excel, Word, and PowerPoint)', 'Excel', ['PowerPoint', 'Word']],
      ['the resume has another number of the standard', '- NCCER or OSHA 30 certification required', 'OSHA 10', ['NCCER']],
      ['the resume has the subject but not the degree', "- Bachelor's degree in Accounting or CPA required", 'Accounting Clerk', ['CPA']],
      ['the list ends in a willingness to learn', '- Experience with Python, Kubernetes, Terraform or a willingness to learn', 'Python', ['Kubernetes', 'Terraform']],
      ['the list ends in or higher', '- Proficiency in Excel, Salesforce, BA or higher', 'Excel', ['BA', 'Salesforce']],
      ['the examples hold a slash pair', '- Certifications (e.g., BLS/ACLS) required', 'BLS', ['ACLS']],
      ['the resume has another product of that vendor', '- Experience with Google or Facebook Ads', 'Google Workspace', ['Facebook Ads']],
      ['the resume has the degree letters in a product name', '- MS or PhD required', 'MS Office', ['PhD']],
      ['the resume only has the state', '- CPA or CA required', 'Excel\nFresno, CA 93701', ['CPA']],
      ['the category is also part of a product name', '- Build dashboards in Power BI\n- Experience with BI tools (Tableau preferred)', 'Tableau', ['Power BI']],
      ['the first choice is any training', '- Training or experience with Salesforce', 'Excel\nTRAINING\nTraining', ['Salesforce']],
      ['the other choice is equivalent experience', '- CPA or equivalent experience with IFRS', 'CPA', ['IFRS']],
      ['the list names another kind of tool', '- Experience with Microsoft Excel, SAP, or other ERP systems', 'Microsoft Excel', ['SAP', 'ERP']],
      ['the resume only has the category', 'Advanced Excel (XLOOKUP).', 'Excel', ['XLOOKUP']],
      ['the names share a word', 'You run reports in Google Analytics or Adobe Analytics.', 'Google Sheets, Analytics', ['Adobe']],
      ['the resume has the word but not the name', 'You write Go or Rust.', 'You can go anywhere', ['Rust']],
    ])('keeps a gap when %s', (_, posting, has, gaps) => {
      expect(gapsFor(`Skills: ${has}`, posting)).toEqual(gaps)
    })
  })
})
