import { describe, expect, test } from 'vitest'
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

  test('names at most three items', () => {
    const job = { title: 'Engineer', company: 'Acme', description: 'You know AWS, GCP, Terraform, Docker and Kubernetes.' }
    expect(letterGaps(fullResume, job).gaps).toHaveLength(3)
  })

  test('a term the supplemental context covers is not a gap', () => {
    expect(letterGaps(fullResume, nurseJob, 'ACLS certified since 2024').gaps).not.toContain('ACLS')
  })
})
