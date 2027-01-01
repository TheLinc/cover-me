import { describe, expect, test } from 'vitest'
import type { ResumeData, TailoredHistoryEntry } from '../types'
import { unclaimed, accountUpdates, capWarning, checkSavedJobs, cardKeyOf, jobMadeLine, madeBy, madeForPosting, notHeld, filterGroups, groupLocalHistory, groupsFromApplications, ownPending, answerJobs, historyDate, ownedBy, recentJobs, uploadMessage, uploadSummary, withLocalOnly, withSources, type JobGroup } from './history'

const job = (url: string, company = 'Northwind', title = 'Engineer') => ({ title, company, url, description: '' })
const resume = { name: 'Pat', phone: '', email: '', website: '', experience: [], education: [] }

describe('groupLocalHistory', () => {
  test('a letter and a resume for the same posting share one group', () => {
    const groups = groupLocalHistory(
      [{ id: 'l1', job: job('https://jobs.example/1'), letter: 'Dear…', createdAt: '2026-10-01T00:00:00Z' }],
      [{ id: 't1', job: job('https://jobs.example/1'), resume, createdAt: '2026-10-02T00:00:00Z' }],
    )
    expect(groups).toHaveLength(1)
    expect(groups[0].coverLetters.map((c) => c.id)).toEqual(['l1'])
    expect(groups[0].tailoredResumes.map((t) => t.id)).toEqual(['t1'])
    expect(groups[0].latestAt).toBe('2026-10-02T00:00:00Z')
    expect(groups[0].localCoverLetterIds).toEqual(['l1'])
    expect(groups[0].localTailoredIds).toEqual(['t1'])
  })

  test("a letter keeps the resume it came from (#401)", () => {
    const source = { filename: 'Pat.pdf', uploadedAt: '2026-09-30T00:00:00Z', fileId: 'f' }
    const [g] = groupLocalHistory([{ id: 'l1', job: job('https://jobs.example/1'), letter: 'x', createdAt: '2026-10-01T00:00:00Z', source }], [])
    expect(g.coverLetters[0].source).toEqual(source)
  })

  test("a job shows the employer's logo its newest entry was read with (#427)", () => {
    const logo = (url: string) => ({ ...job('https://jobs.example/1'), logo: url })
    const [g] = groupLocalHistory(
      [{ id: 'l1', job: logo('https://img.example/new.png'), letter: 'x', createdAt: '2026-10-03T00:00:00Z' }],
      [{ id: 't1', job: logo('https://img.example/old.png'), resume, createdAt: '2026-10-01T00:00:00Z' }, { id: 't2', job: job('https://jobs.example/1'), resume, createdAt: '2026-10-05T00:00:00Z' }],
    )
    expect(g.logo).toBe('https://img.example/new.png')
  })

  test('a job keeps the posting text and date from the first thing made for it (#546)', () => {
    const read = (description: string) => ({ ...job('https://jobs.example/1'), description })
    const [g] = groupLocalHistory(
      [{ id: 'l2', job: read('Rewritten by the employer.'), letter: 'x', createdAt: '2026-10-03T00:00:00Z' }, { id: 'l1', job: read(' '), letter: 'x', createdAt: '2026-10-01T00:00:00Z' }],
      [{ id: 't1', job: read('Runs the Portland studio.'), resume, createdAt: '2026-10-02T00:00:00Z' }],
    )
    expect(g.posting).toEqual({ text: 'Runs the Portland studio.', savedAt: '2026-10-02T00:00:00Z' })
  })

  test("a job first read from its apply page shows the posting's text once that was read, and keeps it (#670)", () => {
    const posting = 'https://apply.workable.com/harborpine/j/0A1B/'
    const read = (id: string, url: string, description: string, createdAt: string) => ({ id, job: { ...job(url), description }, letter: 'x', createdAt })
    const form = read('l1', `${posting}apply/`, 'First name. Last name.', '2026-10-01T00:00:00Z')
    const formAgain = read('l2', `${posting}apply/`, 'First name. Phone.', '2026-10-02T00:00:00Z')
    const real = read('l3', posting, 'Runs the Portland studio.', '2026-10-03T00:00:00Z')
    const edited = read('l4', posting, 'Rewritten by the employer.', '2026-10-04T00:00:00Z')
    const formLast = read('l5', `${posting}apply/`, 'First name. Email.', '2026-10-05T00:00:00Z')
    const shown = (...letters: typeof form[]) => {
      const { text, savedAt } = groupLocalHistory(letters, [])[0].posting!
      return [text, savedAt]
    }
    expect(shown(formAgain, form)).toEqual(['First name. Last name.', '2026-10-01T00:00:00Z'])
    for (const order of [[formLast, edited, real, formAgain, form], [form, formAgain, real, edited, formLast]]) {
      expect(shown(...order)).toEqual(['Runs the Portland studio.', '2026-10-03T00:00:00Z'])
    }
  })

  test('a job whose entries have no posting text has no posting (#546)', () => {
    const [g] = groupLocalHistory([{ id: 'l1', job: job('https://jobs.example/1'), letter: 'x', createdAt: '2026-10-01T00:00:00Z' }], [])
    expect(g.posting).toBeUndefined()
  })

  test.each([
    ['a Workable posting and its apply page', 'https://apply.workable.com/harborpine/j/0A1B/', 'https://apply.workable.com/harborpine/j/0A1B/apply/'],
    ['a LinkedIn search page and the job page', 'https://www.linkedin.com/jobs/search/?currentJobId=41', 'https://www.linkedin.com/jobs/view/41/'],
  ])('%s share one group (#649)', (_, posting, other) => {
    const groups = groupLocalHistory(
      [{ id: 'l1', job: job(other), letter: 'Dear…', createdAt: '2026-10-02T00:00:00Z' }],
      [{ id: 't1', job: job(posting), resume, createdAt: '2026-10-01T00:00:00Z' }],
    )
    expect(groups.map((g) => [g.localCoverLetterIds, g.localTailoredIds])).toEqual([[['l1'], ['t1']]])
  })

  test("a job read from its form and its posting shows the posting's title and link (#649)", () => {
    const [g] = groupLocalHistory(
      [{ id: 'l1', job: job('https://jobs.lever.co/quo/1/apply', 'Unknown Company', 'Submit your application'), letter: 'x', createdAt: '2026-10-02T00:00:00Z' }],
      [{ id: 't1', job: job('https://jobs.lever.co/quo/1', 'Quo', 'Engineer'), resume, createdAt: '2026-10-01T00:00:00Z' }],
    )
    expect([g.title, g.company, g.url]).toEqual(['Engineer', 'Quo', 'https://jobs.lever.co/quo/1'])
  })

  test("a posting that doesn't name its company keeps the one its form named (#649)", () => {
    const [g] = groupLocalHistory(
      [{ id: 'l1', job: job('https://jobs.lever.co/quo/1/apply', 'Quo'), letter: 'x', createdAt: '2026-10-02T00:00:00Z' }],
      [{ id: 't1', job: job('https://jobs.lever.co/quo/1', 'Unknown Company', 'Engineer'), resume, createdAt: '2026-10-01T00:00:00Z' }],
    )
    expect([g.title, g.company]).toEqual(['Engineer', 'Quo'])
  })

  test('two jobs open on one LinkedIn search page stay two groups (#649)', () => {
    const at = (id: number) => ({ id: `l${id}`, job: job(`https://www.linkedin.com/jobs/search/?currentJobId=${id}`), letter: 'x', createdAt: '2026-10-01T00:00:00Z' })
    expect(groupLocalHistory([at(41), at(42)], [])).toHaveLength(2)
  })

  test('with no URL, company and title decide the group', () => {
    const groups = groupLocalHistory(
      [{ id: 'l1', job: job(''), letter: 'x', createdAt: '2026-10-01T00:00:00Z' }],
      [{ id: 't1', job: job(''), resume, createdAt: '2026-10-01T00:00:00Z' }, { id: 't2', job: job('', 'Other'), resume, createdAt: '2026-10-01T00:00:00Z' }],
    )
    expect(groups).toHaveLength(2)
  })

  test('re-tailors stay under one job, newest first, and groups sort by latest activity', () => {
    const groups = groupLocalHistory([], [
      { id: 'old', job: job('https://a'), resume, createdAt: '2026-10-01T00:00:00Z' },
      { id: 'new', job: job('https://a'), resume, createdAt: '2026-10-03T00:00:00Z' },
      { id: 'b', job: job('https://b'), resume, createdAt: '2026-10-02T00:00:00Z' },
    ])
    expect(groups.map((g) => g.url)).toEqual(['https://a', 'https://b'])
    expect(groups[0].tailoredResumes.map((t) => t.id)).toEqual(['new', 'old'])
  })
})

