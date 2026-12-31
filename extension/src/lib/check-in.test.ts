import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { CoverLetter } from '../types'
import { answerQuestion, askApplied, forgetCheckIns, nextQuestion, undoAnswer, type Answer, type SentAnswer } from './check-in'
import { jobKey } from './history'

const DAY = 86_400_000
const NOW = Date.parse('2026-12-31T15:00:00Z')
const job = { title: 'Office Manager', company: 'Harbor & Pine', description: 'Runs the front office.', url: 'https://jobs.lever.co/harborpine/540' }
const other = { ...job, title: 'Studio Manager', company: 'Fern Studio', url: 'https://jobs.lever.co/fern/1' }
const letter = (j = job, extra: Partial<CoverLetter> = {}): CoverLetter => ({ id: j.url, job: j, letter: 'Dear team', createdAt: '2026-12-20T10:00:00Z', ...extra })
const session = { access_token: 'token', refresh_token: 'r', expires_at: Math.floor(NOW / 1000) + 90 * 86_400, user: { id: 'user-1' } }

let data: Record<string, unknown>
let fetch: ReturnType<typeof vi.fn>
beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
  data = { settings: { provider: 'claude', apiKey: 'sk', mode: 'byok' }, history: [letter()] }
  vi.stubGlobal('chrome', { storage: { local: {
    get: async (k: string | string[]) => Object.fromEntries([k].flat().filter((x) => x in data).map((x) => [x, data[x]])),
    set: async (o: Record<string, unknown>) => { Object.assign(data, structuredClone(o)) },
  } } })
  fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

const later = (days: number) => vi.setSystemTime(Date.now() + days * DAY)
async function answer(a: Answer, page: typeof job | null = null) {
  const q = await nextQuestion(page)
  expect(q).not.toBeNull()
  await answerQuestion(q!, a)
}

test('asks if they applied on a posting they made something for, and nowhere else', async () => {
  expect(await nextQuestion(job)).toMatchObject({ kind: 'applied', job: { title: 'Office Manager', company: 'Harbor & Pine' } })
  expect(await nextQuestion(other)).toBeNull()
  expect(await nextQuestion(null)).toBeNull()
})

test('Not yet waits a day before asking again', async () => {
  await answer('not_yet', job)
  expect(await nextQuestion(job)).toBeNull()
  later(1)
  expect(await nextQuestion(job)).toMatchObject({ kind: 'applied' })
})

test('a week after Yes, asks on any page if they got back to them', async () => {
  await answer('applied', job)
  expect(await nextQuestion(job)).toBeNull()
  later(6.9)
  expect(await nextQuestion(null)).toBeNull()
  later(0.1)
  expect(await nextQuestion(null)).toMatchObject({ kind: 'reply', last: false, job: { company: 'Harbor & Pine' }, appliedAt: '2026-12-31T15:00:00.000Z' })
})

test('No reply yet asks once more a week later, then stops', async () => {
  await answer('applied', job)
  later(7)
  await answer('no_reply_yet')
  expect(await nextQuestion(null)).toBeNull()
  later(7)
  expect(await nextQuestion(null)).toMatchObject({ kind: 'reply', last: true })
  await answer('no_reply')
  later(365)
  expect(await nextQuestion(null)).toBeNull()
  expect(await nextQuestion(job)).toBeNull()
})

test.each(['interview', 'rejected', 'stop'] as const)('%s is the last question about that job', async (a) => {
  await answer('applied', job)
  later(7)
  await answer(a)
  later(365)
  expect(await nextQuestion(job)).toBeNull()
})

test('undoing an answer asks the same question again', async () => {
  const again = async (a: SentAnswer) => {
    const q = await nextQuestion(job)
    await answerQuestion(q!, a)
    await undoAnswer(q!, a)
    expect(await nextQuestion(job)).toEqual(q)
  }
  await again('applied')
  await answer('applied', job)
  later(7)
  await again('no_reply_yet')
  await again('rejected')
  await answer('no_reply_yet')
  later(7)
  await again('no_reply')
  expect(fetch).not.toHaveBeenCalled()
})

test('the job on the page comes before an older one waiting for a reply', async () => {
  data.history = [letter(), letter(other)]
  await answer('applied', other)
  later(8)
  expect(await nextQuestion(job)).toMatchObject({ kind: 'applied', job: { company: 'Harbor & Pine' } })
  expect(await nextQuestion(null)).toMatchObject({ kind: 'reply', job: { company: 'Fern Studio' } })
})

