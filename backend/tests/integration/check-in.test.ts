import { afterEach, describe, expect, it } from 'vitest'
import { admin, callFunction, createUser, deleteUser, mockPosthog, type TestUser } from './helpers'

const JOB = { title: 'Office Manager', company: 'Harbor & Pine', url: 'https://jobs.lever.co/harborpine/540' }
const users: TestUser[] = []

afterEach(async () => { for (const u of users.splice(0)) await deleteUser(u) })

async function user(tier?: 'hosted_free' | 'hosted_pro') {
  const u = await createUser(tier)
  users.push(u)
  return u
}

async function saveJob(u: TestUser, row: object = {}) {
  const { data, error } = await admin.from('job_applications').insert({ user_id: u.id, ...JOB, ...row }).select('id').single()
  if (error) throw error
  return data.id as string
}

const checkIn = (u: TestUser, body: unknown) => callFunction('applications', { token: u.token, query: { checkin: '1' }, body })
const list = async (u: TestUser, query: Record<string, string> = {}) =>
  (await (await callFunction('applications', { token: u.token, query: { summary: '1', ...query } })).json()).applications as Record<string, unknown>[]
const patch = (u: TestUser, id: string, body: object) => callFunction('applications', { token: u.token, method: 'PATCH', query: { id }, body })
const justNow = (iso: unknown) => Math.abs(Date.parse(iso as string) - Date.now()) < 60_000

describe('applications ?checkin=1: whether someone applied and heard back (#540)', () => {
  it('a job made with Cover Me is not confirmed as applied until someone says so', async () => {
    const u = await user()
    await saveJob(u)
    expect(await (await checkIn(u, JOB)).json()).toEqual({ stage: 'applied', appliedAt: null })
    expect((await list(u))[0]).toMatchObject({ stage: 'applied', appliedAt: null, closedReason: null })
  })

  it.each(['hosted_free', 'hosted_pro'] as const)("%s: Yes saves today's date, found by another address of the posting", async (tier) => {
    const u = await user(tier)
    await saveJob(u)
    expect((await checkIn(u, { ...JOB, url: `${JOB.url}/apply?utm_source=x`, answer: 'applied' })).status).toBe(200)
    const [job] = await list(u)
    expect(job.stage).toBe('applied')
    expect(justNow(job.appliedAt)).toBe(true)
  })

  it('a second Yes keeps the first date', async () => {
    const u = await user()
    await saveJob(u, { applied_at: '2026-10-05T14:30:00.000Z' })
    expect((await checkIn(u, { ...JOB, answer: 'applied' })).status).toBe(200)
    expect(Date.parse((await list(u))[0].appliedAt as string)).toBe(Date.parse('2026-10-05T14:30:00.000Z'))
  })

  it.each([
    ['interview', { stage: 'interviewing', closedReason: null }],
    ['rejected', { stage: 'closed', closedReason: 'rejected' }],
    ['no_reply', { stage: 'closed', closedReason: 'no_reply' }],
    ['no_reply_yet', { stage: 'applied', closedReason: null, stageChangedAt: null }],
    ['not_yet', { stage: 'applied', closedReason: null, stageChangedAt: null }],
  ])('%s leaves the job as %j', async (answer, saved) => {
    const u = await user()
    await saveJob(u)
    expect((await checkIn(u, { ...JOB, answer })).status).toBe(200)
    expect((await list(u))[0]).toMatchObject(saved)
  })

  it.each([
    ['interview', 'offer'],
    ['no_reply', 'interviewing'],
    ['no_reply', 'offer'],
  ])('%s does not undo a move to %s made on the board', async (answer, stage) => {
    const u = await user()
    await saveJob(u, { stage })
    expect((await checkIn(u, { ...JOB, answer })).status).toBe(200)
    expect((await list(u))[0].stage).toBe(stage)
  })

  it.each(['interview', 'rejected', 'no_reply'])('undoing %s puts the job back in Applied with its date', async (answer) => {
    const u = await user()
    await saveJob(u, { applied_at: '2026-10-05T14:30:00.000Z' })
    await checkIn(u, { ...JOB, answer })
    for (let i = 0; i < 2; i++) expect(await (await checkIn(u, { ...JOB, answer, undo: true })).json()).toEqual({ saved: true })
    const [job] = await list(u)
    expect(job).toMatchObject({ stage: 'applied', closedReason: null })
    expect(Date.parse(job.appliedAt as string)).toBe(Date.parse('2026-10-05T14:30:00.000Z'))
  })

  it('undoing Yes clears the date', async () => {
    const u = await user()
    await saveJob(u)
    await checkIn(u, { ...JOB, answer: 'applied' })
    expect(await (await checkIn(u, { ...JOB, answer: 'applied', undo: true })).json()).toEqual({ saved: true })
    expect((await list(u))[0]).toMatchObject({ stage: 'applied', appliedAt: null })
  })

  it.each([
    ['no_reply', { stage: 'interviewing' }],
    ['no_reply', { stage: 'closed', closedReason: 'rejected' }],
    ['interview', { stage: 'offer' }],
  ])('%s says it was not saved when the board moved the job to %j first, and Undo leaves it there', async (answer, moved) => {
    const u = await user()
    const id = await saveJob(u)
    await patch(u, id, moved)
    for (const undo of [false, true]) expect(await (await checkIn(u, { ...JOB, answer, undo })).json()).toEqual({ saved: false })
    expect((await list(u))[0]).toMatchObject(moved)
  })

  it('sends one count with only the answer, and none for asking where a job stands', async () => {
    const u = await user()
    await saveJob(u)
    await checkIn(u, JOB)
    await checkIn(u, { ...JOB, answer: 'rejected' })
    await checkIn(u, { ...JOB, answer: 'rejected', undo: true })
    expect((await mockPosthog.eventsFor('checkin_answered', u.id)).map((e) => e.properties)).toEqual([
      { tier: 'hosted_free', answer: 'rejected', $process_person_profile: false, $geoip_disable: true },
      { tier: 'hosted_free', answer: 'rejected', undo: true, $process_person_profile: false, $geoip_disable: true },
    ])
  })

  it("a job the account doesn't have is 404, and nothing is saved or counted", async () => {
    const [u, other] = [await user(), await user()]
    await saveJob(other)
    expect((await checkIn(u, JOB)).status).toBe(404)
    expect((await checkIn(u, { ...JOB, answer: 'rejected' })).status).toBe(404)
    expect((await list(other))[0].stage).toBe('applied')
    expect(await mockPosthog.eventsFor('checkin_answered', u.id)).toEqual([])
  })

  it.each([
    ['an unknown answer', { ...JOB, answer: 'maybe' }],
    ['a title that is not text', { ...JOB, title: 5 }],
    ['an undo that is not true or false', { ...JOB, answer: 'applied', undo: 'yes' }],
    ['no job', { answer: 'applied' }],
    ['text', 'applied'],
    ['too much', { ...JOB, extra: 'a'.repeat(20_000) }],
  ])('refuses %s', async (_, body) => {
    const u = await user()
    await saveJob(u)
    expect((await checkIn(u, body)).status).toBe(400)
  })
})