describe('capWarning', () => {
  const PRO = 'Pro saves all of them to your account, including the ones already here, and you can search them on your dashboard.'

  test('nothing until a list is within reach of its cap', () => {
    expect(capWarning(44, 16)).toBeNull()
    expect(capWarning(0, 0)).toBeNull()
  })

  test('letters near the cap', () => {
    expect(capWarning(46, 0)).toBe(`You've saved 46 of 50 letters in this browser. After 50, the oldest are removed to make room. ${PRO}`)
    expect(capWarning(45, 0)).not.toBeNull()
  })

  test('letters at the cap', () => {
    expect(capWarning(50, 3)).toBe(`This browser keeps your last 50 letters, so the oldest are now being removed. ${PRO}`)
  })

  test('tailored resumes near the cap', () => {
    expect(capWarning(10, 17)).toBe(`You've saved 17 of 20 tailored resumes in this browser. After 20, the oldest are removed to make room. ${PRO}`)
  })

  test('both near their caps', () => {
    expect(capWarning(46, 18)).toBe(`You've saved 46 of 50 letters and 18 of 20 tailored resumes in this browser. Past those limits, the oldest are removed to make room. ${PRO}`)
  })

  test('one at its cap, the other near', () => {
    expect(capWarning(50, 18)).toBe(`This browser keeps your last 50 letters, so the oldest are now being removed. You've also saved 18 of 20 tailored resumes in this browser. After 20, the oldest are removed to make room. ${PRO}`)
  })

  test('both at their caps', () => {
    expect(capWarning(50, 20)).toBe(`This browser keeps your last 50 letters and 20 tailored resumes, so the oldest are now being removed. ${PRO}`)
  })
})