test('says nothing about a letter written in the last five minutes', async () => {
  data.history = [letter(job, { createdAt: new Date(NOW - 4 * 60_000).toISOString() })]
  expect(await nextQuestion(job)).toBeNull()
  vi.setSystemTime(NOW + 60_000)
  expect(await nextQuestion(job)).toMatchObject({ kind: 'applied' })
})

test('copying or downloading asks at once, even seconds after the letter is made', async () => {
  data.history = [letter(job, { createdAt: new Date(NOW - 30_000).toISOString() })]
  expect(await askApplied(job)).toMatchObject({ kind: 'applied', made: { what: 'Letter made', at: '2026-12-31T14:59:30.000Z' } })
  expect(await nextQuestion(job)).toMatchObject({ kind: 'applied' })
})

test('the letter keeps its own date when a resume came later', async () => {
  data.history = [letter(job, { createdAt: new Date(NOW - 9 * DAY).toISOString() })]
  data.tailoredHistory = [{ id: 't1', job, resume: {}, createdAt: new Date(NOW - DAY).toISOString(), account: letter().account }]
  expect(await askApplied(job)).toMatchObject({ made: { what: 'Letter made', at: new Date(NOW - 9 * DAY).toISOString() } })
})

test('a new letter for the same job waits for its own copy or five minutes', async () => {
  await askApplied(job)
  vi.setSystemTime(NOW + 60_000)
  data.history = [letter(job, { createdAt: new Date(NOW + 60_000).toISOString() })]
  expect(await nextQuestion(job)).toBeNull()
  expect(await askApplied(job)).toMatchObject({ kind: 'applied' })
})

test('Not yet comes back at the next copy or download, or the next day', async () => {
  await answer('not_yet', job)
  expect(await nextQuestion(job)).toBeNull()
  expect(await askApplied(job)).toMatchObject({ kind: 'applied' })
})

test('copying asks nothing about a job they already answered, or made nothing for', async () => {
  expect(await askApplied(other)).toBeNull()
  await answer('applied', job)
  expect(await askApplied(job)).toBeNull()
  later(8)
  expect(await askApplied(job)).toBeNull()
  data.checkIns = {}
  await answer('stop', job)
  expect(await askApplied(job)).toBeNull()
})

test('own-key mode sends no request, even with a session', async () => {
  data.session = session
  await answer('applied', job)
  later(7)
  await answer('rejected')
  expect(fetch).not.toHaveBeenCalled()
})

test('deleting a job from History forgets its questions', async () => {
  await answer('applied', job)
  await forgetCheckIns(jobKey(job))
  later(7)
  expect(await nextQuestion(null)).toBeNull()
})

const hosted = (...replies: (object | number)[]) => {
  Object.assign(data, { settings: { provider: 'claude', apiKey: '', mode: 'hosted' }, session })
  for (const r of replies) fetch.mockResolvedValueOnce(typeof r === 'number' ? new Response('{}', { status: r }) : Response.json(r))
}
const sent = () => fetch.mock.calls.map(([, init]) => JSON.parse((init as RequestInit).body as string))

test('on an account, checks where the job stands, then sends only the job and the answer', async () => {
  hosted({ stage: 'applied', appliedAt: null }, { saved: true })
  await answer('applied', job)
  const asked = { title: job.title, company: job.company, url: job.url }
  expect(sent()).toEqual([asked, { ...asked, answer: 'applied' }])
})

test.each([['applied', 1], ['interview', 1], ['no_reply_yet', 0]] as const)('on an account, undoing %s sends %i requests', async (a, count) => {
  hosted({ stage: 'applied', appliedAt: a === 'applied' ? null : '2026-12-20T12:00:00Z' }, { saved: true }, { saved: true })
  const q = await nextQuestion(job)
  await answerQuestion(q!, a)
  await undoAnswer(q!, a)
  expect(sent().slice(2).map(({ answer, undo }) => ({ answer, undo }))).toEqual(Array(count).fill({ answer: a, undo: true }))
})

test("doesn't ask about a job already moved on the board", async () => {
  hosted({ stage: 'interviewing', appliedAt: null })
  expect(await nextQuestion(job)).toBeNull()
  expect(await nextQuestion(job)).toBeNull()
  expect(fetch).toHaveBeenCalledOnce()
})

test('a job already confirmed on the board goes straight to the reply question', async () => {
  const confirmed = { stage: 'applied', appliedAt: '2026-12-20T12:00:00Z' }
  hosted(confirmed, confirmed)
  expect(await nextQuestion(job)).toMatchObject({ kind: 'reply', appliedAt: '2026-12-20T12:00:00Z' })
})

