import { describe, expect, it } from 'vitest'
import type { JobData } from '../../types'
import { postingFacts as read } from './PostingCard'

const job = (more: Partial<JobData> = {}): JobData => ({
  title: 'Marketing Manager',
  company: 'Harbor & Pine',
  description: 'Plan campaigns and report on results.',
  url: 'https://jobs.example.com/1',
  ...more,
})
const now = new Date('2026-12-17T12:00:00Z')
const postingFacts = (j: JobData, at: Date) => {
  const { pay, facts } = read(j, at)
  return [...(pay ? [pay] : []), ...facts.map((f) => f.text)]
}
const withPay = { salary: { min: 70000, max: 85000, currency: 'USD', unit: 'YEAR' } }

describe('postingFacts (#541)', () => {
  it('shows a yearly pay range', () => {
    expect(postingFacts(job(withPay), now)).toEqual(['$70,000 to $85,000 a year'])
  })

  it('shows an hourly rate with its cents', () => {
    expect(postingFacts(job({ salary: { min: 22.5, currency: 'USD', unit: 'HOUR' } }), now)).toEqual(['$22.50 an hour'])
  })

  it('says how long ago it was posted or reposted, in the page\'s words when it has them', () => {
    expect(postingFacts(job({ posted: 'Reposted 1 week ago', postedAt: '2026-09-26' }), now)).toContain('Reposted 1 week ago')
    expect(postingFacts(job({ posted: 'Posted 3 days ago' }), now)).toContain('Posted 3 days ago')
  })

  it('works out the age from the posted date', () => {
    expect(postingFacts(job({ postedAt: '2026-12-14T09:00:00Z' }), now)).toContain('Posted 3 days ago')
    expect(postingFacts(job({ postedAt: '2026-12-17' }), now)).toContain('Posted today')
    expect(postingFacts(job({ postedAt: '2026-11-26' }), now)).toContain('Posted 3 weeks ago')
    expect(postingFacts(job({ postedAt: '2026-02-27T01:45:47.316Z' }), now)).toContain('Posted 9 months ago')
    expect(postingFacts(job({ postedAt: '2024-11-01' }), now)).toContain('Posted 2 years ago')
  })

  it('shows the closing date beside the age, and says when it has passed', () => {
    expect(postingFacts(job({ ...withPay, postedAt: '2026-02-27T01:45:47.316Z', validThrough: '2027-02-05T12:00:00.000Z' }), now))
      .toEqual(['$70,000 to $85,000 a year', 'Posted 9 months ago', 'Closes Feb 5, 2027'])
    expect(postingFacts(job({ validThrough: '2026-11-11T12:00:00.000Z' }), now)).toContain('Closing date passed: Nov 11, 2026')
  })

  it('shows the applicants and the work type as the page says them', () => {
    expect(postingFacts(job({ ...withPay, applicants: 'Over 100 people clicked apply', workplace: 'remote' }), now))
      .toEqual(['$70,000 to $85,000 a year', 'Remote', 'Over 100 clicked apply'])
    expect(postingFacts(job({ applicants: 'Be among the first 25 applicants', workplace: 'onsite' }), now))
      .toEqual(['Pay not listed', 'On-site', 'Fewer than 25 applicants'])
  })

  it('reads the years of experience asked from the description', () => {
    const asked = (description: string) => postingFacts(job({ ...withPay, description }), now)[1]
    expect(asked('You have 5+ years of experience in B2B marketing.')).toBe('5+ years asked')
    expect(asked('Requirements:\n- 3-5 years of marketing experience')).toBe('3 to 5 years asked')
    expect(asked('A minimum of 4 years in a similar role.')).toBe('4+ years asked')
    expect(asked('At least 2 years managing a team; 8 years of experience preferred.')).toBe('2+ years asked')
    expect(asked('1 year of retail experience')).toBe('1 year asked')
    expect(asked('5 years experience with Salesforce')).toBe('5 years asked')
    expect(asked('Founded 25 years ago, we have grown to 40 people.')).toBeUndefined()
    expect(asked('Must be at least 18 years old.')).toBeUndefined()
    expect(asked('Applicants must be a minimum of 21 years of age.')).toBeUndefined()
    expect(asked('We have over 20 years of experience serving clients.')).toBeUndefined()
    expect(asked("We've brought 30 years of experience to retail.")).toBeUndefined()
    expect(asked('Founded 30 years ago with deep experience in retail.')).toBeUndefined()
    expect(asked('Applicants must be at least 18 years or older.')).toBeUndefined()
    expect(asked('Be at least 18 years-old')).toBeUndefined()
    expect(asked('Must be at least 18 years.')).toBeUndefined()
    expect(asked('at least 2 years of college coursework')).toBeUndefined()
  })

  it('reads a posted date with no time as the reader\'s own calendar day', () => {
    expect(postingFacts(job({ postedAt: '2026-12-17' }), new Date(2026, 11, 17, 21, 0))).toContain('Posted today')
    expect(postingFacts(job({ postedAt: '2026-12-16' }), new Date(2026, 11, 17, 0, 30))).toContain('Posted 1 day ago')
  })

  it('keeps a closing date given as a day open until that day ends, wherever the reader is', () => {
    const lateOnTheDay = new Date(2026, 11, 31, 17, 0)
    expect(postingFacts(job({ validThrough: '2026-12-31' }), lateOnTheDay)).toContain('Closes Dec 31, 2026')
    expect(postingFacts(job({ validThrough: '2026-12-30' }), lateOnTheDay)).toContain('Closing date passed: Dec 30, 2026')
  })

  it('says "up to" for a top of range alone, and shows no currency sign the page didn\'t give', () => {
    expect(postingFacts(job({ salary: { max: 85000, currency: 'USD', unit: 'YEAR' } }), now)).toEqual(['Up to $85,000 a year'])
    expect(postingFacts(job({ salary: { min: 40000, max: 50000, unit: 'YEAR' } }), now)).toEqual(['40,000 to 50,000 a year'])
  })

  it('marks a closing date that has passed, so the card can flag it', () => {
    expect(read(job({ validThrough: '2026-11-11T12:00:00.000Z' }), now).facts).toEqual([{ icon: 'closes', text: 'Closing date passed: Nov 11, 2026', passed: true }])
    expect(read(job({ workplace: 'hybrid' }), now).facts).toEqual([{ icon: 'office', text: 'Hybrid' }])
  })

  it('says pay is not listed only beside other lines, and never when the description names an amount', () => {
    expect(postingFacts(job({ posted: 'Posted 2 days ago' }), now)).toEqual(['Pay not listed', 'Posted 2 days ago'])
    for (const description of ['Pay: $25 to $30 an hour.', 'Salary: 60 000 EUR', 'USD 120,000 to 150,000', '25.00 per hour', 'Compensation is competitive.']) {
      expect(postingFacts(job({ posted: 'Posted 2 days ago', description }), now)).toEqual(['Posted 2 days ago'])
    }
    expect(postingFacts(job({ posted: 'Posted 2 days ago', pay: '$120K/yr - $150K/yr' }), now)).toEqual(['$120K/yr - $150K/yr', 'Posted 2 days ago'])
    expect(postingFacts(job(), now)).toEqual([])
  })
})