describe('accountUpdates', () => {
  const submitted = { letters: ['l1', 'l2', 'l3'], tailored: ['t1'] }

  test('a save: confirmed IDs are this account, failed ones are left alone, the rest belong to another account', () => {
    expect(accountUpdates(submitted, { letters: ['l1'], tailored: ['t1'], failed: ['l2'] }, 'me', false))
      .toEqual({ letters: { l1: 'me', l3: 'other' }, tailored: { t1: 'me' } })
  })

  test('a check only confirms', () => {
    expect(accountUpdates(submitted, { letters: ['l1'], tailored: [], failed: [] }, 'me', true))
      .toEqual({ letters: { l1: 'me' }, tailored: {} })
  })
})

describe('withSources', () => {
  const server = [{ key: 'app1', id: 'app1', title: 'A', company: 'Acme', url: 'https://jobs.example/a', latestAt: '2026-10-03T00:00:00Z', coverLetters: [], tailoredResumes: [] }]

  test("the account's copies take the source saved here under the same id, which has the file id (#401)", () => {
    const local = { filename: 'Pat.pdf', uploadedAt: '2026-09-30T00:00:00Z', fileId: 'f' }
    const fromServer = { filename: 'Pat.pdf', uploadedAt: '2026-09-30T00:00:00Z' }
    const [g] = withSources(
      [{ ...server[0], coverLetters: [{ id: 'l1', letter: 'x', createdAt: '2026-10-01T00:00:00Z' }], tailoredResumes: [{ id: 't1', resume: { ...resume, source: fromServer }, createdAt: '2026-10-02T00:00:00Z' }, { id: 't2', resume: { ...resume, source: fromServer }, createdAt: '2026-10-02T00:00:00Z' }] }],
      [{ id: 'l1', job: job('https://jobs.example/a'), letter: 'x', createdAt: '2026-10-01T00:00:00Z', account: 'me', source: local }],
      [{ id: 't1', job: job('https://jobs.example/a'), resume: { ...resume, source: local }, createdAt: '2026-10-02T00:00:00Z', account: 'me' }],
    )
    expect(g.coverLetters[0].source).toEqual(local)
    expect(g.tailoredResumes.map((t) => t.resume.source)).toEqual([local, fromServer])
  })

  test("an account's job first read from its apply page takes the posting's text too (#670)", () => {
    const letter = (id: string, url: string, description: string, createdAt: string) => ({ id, job: { ...job(url), description }, letter: 'x', createdAt })
    const letters = [letter('l2', 'https://jobs.example/a', 'Runs the Portland studio.', '2026-10-02T00:00:00Z'), letter('l1', 'https://jobs.example/a/apply', 'First name. Last name.', '2026-10-01T00:00:00Z')]
    const [g] = withSources([{ ...server[0], coverLetters: letters }], letters, [])
    expect(g.posting).toEqual({ text: 'Runs the Portland studio.', savedAt: '2026-10-02T00:00:00Z' })
  })

  test("an account's job takes the posting text saved here with its own letters and resumes (#546)", () => {
    const read = (description: string) => ({ ...job('https://jobs.example/a'), description })
    const made = { ...server[0], coverLetters: [{ id: 'l1', letter: 'x', createdAt: '2026-10-02T00:00:00Z' }], tailoredResumes: [{ id: 't1', resume, createdAt: '2026-10-03T00:00:00Z' }] }
    const [here, elsewhere] = withSources(
      [made, { ...server[0], key: 'app2', id: 'app2' }],
      [{ id: 'l1', job: read('First text.'), letter: 'x', createdAt: '2026-10-02T00:00:00Z' }, { id: 'l9', job: read("Another person's."), letter: 'x', createdAt: '2026-10-01T00:00:00Z', account: 'you' }],
      [{ id: 't1', job: read('Later text.'), resume, createdAt: '2026-10-03T00:00:00Z' }],
    )
    expect(here.posting).toEqual({ text: 'First text.', savedAt: '2026-10-02T00:00:00Z' })
    expect(elsewhere.posting).toBeUndefined()
  })
})

describe('withLocalOnly', () => {
  const server = [{ key: 'app1', id: 'app1', title: 'A', company: 'Acme', url: 'https://jobs.example/a', latestAt: '2026-10-03T00:00:00Z', coverLetters: [], tailoredResumes: [] }]

  test('adds local-only entries in date order, tagged, and leaves out other accounts', () => {
    const groups = withLocalOnly(
      server,
      [
        { id: 'l1', job: job('https://jobs.example/1'), letter: 'x', createdAt: '2026-10-04T00:00:00Z' },
        { id: 'l2', job: job('https://jobs.example/2'), letter: 'x', createdAt: '2026-10-01T00:00:00Z' },
        { id: 'l3', job: job('https://jobs.example/3'), letter: 'x', createdAt: '2026-10-05T00:00:00Z', account: 'other' },
        { id: 'l4', job: job('https://jobs.example/4'), letter: 'x', createdAt: '2026-10-06T00:00:00Z', account: 'me' },
        { id: 'l5', job: job('https://jobs.example/5'), letter: 'x', createdAt: '2026-10-07T00:00:00Z', saveTo: 'you' },
      ],
      [],
      'me',
    )
    expect(groups.map((g) => [g.key, g.localOnly ?? false])).toEqual([
      ['local:jobs.example/1', true],
      ['app1', false],
      ['local:jobs.example/2', true],
    ])
  })
})

