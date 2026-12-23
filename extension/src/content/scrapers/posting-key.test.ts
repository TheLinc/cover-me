import { expect, test } from 'vitest'
import { postingKey } from './posting-key'

const same = (a: string, b: string) => expect(postingKey(a)).toBe(postingKey(b))
const different = (a: string, b: string) => expect(postingKey(a)).not.toBe(postingKey(b))

test.each([
  ['a LinkedIn search and the job page', 'https://www.linkedin.com/jobs/search/?currentJobId=4100000001&keywords=office', 'https://www.linkedin.com/jobs/view/4100000001/?trk=public_jobs'],
  ['a LinkedIn job page with its title in the address', 'https://ca.linkedin.com/jobs/view/office-manager-at-harbor-pine-4100000001', 'https://www.linkedin.com/jobs/view/4100000001'],
  ['a LinkedIn job page left with an older search job in its query', 'https://www.linkedin.com/jobs/view/4100000001/?currentJobId=4100000002', 'https://www.linkedin.com/jobs/view/4100000001/'],
  ['an Indeed search and the job page', 'https://www.indeed.com/jobs?q=welder&vjk=0a1b2c3d4e5f6071', 'https://ca.indeed.com/viewjob?jk=0a1b2c3d4e5f6071&from=serp'],
  ['an Indeed job page left with an older search job in its query', 'https://www.indeed.com/viewjob?jk=a1&vjk=b2', 'https://www.indeed.com/viewjob?jk=a1'],
  ['a Workable posting and its form', 'https://apply.workable.com/harborpine/j/0A1B2C3D4E/', 'https://apply.workable.com/harborpine/j/0A1B2C3D4E/apply/'],
  ['a posting and its form, in capitals', 'https://careers.example/Jobs/1', 'https://careers.example/Jobs/1/Apply'],
  ['an Ashby posting and its form', 'https://jobs.ashbyhq.com/quo/1', 'https://jobs.ashbyhq.com/quo/1/application?utm_source=LinkedIn'],
  ['a Lever posting and its form, with its source', 'https://jobs.lever.co/quo/1', 'https://jobs.lever.co/quo/1/apply?lever-origin=applied&lever-source%5B%5D=Indeed'],
  ['a Greenhouse posting with its source', 'https://boards.greenhouse.io/quo/jobs/1', 'https://boards.greenhouse.io/quo/jobs/1?gh_src=abc123#app'],
  ['a Workday posting with its source', 'https://quo.wd5.myworkdayjobs.com/en-US/Careers/job/Portland/Clerk_R1', 'https://quo.wd5.myworkdayjobs.com/en-US/Careers/job/Portland/Clerk_R1?source=JobBoard'],
])('%s are one posting', (_, a, b) => same(a, b))

test.each([
  ['two LinkedIn search results', 'https://www.linkedin.com/jobs/search/?currentJobId=1', 'https://www.linkedin.com/jobs/search/?currentJobId=2'],
  ['two Indeed jobs', 'https://www.indeed.com/viewjob?jk=a1', 'https://www.indeed.com/viewjob?jk=b2'],
  ['two jobs open in one Indeed search', 'https://www.indeed.com/jobs?q=welder&vjk=a1', 'https://www.indeed.com/jobs?q=welder&vjk=b2'],
  ['two jobs told apart by an unknown parameter', 'https://careers.example/apply?id=1', 'https://careers.example/apply?id=2'],
  ['two jobs on a company page told apart by gh_jid', 'https://quo.example/jobs?gh_jid=1&gh_src=x', 'https://quo.example/jobs?gh_jid=2&gh_src=x'],
  ['a source parameter off Workday', 'https://careers.example/job?source=1', 'https://careers.example/job?source=2'],
  ['two jobs in the hash', 'https://careers.example/#/jobs/1', 'https://careers.example/#/jobs/2'],
  ['two jobs named in the hash', 'https://studio.example/careers#office-manager', 'https://studio.example/careers#app-developer'],
  ['two sites', 'https://a.example/jobs/1', 'https://b.example/jobs/1'],
  ['a LinkedIn job and an Indeed job with one ID', 'https://www.linkedin.com/jobs/view/123', 'https://www.indeed.com/viewjob?jk=123'],
  ['a site whose name only ends like LinkedIn', 'https://notlinkedin.com/jobs/view/1', 'https://www.linkedin.com/jobs/view/1'],
])('%s are different postings', (_, a, b) => different(a, b))

test('an address that is not a URL is its own key', () => {
  expect(postingKey('not a url')).toBe('not a url')
})
