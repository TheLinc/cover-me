import { randomUUID } from 'node:crypto'
import { afterEach, describe, expect, it } from 'vitest'
import { admin, callFunction, createUser, deleteUser, type TestUser } from './helpers'

const resume = { name: 'Pat', email: '', experience: [], education: [], atsScore: 81 }
const WORKABLE = 'https://apply.workable.com/harborpine/j/0A1B2C3D4E/'
const day = (n: number) => new Date(Date.UTC(2026, 6, n, 12)).toISOString()

describe('one application per posting (#649)', () => {
  const users: TestUser[] = []
  afterEach(async () => { for (const u of users.splice(0)) await deleteUser(u) })
  async function user() {
    const u = await createUser('hosted_pro')
    users.push(u)
    return u
  }

  const job = (url: string) => ({ title: 'Office Manager', company: 'Harbor & Pine', url })
  const saveResume = async (u: TestUser, url: string) => {
    const id = randomUUID()
    const res = await callFunction('applications', { token: u.token, body: { tailored: [{ id, job: job(url), resume, createdAt: day(1) }] } })
    expect(await res.json()).toEqual({ letters: [], tailored: [id], failed: [] })
    return id
  }
  const saveLetter = async (u: TestUser, url: string) => {
    const id = randomUUID()
    const res = await callFunction('letters', { token: u.token, body: { id, job: job(url), letter: 'Dear Harbor & Pine', createdAt: day(2) } })
    expect(res.status).toBe(200)
    return id
  }
  const saved = async (u: TestUser) => {
    const { applications } = await (await callFunction('applications', { token: u.token })).json() as
      { applications: { url: string; coverLetters: { id: string }[]; tailoredResumes: { id: string }[] }[] }
    return applications.map((a) => ({ url: a.url, letters: a.coverLetters.map((l) => l.id), resumes: a.tailoredResumes.map((r) => r.id) }))
  }

  it.each([
    ['a Workable posting and its apply page', WORKABLE, `${WORKABLE}apply/`],
    ['a LinkedIn search page and the job page', 'https://www.linkedin.com/jobs/search/?currentJobId=4100000001&keywords=office', 'https://www.linkedin.com/jobs/view/4100000001/'],
    ['an Indeed search page and the job page', 'https://www.indeed.com/jobs?q=office&vjk=0a1b2c3d4e5f6071', 'https://www.indeed.com/viewjob?jk=0a1b2c3d4e5f6071'],
    ['a Workday posting in one language and its form in another', 'https://harborpine.wd5.myworkdayjobs.com/en-US/Careers/job/Portland/Office-Manager_R1', 'https://harborpine.wd5.myworkdayjobs.com/fr-CA/Careers/job/Portland/Office-Manager_R1/apply/autofillWithResume'],
    ['a Recruitee posting with its source and its form', 'https://harborpine.recruitee.com/o/office-manager?source=Board', 'https://harborpine.recruitee.com/o/office-manager/c/new'],
  ])('%s hold both documents in one application, at the address first saved', async (_, first, second) => {
    const u = await user()
    const r = await saveResume(u, first)
    const l = await saveLetter(u, second)
    expect(await saved(u)).toEqual([{ url: first, letters: [l], resumes: [r] }])
  })

  it.each([
    ['currentJobId', 'https://www.linkedin.com/jobs/search/?currentJobId=4100000001', 'https://www.linkedin.com/jobs/search/?currentJobId=4100000002'],
    ['jk', 'https://www.indeed.com/viewjob?jk=0a1b2c3d4e5f6071', 'https://www.indeed.com/viewjob?jk=0a1b2c3d4e5f6072'],
    ['an ID that starts with the other', 'https://www.linkedin.com/jobs/view/41000', 'https://www.linkedin.com/jobs/view/4100000001'],
    ['Workday requisition', 'https://harborpine.wd5.myworkdayjobs.com/Careers/job/Portland/Office-Manager_R1', 'https://harborpine.wd5.myworkdayjobs.com/Careers/job/Portland/Office-Manager_R12'],
    ['a path that starts with the other', 'https://jobs.example/postings/1', 'https://jobs.example/postings/12'],
  ])('two different jobs by %s stay two applications', async (_, first, second) => {
    const u = await user()
    await saveResume(u, first)
    await saveLetter(u, second)
    expect((await saved(u)).map((a) => a.url).sort()).toEqual([first, second].sort())
  })

  it("a job first saved from its form takes the posting's title and company, and a later form save leaves them", async () => {
    const u = await user()
    const save = async (url: string, title: string, company: string) =>
      expect((await callFunction('letters', { token: u.token, body: { id: randomUUID(), job: { title, company, url }, letter: 'x', createdAt: day(2) } })).status).toBe(200)
    const names = async () => (await admin.from('job_applications').select('title, company').eq('user_id', u.id)).data
    await save(`${WORKABLE}apply/`, 'Submit your application', 'Unknown Company')
    await save(WORKABLE, 'Office Manager', 'Harbor & Pine')
    expect(await names()).toEqual([{ title: 'Office Manager', company: 'Harbor & Pine' }])
    await save(`${WORKABLE}apply/`, 'Submit your application', 'Unknown Company')
    expect(await names()).toEqual([{ title: 'Office Manager', company: 'Harbor & Pine' }])
    await save(WORKABLE, 'Office Manager', 'Unknown Company')
    expect(await names()).toEqual([{ title: 'Office Manager', company: 'Harbor & Pine' }])
  })

  it('another account saving the same posting gets its own application', async () => {
    const [a, b] = [await user(), await user()]
    await saveResume(a, WORKABLE)
    const l = await saveLetter(b, `${WORKABLE}apply/`)
    expect(await saved(b)).toEqual([{ url: `${WORKABLE}apply/`, letters: [l], resumes: [] }])
  })

  it('duplicates saved before are left alone, and new documents go to the older one', async () => {
    const u = await user()
    const row = (url: string, n: number) => ({ user_id: u.id, title: 'Office Manager', company: 'Harbor & Pine', url, created_at: day(n) })
    const { error } = await admin.from('job_applications').insert([row(`${WORKABLE}apply/`, 9), row(WORKABLE, 3)])
    expect(error).toBeNull()
    const l = await saveLetter(u, `${WORKABLE}apply/`)
    const { data } = await admin.from('job_applications').select('url, cover_letters(id)').eq('user_id', u.id).order('created_at')
    expect(data).toEqual([{ url: WORKABLE, cover_letters: [{ id: l }] }, { url: `${WORKABLE}apply/`, cover_letters: [] }])
  })

  it.each([
    ['its host in capitals', 'https://Jobs.Example/postings/1'],
    ['quotes, commas and brackets in it', 'https://jobs.example/postings/"a,b"(1)\\2'],
  ])('an application whose saved address has %s is found again', async (_, url) => {
    const u = await user()
    const r = await saveResume(u, url)
    const l = await saveLetter(u, url)
    expect(await saved(u)).toEqual([{ url, letters: [l], resumes: [r] }])
  })
})