describe('uploadSummary', () => {
  test('counts applications, not entries: a letter and a resume for one job count once', () => {
    const letters = [
      { id: 'l1', job: job('https://jobs.example/1'), letter: 'x', createdAt: '2026-10-01T00:00:00Z' },
      { id: 'l2', job: job('https://jobs.example/2'), letter: 'x', createdAt: '2026-10-01T00:00:00Z' },
      { id: 'l3', job: job('https://jobs.example/3'), letter: 'x', createdAt: '2026-10-01T00:00:00Z' },
    ]
    const tailored = [{ id: 't1', job: job('https://jobs.example/1'), resume, createdAt: '2026-10-02T00:00:00Z' }]
    expect(uploadSummary(letters, tailored, { letters: ['l1'], tailored: ['t1'], failed: ['l2'] }))
      .toEqual({ saved: 1, other: 1, failed: 1 })
  })

  test('an application with any failed entry counts as failed', () => {
    const letters = [{ id: 'l1', job: job('https://jobs.example/1'), letter: 'x', createdAt: '2026-10-01T00:00:00Z' }]
    const tailored = [{ id: 't1', job: job('https://jobs.example/1'), resume, createdAt: '2026-10-02T00:00:00Z' }]
    expect(uploadSummary(letters, tailored, { letters: ['l1'], tailored: [], failed: ['t1'] }))
      .toEqual({ saved: 0, other: 0, failed: 1 })
  })
})

describe('uploadMessage', () => {
  test('all saved', () => {
    expect(uploadMessage({ saved: 40, other: 0, failed: 0 })).toBe('Saved 40 applications to your account.')
    expect(uploadMessage({ saved: 1, other: 0, failed: 0 })).toBe('Saved 1 application to your account.')
  })
  test('some already in another account', () => {
    expect(uploadMessage({ saved: 38, other: 2, failed: 0 }))
      .toBe('Saved 38 applications to your account. 2 were already saved to another account that used this browser, so they stay with it.')
    expect(uploadMessage({ saved: 3, other: 1, failed: 0 }))
      .toBe('Saved 3 applications to your account. 1 was already saved to another account that used this browser, so it stays with it.')
  })
  test('some failed', () => {
    expect(uploadMessage({ saved: 38, other: 0, failed: 2 })).toBe("Saved 38 applications. 2 couldn't be saved, try again.")
    expect(uploadMessage({ saved: 38, other: 1, failed: 2 }))
      .toBe("Saved 38 applications. 1 was already saved to another account that used this browser, so it stays with it. 2 couldn't be saved, try again.")
  })
})

describe('groupsFromApplications', () => {
  test('dates each application by its newest letter or resume', () => {
    const [g] = groupsFromApplications([{
      id: 'app1', title: 'A', company: 'Acme', url: 'https://jobs.example/a', createdAt: '2026-10-01T00:00:00Z',
      coverLetters: [{ id: 'l1', letter: 'x', createdAt: '2026-10-02T00:00:00Z' }],
      tailoredResumes: [{ id: 't1', resume, createdAt: '2026-10-05T00:00:00Z' }],
    }])
    expect(g).toMatchObject({ key: 'app1', id: 'app1', latestAt: '2026-10-05T00:00:00Z' })
  })

  test('lists the most recently active first', () => {
    const app = (id: string, createdAt: string, letterAt?: string) => ({
      id, title: id, company: 'Acme', url: '', createdAt, tailoredResumes: [],
      coverLetters: letterAt ? [{ id: `l-${id}`, letter: 'x', createdAt: letterAt }] : [],
    })
    const groups = groupsFromApplications([app('b', '2026-10-05T00:00:00+00:00'), app('a', '2026-10-01T00:00:00+00:00', '2026-10-10T00:00:00+00:00')])
    expect(groups.map((g) => g.id)).toEqual(['a', 'b'])
  })

  test("carries the employer's logo the account saved (#427)", () => {
    const [g] = groupsFromApplications([{ id: 'app1', title: 'A', company: 'Acme', url: '', logo: 'https://img.example/a.png', createdAt: '2026-10-01T00:00:00Z', coverLetters: [], tailoredResumes: [] }])
    expect(g.logo).toBe('https://img.example/a.png')
  })

  test('an application with nothing in it keeps its own date', () => {
    const [g] = groupsFromApplications([{ id: 'app1', title: 'A', company: 'Acme', url: '', createdAt: '2026-10-01T00:00:00Z', coverLetters: [], tailoredResumes: [] }])
    expect(g.latestAt).toBe('2026-10-01T00:00:00Z')
  })
})

describe('ownPending', () => {
  test("picks unsaved entries made while this account was Pro, nobody else's", () => {
    const l = (id: string, extra: object = {}) => ({ id, job: job(`https://jobs.example/${id}`), letter: 'x', createdAt: 'a', ...extra })
    const out = ownPending(
      [l('mine', { saveTo: 'me' }), l('saved', { saveTo: 'me', account: 'me' }), l('theirs', { saveTo: 'you' }), l('free-era')],
      [{ id: 't1', job: job('https://jobs.example/t'), resume, createdAt: 'a', saveTo: 'me' }],
      'me',
    )
    expect(out.letters.map((e) => e.id)).toEqual(['mine'])
    expect(out.tailored.map((e) => e.id)).toEqual(['t1'])
  })
})