describe('why a job was closed (#540)', () => {
  it('closing with a reason keeps it, and moving the job on clears it', async () => {
    const u = await user()
    const id = await saveJob(u)
    expect(await (await patch(u, id, { stage: 'closed', closedReason: 'withdrawn' })).json()).toMatchObject({ stage: 'closed', closedReason: 'withdrawn' })
    expect((await list(u))[0]).toMatchObject({ stage: 'closed', closedReason: 'withdrawn' })
    expect(await (await patch(u, id, { stage: 'interviewing' })).json()).toMatchObject({ stage: 'interviewing', closedReason: null })
  })

  it.each([{ stage: 'closed', closedReason: 'ghosted' }, { stage: 'offer', closedReason: 'rejected' }])('refuses %j', async (body) => {
    const u = await user()
    const id = await saveJob(u)
    expect((await patch(u, id, body)).status).toBe(400)
  })
})

describe('the applied date (#540)', () => {
  it('a job added by hand counts as applied on the date given, or today', async () => {
    const u = await user()
    const add = (job: object) => callFunction('applications', { token: u.token, query: { add: '1' }, body: job })
    await add({ ...JOB, appliedAt: '2026-10-05T14:30:00.000Z', stage: 'interviewing' })
    await add({ title: 'Studio Manager', company: 'Harbor & Pine' })
    const [today, october] = await list(u)
    expect(justNow(today.appliedAt)).toBe(true)
    expect(Date.parse(october.appliedAt as string)).toBe(Date.parse('2026-10-05T14:30:00.000Z'))
  })

  it('From and To go by the applied date when there is one', async () => {
    const u = await user()
    await saveJob(u, { created_at: '2026-10-01T12:00:00Z', applied_at: '2026-10-20T12:00:00Z' })
    await saveJob(u, { url: null, title: 'Studio Manager', created_at: '2026-10-02T12:00:00Z' })
    const titles = async (query: Record<string, string>) => (await list(u, query)).map((j) => j.title)
    expect(await titles({ from: '2026-10-10T00:00:00Z' })).toEqual(['Office Manager'])
    expect(await titles({ to: '2026-10-10T00:00:00Z' })).toEqual(['Studio Manager'])
  })
})