test('a job deleted on the board, or a server that is down, asks nothing', async () => {
  hosted(404)
  expect(await nextQuestion(job)).toBeNull()
  fetch.mockRejectedValueOnce(new Error('offline'))
  expect(await nextQuestion(job)).toBeNull()
})

test('an answer that could not be saved is asked again', async () => {
  hosted({ stage: 'applied', appliedAt: null }, 500, { stage: 'applied', appliedAt: null })
  const q = await nextQuestion(job)
  await expect(answerQuestion(q!, 'applied')).rejects.toThrow()
  expect(await nextQuestion(job)).toMatchObject({ kind: 'applied' })
})

test('an answer or an undo the server did not save is reported, and that job is left alone', async () => {
  const standing = { stage: 'applied', appliedAt: '2026-12-20T12:00:00Z' }
  hosted(standing, { saved: true }, 404)
  const q = (await nextQuestion(job))!
  expect(await answerQuestion(q, 'interview')).toBe(true)
  expect(await undoAnswer(q, 'interview')).toBe(false)
  expect(await nextQuestion(job)).toBeNull()
  data.checkIns = {}
  hosted(standing, { saved: false }, { stage: 'offer', appliedAt: null })
  expect(await answerQuestion((await nextQuestion(job))!, 'no_reply')).toBe(false)
  expect(await nextQuestion(job)).toBeNull()
})

test('a Yes that was saved but whose reply got lost still gets the reply question', async () => {
  hosted({ stage: 'applied', appliedAt: null }, 500, { saved: false }, { stage: 'applied', appliedAt: '2026-12-31T15:00:00Z' })
  const q = (await nextQuestion(job))!
  await expect(answerQuestion(q, 'applied')).rejects.toThrow()
  expect(await answerQuestion(q, 'applied')).toBe(false)
  later(7)
  hosted({ stage: 'applied', appliedAt: '2026-12-31T15:00:00Z' })
  expect(await nextQuestion(null)).toMatchObject({ kind: 'reply' })
})

test('a Yes already given on another computer still gets the reply question a week after that one', async () => {
  hosted({ stage: 'applied', appliedAt: null }, { saved: false }, { stage: 'applied', appliedAt: '2026-12-30T15:00:00Z' })
  expect(await answerQuestion((await nextQuestion(job))!, 'applied')).toBe(false)
  expect(await nextQuestion(job)).toBeNull()
  later(6)
  hosted({ stage: 'applied', appliedAt: '2026-12-30T15:00:00Z' })
  expect(await nextQuestion(null)).toMatchObject({ kind: 'reply', appliedAt: '2026-12-30T15:00:00Z' })
})

test('a job already moved on the board gives way to the next one waiting', async () => {
  data.history = [letter(), letter(other)]
  hosted({ stage: 'applied', appliedAt: null }, { saved: true }, { stage: 'applied', appliedAt: null }, { saved: true })
  await answer('applied', job)
  await answer('applied', other)
  later(7)
  hosted({ stage: 'offer', appliedAt: null }, { stage: 'applied', appliedAt: null })
  expect(await nextQuestion(null)).toMatchObject({ kind: 'reply', job: { company: 'Fern Studio' } })
})

test("a server that doesn't know check-ins yet asks nothing, and saves no answer", async () => {
  const uploaded = { letters: [], tailored: [], failed: [] }
  hosted(uploaded)
  expect(await nextQuestion(job)).toBeNull()
  hosted({ stage: 'applied', appliedAt: null }, uploaded)
  const q = await nextQuestion(job)
  expect(q).toMatchObject({ kind: 'applied' })
  await expect(answerQuestion(q!, 'applied')).rejects.toThrow()
})

test("a job this account doesn't have keeps the answers given with your own key", async () => {
  await answer('applied', job)
  hosted(404)
  expect(await nextQuestion(job)).toBeNull()
  Object.assign(data, { settings: { provider: 'claude', apiKey: 'sk', mode: 'byok' } })
  later(7)
  expect(await nextQuestion(null)).toMatchObject({ kind: 'reply' })
})

test("another account on this browser isn't asked about the first one's applications", async () => {
  hosted({ stage: 'applied', appliedAt: null }, { saved: true })
  await answer('applied', job)
  later(7)
  data.session = { ...session, user: { id: 'user-2' } }
  expect(await nextQuestion(null)).toBeNull()
})