describe('recentJobs', () => {
  const posting = (url: string, title = 'Engineer') => ({ title, company: 'Northwind', url, description: `Posting for ${title}` })

  test('lists saved jobs newest first, once each, from letters and resumes alike', () => {
    const jobs = recentJobs(
      [{ id: 'l1', job: posting('https://a', 'A'), letter: 'x', createdAt: '2026-10-01T00:00:00Z' }],
      [
        { id: 't1', job: posting('https://b', 'B'), resume, createdAt: '2026-10-03T00:00:00Z' },
        { id: 't2', job: posting('https://a', 'A'), resume, createdAt: '2026-10-02T00:00:00Z' },
      ],
    )
    expect(jobs.map((j) => j.title)).toEqual(['B', 'A'])
    expect(jobs[0].description).toBe('Posting for B')
  })

  test("skips jobs with no posting text and other accounts' entries, and keeps at most the limit", () => {
    const letters = Array.from({ length: 12 }, (_, i) => ({ id: `l${i}`, job: posting(`https://${i}`, `J${i}`), letter: 'x', createdAt: `2026-10-${String(10 + i)}T00:00:00Z` }))
    const jobs = recentJobs([
      ...letters,
      { id: 'blank', job: job('https://blank'), letter: 'x', createdAt: '2026-11-01T00:00:00Z' },
      { id: 'theirs', job: posting('https://theirs', 'Theirs'), letter: 'x', createdAt: '2026-11-02T00:00:00Z', account: 'other' },
      { id: 'b', job: posting('https://b', 'Account B'), letter: 'x', createdAt: '2026-11-03T00:00:00Z', account: 'user-b' },
      { id: 'pro', job: posting('https://pro', 'Saving to B'), letter: 'x', createdAt: '2026-11-04T00:00:00Z', saveTo: 'user-b' },
      { id: 'mine', job: posting('https://mine', 'Mine'), letter: 'x', createdAt: '2026-11-05T00:00:00Z', account: 'user-a' },
    ], [], 'user-a', 10)
    expect(jobs).toHaveLength(10)
    expect(jobs.map((j) => j.title).slice(0, 2)).toEqual(['Mine', 'J11'])
    expect(jobs.map((j) => j.title)).not.toEqual(expect.arrayContaining(['Theirs']))
    expect(jobs.map((j) => j.title).filter((t) => ['Theirs', 'Account B', 'Saving to B'].includes(t))).toEqual([])
  })
})

test("recentJobs lists a posting once, with the posting's own text over its form's (#649)", () => {
  const at = (url: string, description: string, createdAt: string) => ({ id: createdAt, job: { title: 'Engineer', company: 'Northwind', url, description }, letter: 'x', createdAt })
  const jobs = recentJobs([
    at('https://jobs.lever.co/northwind/123/apply', 'form text', '2026-11-03T00:00:00Z'),
    at('https://jobs.lever.co/northwind/9', 'another posting', '2026-11-02T00:00:00Z'),
    at('https://jobs.lever.co/northwind/123', 'the posting', '2026-11-01T00:00:00Z'),
  ], [])
  expect(jobs.map((j) => j.description)).toEqual(['the posting', 'another posting'])
})

test("recentJobs keeps the company the form named when the posting doesn't (#649)", () => {
  const at = (url: string, company: string, createdAt: string) => ({ id: createdAt, job: { title: 'Engineer', company, url, description: 'text' }, letter: 'x', createdAt })
  const jobs = recentJobs([at('https://jobs.lever.co/quo/1/apply', 'Quo', '2026-11-02T00:00:00Z'), at('https://jobs.lever.co/quo/1', 'Unknown Company', '2026-11-01T00:00:00Z')], [])
  expect(jobs.map((j) => [j.company, j.url])).toEqual([['Quo', 'https://jobs.lever.co/quo/1']])
})

test('a page address full of tracking tags is matched fast against a long history (#649)', () => {
  const url = `https://jobs.example/1?${Array.from({ length: 250 }, (_, i) => `utm_${i}`).join('&')}`
  const posting = { title: 'Engineer', company: 'Quo', url, description: '' }
  const groups = Array.from({ length: 100 }, (_, i) => ({ url: `https://jobs.example/x${i}`, title: 'Clerk', company: 'Other' }) as JobGroup)
  const start = performance.now()
  expect(madeForPosting(groups, posting)).toBeNull()
  expect(performance.now() - start).toBeLessThan(300)
})

describe('answerJobs', () => {
  const posting = (url: string, title = 'Engineer', company = 'Northwind', description = `Posting for ${title}`) => ({ title, company, url, description })
  const saved = [posting('https://jobs.lever.co/northwind/123', 'Backend Engineer'), posting('https://b', 'Designer')]

  test("the page's job comes first, with saved jobs after it", () => {
    const page = posting('https://other/9', 'Analyst')
    const { jobs, jobSource } = answerJobs(page, saved)
    expect(jobs.map((j) => j.title)).toEqual(['Analyst', 'Backend Engineer', 'Designer'])
    expect(jobSource).toBe('page')
  })

  test('with no posting on the page, the latest saved job is used', () => {
    expect(answerJobs(null, saved)).toEqual({ jobs: saved, jobSource: 'saved' })
  })

  test("an application page matching a saved job uses the saved job's posting", () => {
    const form = posting('https://jobs.lever.co/northwind/123/apply', 'Backend Engineer', 'Northwind', 'Submit your application Resume/CV Full name')
    const { jobs, jobSource } = answerJobs(form, saved)
    expect(jobs[0].description).toBe('Posting for Backend Engineer')
    expect(jobs).toHaveLength(2)
    expect(jobSource).toBe('page')
  })

  test('jobs whose links differ only in the query are different jobs', () => {
    const a = posting('https://www.linkedin.com/jobs/search/?currentJobId=111', 'Analyst A', 'Acme')
    const b = posting('https://www.linkedin.com/jobs/search/?currentJobId=222', 'Analyst B', 'Globex')
    expect(answerJobs(b, [a]).jobs.map((j) => j.title)).toEqual(['Analyst B', 'Analyst A'])
  })

  test('an application page with tracking in its query still finds its posting', () => {
    const form = posting('https://jobs.lever.co/northwind/123/apply?lever-origin=applied', 'Backend Eng', 'Northwind', 'form text')
    expect(answerJobs(form, saved).jobs[0].description).toBe('Posting for Backend Engineer')
  })

  test('a form page finds its own posting before a newer job with the same title and company (#649)', () => {
    const [newer, own] = [posting('https://jobs.lever.co/northwind/2'), posting('https://jobs.lever.co/northwind/1')]
    const form = posting('https://jobs.lever.co/northwind/1/apply', 'Engineer', 'Northwind', 'form text')
    expect(answerJobs(form, [newer, own]).jobs).toEqual([own, newer])
  })

  test("a form page doesn't take another job's posting when the ID is in the query (#649)", () => {
    const form = posting('https://careers.example/job/apply?id=2', 'Analyst')
    expect(answerJobs(form, [posting('https://careers.example/job?id=1', 'Clerk')]).jobs[0]).toBe(form)
  })

  test('the posting page keeps its own text over a copy saved from its form (#649)', () => {
    const page = posting('https://jobs.lever.co/northwind/123', 'Backend Engineer')
    const form = posting('https://jobs.lever.co/northwind/123/apply', 'Backend Engineer', 'Northwind', 'form text')
    expect(answerJobs(page, [form]).jobs).toEqual([page])
  })

  test("two unknown companies' jobs with the same title aren't the same job", () => {
    const savedUnknown = [posting('https://a.example/1', 'Software Engineer', 'Unknown Company')]
    const page = posting('https://b.example/2', 'Software Engineer', 'Unknown Company', 'Another posting')
    expect(answerJobs(page, savedUnknown).jobs[0].description).toBe('Another posting')
  })

  test("a posting page doesn't take another posting's place for sharing its title and company", () => {
    const page = posting('https://careers.northwind.com/jobs/2', 'Designer', 'Northwind', 'The ED posting')
    expect(answerJobs(page, saved).jobs.map((j) => j.description)).toEqual(['The ED posting', 'Posting for Backend Engineer', 'Posting for Designer'])
  })

  test('the same title and company count as the same job on an application page', () => {
    const page = posting('https://careers.northwind.com/apply?id=1', 'designer', 'NORTHWIND', 'form text')
    expect(answerJobs(page, saved).jobs[0]).toBe(saved[1])
  })
})

describe('historyDate', () => {
  const now = new Date(2026, 10, 23, 12, 0).getTime()

  test('shows minutes ago within the hour', () => {
    expect(historyDate(new Date(2026, 10, 23, 11, 45).toISOString(), now, 'en-US')).toBe('15m ago')
  })

  test('names the weekday with its date in the last week, never the weekday alone', () => {
    expect(historyDate(new Date(2026, 10, 21, 9, 0).toISOString(), now, 'en-US')).toBe('Sat, Nov 21')
  })

  test('shows the month and day for older entries', () => {
    expect(historyDate(new Date(2026, 10, 14, 9, 0).toISOString(), now, 'en-US')).toBe('Nov 14')
  })
})

describe('filterGroups', () => {
  const group = (title: string, company: string, url: string): JobGroup => ({ key: url, id: null, title, company, url, latestAt: '', coverLetters: [], tailoredResumes: [] })
  const groups = [
    group('Software Engineer', 'Acme', 'https://www.jobs.acme.example/1'),
    group('Sales Lead', 'Wholesale Co', 'https://careers.wholesale.example/2'),
    group('Data Engineer', 'Contoso', 'https://contoso.example/3'),
  ]
  const titles = (filter: string, kept?: (g: JobGroup) => boolean) => filterGroups(groups, filter, kept).map((g) => g.title)

  test('every word must appear somewhere in the title, company or site', () => {
    expect(titles('acme engineer')).toEqual(['Software Engineer'])
    expect(titles('  ENGINEER  ')).toEqual(['Software Engineer', 'Data Engineer'])
    expect(titles('sales')).toEqual(['Sales Lead'])
    expect(titles('wholesale.example')).toEqual(['Sales Lead'])
    expect(titles('zzz')).toEqual([])
  })

  test('a blank filter keeps everything, and kept rows show whatever the filter', () => {
    expect(titles('   ')).toHaveLength(3)
    expect(titles('zzz', (g) => g.company === 'Contoso')).toEqual(['Data Engineer'])
  })
})

test('madeBy leaves out what a Free account or an own key made for someone else (#686)', () => {
  const entries = [{ madeBy: 'u1' }, { madeBy: 'u2' }, { madeBy: 'own-key' }, { id: 'old' }, { account: 'u2' }] as TailoredHistoryEntry[]
  expect(entries.filter(madeBy('u1'))).toEqual([{ madeBy: 'u1' }, { id: 'old' }])
  expect(entries.filter(madeBy(null))).toEqual([{ id: 'old' }])
})

test('madeBy keeps an own-key entry with the own key after History links it to an account (#682)', () => {
  const entry = { madeBy: 'own-key', savedJob: { id: 'j1', account: 'u1' } } as TailoredHistoryEntry
  expect(madeBy('own-key')(entry)).toBe(true)
  expect(madeBy('u1')(entry)).toBe(false)
})

// Another account's letters on a shared browser aren't this user's to send (#453).
test('ownedBy keeps only entries no other account holds', () => {
  const entries = [{ account: 'u1' }, { account: 'other' }, {}, { saveTo: 'u2' }]
  expect(entries.filter(ownedBy('u1'))).toEqual([{ account: 'u1' }, {}])
  expect(entries.filter(ownedBy(undefined))).toEqual([{}])
})

test('ownedBy leaves out what another account made on Free, unless nobody is signed in (#682)', () => {
  const entries = [{ savedJob: { id: 'j1', account: 'u1' } }, { savedJob: { account: 'u2' } }]
  expect(entries.filter(ownedBy('u1'))).toEqual([entries[0]])
  expect(entries.filter(ownedBy(undefined))).toEqual(entries)
})

test('an entry the account confirmed once and no longer holds was deleted there; one it never confirmed is only here (#682)', () => {
  const entries = [{ id: 'held', account: 'u1' }, { id: 'gone', account: 'u1' }, { id: 'new' }, { id: 'found' }, { id: 'theirs', account: 'other' }]
  expect(notHeld(entries, ['held', 'found'], 'u1')).toEqual({ deleted: [{ id: 'gone', account: 'u1' }], localOnly: [{ id: 'new' }] })
})

test("a letter another Free account made here is not offered to this account, where a delete would take their only copy (#682)", () => {
  const entries = [{ id: 'theirs', savedJob: { id: 'j1', account: 'u2' } }, { id: 'mine', savedJob: { id: 'j2', account: 'u1' } }]
  expect(entries.filter(unclaimed('u1')).map((e) => e.id)).toEqual(['mine'])
  expect(notHeld(entries, [], 'u1').localOnly.map((e) => e.id)).toEqual(['mine'])
})

describe('entries checked against the jobs in the account (#682)', () => {
  const jobs = [
    { id: 'j1', title: 'Engineer', company: 'Northwind', url: 'https://jobs.example/1', createdAt: '', coverLetters: [], tailoredResumes: [] },
    { id: 'j2', title: 'Clerk', company: 'Northwind', url: '', createdAt: '', coverLetters: [], tailoredResumes: [] },
  ]
  const entry = (id: string, j = job('https://jobs.example/9'), savedJob?: { id?: string; account: string }) => ({ id, job: j, savedJob })

  test('one is deleted only when its job was in this account and no longer is', () => {
    const entries = [
      entry('held', job('https://jobs.example/1'), { id: 'j1', account: 'u1' }),
      entry('gone', job('https://jobs.example/7'), { id: 'j0', account: 'u1' }),
      entry('posting still held under another ID', job('https://jobs.example/1'), { id: 'j0', account: 'u1' }),
      entry('theirs', undefined, { id: 'j0', account: 'u2' }),
      entry('never seen in the account'),
    ]
    expect(checkSavedJobs(entries, jobs, 'u1', [])).toEqual({ deleted: ['gone'], savedJobs: {} })
  })

  const source = { filename: 'Pat.pdf', uploadedAt: '2026-09-30' }
  const resumes = [{ filename: 'Pat.pdf', uploadedAt: '2026-09-30', accountId: 'u1' }, { filename: 'Sam.pdf', uploadedAt: '2026-09-30', accountId: 'u2' }] as ResumeData[]

  test('one made before jobs were remembered gets its job by posting, or by title and company without one', () => {
    const entries = [
      { ...entry('a', job('https://jobs.example/1')), source },
      { ...entry('b', job('', 'Northwind', 'Clerk')), resume: { ...resume, source } },
      { ...entry('c', job('', 'Northwind', 'Engineer')), source },
    ]
    expect(checkSavedJobs(entries, jobs, 'u1', resumes)).toEqual({ deleted: [], savedJobs: { a: { id: 'j1', account: 'u1' }, b: { id: 'j2', account: 'u1' } } })
  })

  test('one this account saved while on Pro gets its job even after that resume is gone', () => {
    const entries = [{ ...entry('held', job('https://jobs.example/1')), account: 'u1' }, { ...entry('pending', job('https://jobs.example/1')), saveTo: 'u1' }]
    expect(Object.keys(checkSavedJobs(entries, jobs, 'u1', []).savedJobs)).toEqual(['held', 'pending'])
  })

  test('one with an owner but no job is never gone, and gets its job if it is this account\'s', () => {
    const entries = [entry('mine', job('https://jobs.example/1'), { account: 'u1' }), entry('unlinked', undefined, { account: 'u1' }), { ...entry('theirs', job('https://jobs.example/1'), { account: 'u2' }), source }]
    expect(checkSavedJobs(entries, jobs, 'u1', resumes)).toEqual({ deleted: [], savedJobs: { mine: { id: 'j1', account: 'u1' } } })
  })

  test('the upload time matches in the form the account sends it back in', () => {
    const entries = [{ ...entry('a', job('https://jobs.example/1')), source: { ...source, uploadedAt: '2026-09-30T10:00:00.120Z' } }]
    expect(Object.keys(checkSavedJobs(entries, jobs, 'u1', resumes.map((r) => ({ ...r, uploadedAt: '2026-09-30T10:00:00.12+00:00' }))).savedJobs)).toEqual(['a'])
  })

  test("on a shared browser, another person's letter for the same posting is not taken for this account's", () => {
    const entries = [{ ...entry('theirs', job('https://jobs.example/1')), source: { ...source, filename: 'Sam.pdf' } }, entry('unknown', job('https://jobs.example/1'))]
    expect(checkSavedJobs(entries, jobs, 'u1', resumes)).toEqual({ deleted: [], savedJobs: {} })
  })

  test("nor is a letter made from a resume uploaded while signed out, which carries the last account's ID", () => {
    const entries = [{ ...entry('theirs', job('https://jobs.example/1')), source }]
    expect(checkSavedJobs(entries, jobs, 'u1', resumes.map((r) => ({ ...r, signedOutUpload: true })))).toEqual({ deleted: [], savedJobs: {} })
  })

  test("nor is one made from a file that replaced this account's resume while signed out, though both have one ID", () => {
    const entries = [{ ...entry('theirs', job('https://jobs.example/1')), source: { filename: 'Sam.pdf', uploadedAt: '2026-12-02', resumeId: 'r1' } }]
    expect(checkSavedJobs(entries, jobs, 'u1', resumes.map((r) => ({ ...r, id: 'r1' })))).toEqual({ deleted: [], savedJobs: {} })
  })
})

describe('recent jobs in the side panel (#522)', () => {
  const job = { title: 'Office Manager', company: 'Northwind', description: 'Runs the office.', url: 'https://jobs.example/1' }
  const letter = (id: string, createdAt: string, j = job) => ({ id, job: j, letter: 'Dear Northwind', createdAt })
  const resume = (id: string, createdAt: string, atsScore?: number) => ({ id, job, resume: { name: 'A', phone: '', email: '', website: '', experience: [], education: [], atsScore }, createdAt })

  test('a row says what was made for the job', () => {
    expect(jobMadeLine(groupLocalHistory([letter('l', '2026-12-01')], [])[0])).toBe('Letter')
    expect(jobMadeLine(groupLocalHistory([], [resume('r', '2026-12-01', 86)])[0])).toBe('Resume 86')
    expect(jobMadeLine(groupLocalHistory([letter('l', '2026-12-01')], [resume('r', '2026-12-02', 86)])[0])).toBe('Letter, resume 86')
    expect(jobMadeLine(groupLocalHistory([], [resume('r', '2026-12-02')])[0])).toBe('Resume')
  })

  test('the posting on the tab finds what was already made for it', () => {
    const groups = groupLocalHistory([letter('l', '2026-12-01')], [])
    expect(madeForPosting(groups, job)?.coverLetters[0].id).toBe('l')
    expect(madeForPosting(groups, { ...job, url: 'https://jobs.example/2', title: 'Receptionist' })).toBeNull()
    expect(madeForPosting(groups, null)).toBeNull()
  })

  test('the same job on the company\'s own site matches by company and title (#522)', () => {
    const groups = groupLocalHistory([letter('l', '2026-12-01', { ...job, url: 'https://linkedin.com/jobs/view/1', company: 'Quo, Inc.', title: 'Frontend Engineer' })], [])
    const own = { ...job, url: 'https://jobs.ashbyhq.com/quo/1', company: 'Quo', title: 'Frontend  Engineer' }
    expect(madeForPosting(groups, own)?.coverLetters[0].id).toBe('l')
    expect(madeForPosting(groups, { ...own, title: 'Backend Engineer' })).toBeNull()
    expect(madeForPosting(groups, { ...own, company: 'Unknown Company' })).toBeNull()
  })

  test("the posting's other address finds it, whatever the page calls the job (#649)", () => {
    const groups = groupLocalHistory([letter('l', '2026-12-01', { ...job, url: 'https://www.linkedin.com/jobs/search/?currentJobId=41' })], [])
    expect(madeForPosting(groups, { ...job, title: 'Office Manager (Portland)', url: 'https://www.linkedin.com/jobs/view/41/' })?.coverLetters[0].id).toBe('l')
  })

  test('a pasted job, saved with no address, never matches a posting', () => {
    const groups = groupLocalHistory([letter('l', '2026-12-01', { ...job, url: '' })], [])
    expect(madeForPosting(groups, { ...job, url: '' })).toBeNull()
  })
})

describe('cardKeyOf', () => {
  const group = (key: string) => ({ key }) as JobGroup
  test('the asked-for job keeps its first card when the account\'s list replaces the device\'s', () => {
    const server = [group('srv-1'), group('srv-2')]
    expect(cardKeyOf(server[0], server, server[0], 'local-1')).toBe('local-1')
    expect(cardKeyOf(server[1], server, server[0], 'local-1')).toBe('srv-2')
  })
  test('falls back to its own key when another card already holds the first one', () => {
    const server = [group('srv-1'), group('local-1')]
    expect(cardKeyOf(server[0], server, server[0], 'local-1')).toBe('srv-1')
  })
  test('with nothing asked for, every card keeps its own key', () => {
    expect(cardKeyOf(group('a'), [group('a')], undefined, null)).toBe('a')
  })
})
