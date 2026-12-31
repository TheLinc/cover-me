import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { applyChange, EMPTY, type Experience, readChange } from './experience'
import { askRepeated, bringAnswers, bringOffer, repeatedSkills, syncAnswers } from './answers-sync'
import type { TailoredHistoryEntry } from '../types'
import { changeAnswers, getAnswers } from './saved-answers'
import { clearSession, saveSession } from './storage'

let data: Record<string, unknown>
let server: Record<string, Experience>
let down: 'offline' | 'busy' | null
let requests: { method: string; user: string; body?: unknown }[]

const session = (id: string) => ({ access_token: `token-${id}`, refresh_token: 'r', expires_at: 2_000_000_000, user: { id, email: `${id}@example.test` } })
const keys = (k: string | string[] | null) => (k === null ? Object.keys(data) : Array.isArray(k) ? k : [k])

beforeEach(() => {
  data = { settings: { mode: 'hosted' }, session: session('user-1') }
  server = {}
  down = null
  requests = []
  vi.stubGlobal('chrome', { storage: { local: {
    get: async (k: string | string[] | null) => Object.fromEntries(keys(k).filter((x) => x in data).map((x) => [x, structuredClone(data[x])])),
    set: async (o: Record<string, unknown>) => { Object.assign(data, structuredClone(o)) },
    remove: async (k: string | string[]) => { for (const x of keys(k)) delete data[x] },
  } } })
  const chains = new Map<string, Promise<unknown>>()
  vi.stubGlobal('navigator', { locks: { request: (name: string, run: () => Promise<unknown>) => {
    const next = (chains.get(name) ?? Promise.resolve()).then(run)
    chains.set(name, next.catch(() => {}))
    return next
  } } })
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit = {}) => {
    if (!url.includes('/functions/v1/experience')) throw new Error(`unexpected ${url}`)
    if (down === 'offline') throw new TypeError('Failed to fetch')
    const user = String(new Headers(init.headers).get('Authorization')).replace('Bearer token-', '')
    const method = init.method ?? 'GET'
    const body = init.body ? JSON.parse(String(init.body)) : undefined
    requests.push({ method, user, ...(body && { body }) })
    if (down === 'busy') return Response.json({ error: 'Busy, try again', code: 'BUSY' }, { status: 409 })
    if (method === 'GET') return Response.json(server[user] ?? EMPTY)
    const change = readChange(body)
    if (!change) return Response.json({ error: 'Invalid change' }, { status: 400 })
    const result = applyChange(server[user] ?? EMPTY, change)
    if (result === 'full') return Response.json({ error: 'Your list is full', code: 'FULL' }, { status: 409 })
    server[user] = result.next
    return Response.json(result.next)
  }))
})
afterEach(() => vi.unstubAllGlobals())

const yes = (skill: string) => ({ type: 'answer' as const, skill, have: true })
const skills = (e: Experience) => e.answers.map((a) => a.skill)

test('an answer given in the extension is saved to the account', async () => {
  await changeAnswers('user-1', yes('QuickBooks'))
  await syncAnswers()
  expect(skills(server['user-1'])).toEqual(['QuickBooks'])
  expect(skills(await getAnswers('user-1'))).toEqual(['QuickBooks'])
})

test('an answer given on the website reaches the extension', async () => {
  server['user-1'] = { answers: [{ skill: 'SAP', have: true, jobs: [] }], asked: ['Gusto'] }
  await syncAnswers()
  expect(await getAnswers('user-1')).toEqual(server['user-1'])
})

test('changes go in the order they were made', async () => {
  await changeAnswers('user-1', yes('QuickBooks'))
  await changeAnswers('user-1', { type: 'forget', skill: 'QuickBooks', have: true })
  await changeAnswers('user-1', yes('SAP'))
  await syncAnswers()
  expect(requests.map((r) => (r.body as { type?: string })?.type)).toEqual(['answer', 'forget', 'answer'])
  expect(skills(server['user-1'])).toEqual(['SAP'])
})

test('an answer given offline is sent once the extension is back online', async () => {
  down = 'offline'
  await changeAnswers('user-1', yes('QuickBooks'))
  await syncAnswers()
  expect(server['user-1']).toBeUndefined()
  expect(skills(await getAnswers('user-1'))).toEqual(['QuickBooks'])
  down = null
  await syncAnswers()
  expect(skills(server['user-1'])).toEqual(['QuickBooks'])
})

test('a busy account keeps the change for next time, and one the server refuses is dropped', async () => {
  down = 'busy'
  await changeAnswers('user-1', yes('QuickBooks'))
  await syncAnswers()
  down = null
  data.savedAnswers = { 'user-1': { ...(data.savedAnswers as Record<string, object>)['user-1'], unsent: [{ type: 'answer', skill: '', have: true }, yes('QuickBooks')] } }
  await syncAnswers()
  expect(skills(server['user-1'])).toEqual(['QuickBooks'])
  expect((data.savedAnswers as Record<string, { unsent: unknown[] }>)['user-1'].unsent).toEqual([])
})

test('a change whose reply was lost is sent again and gives the same list', async () => {
  await changeAnswers('user-1', yes('QuickBooks'))
  await syncAnswers()
  const before = structuredClone(server['user-1'])
  data.savedAnswers = { 'user-1': { list: EMPTY, unsent: [yes('QuickBooks')] } }
  await syncAnswers()
  expect(server['user-1']).toEqual(before)
  expect(await getAnswers('user-1')).toEqual(before)
})

test('an answer saved while a request is out is kept', async () => {
  await changeAnswers('user-1', yes('QuickBooks'))
  const real = vi.mocked(fetch).getMockImplementation()!
  vi.mocked(fetch).mockImplementationOnce(async (url, init) => {
    const reply = await real(url, init)
    await changeAnswers('user-1', yes('SAP'))
    down = 'offline'
    return reply
  })
  await syncAnswers()
  expect(skills(await getAnswers('user-1'))).toEqual(['QuickBooks', 'SAP'])
  down = null
  await syncAnswers()
  expect(skills(server['user-1'])).toEqual(['QuickBooks', 'SAP'])
})

test('with an own key nothing is sent', async () => {
  data.settings = { mode: 'byok' }
  await changeAnswers('own-key', yes('QuickBooks'))
  await syncAnswers()
  expect(fetch).not.toHaveBeenCalled()
})

test('a reply that comes back after signing out does not put the list back', async () => {
  await changeAnswers('user-1', yes('QuickBooks'))
  vi.mocked(fetch).mockImplementationOnce(async () => {
    delete data.session
    return Response.json({ answers: [{ skill: 'QuickBooks', have: true, jobs: [] }], asked: [] })
  })
  data.savedAnswers = { 'user-1': { list: EMPTY, unsent: [yes('QuickBooks')] } }
  await syncAnswers()
  expect(await getAnswers('user-1')).toEqual(EMPTY)
})

test('signing out takes the list off the computer, and an unsent answer goes once they sign back in', async () => {
  await syncAnswers()
  down = 'offline'
  await changeAnswers('user-1', yes('QuickBooks'))
  await clearSession()
  expect(JSON.stringify(data.savedAnswers)).not.toContain('"list":{"answers":[{')
  await saveSession(session('user-1'))
  down = null
  await syncAnswers()
  expect(skills(server['user-1'])).toEqual(['QuickBooks'])
  expect(skills(await getAnswers('user-1'))).toEqual(['QuickBooks'])
})

const made = (company: string, gaps: string[], countsFor?: string) => ({
  id: crypto.randomUUID(), createdAt: '', job: { title: 'Office Manager', company, description: '', url: '' },
  resume: { atsGaps: gaps, atsRequirements: ['CPA license'] }, ...(countsFor && { countsFor }),
}) as unknown as TailoredHistoryEntry

test('a skill missing for two different jobs is a question for the account', () => {
  const history = [made('Harbor & Pine', ['QuickBooks', 'Tableau or Power BI', 'CPA license']), made('Lakeside Dental', ['quickbooks', 'Power BI', 'CPA license'])]
  for (const e of history) e.countsFor = 'user-1'
  expect(repeatedSkills(history, 'user-1', EMPTY)).toEqual(['QuickBooks', 'Power BI'])
})

test('the same job twice, another account, or a resume from before the update add nothing', () => {
  expect(repeatedSkills([made('Harbor & Pine', ['QuickBooks'], 'user-1'), made('Harbor & Pine', ['QuickBooks'], 'user-1')], 'user-1', EMPTY)).toEqual([])
  expect(repeatedSkills([made('Harbor & Pine', ['QuickBooks'], 'user-1'), made('Lakeside Dental', ['QuickBooks'], 'user-2')], 'user-1', EMPTY)).toEqual([])
  expect(repeatedSkills([made('Harbor & Pine', ['QuickBooks'], 'user-1'), made('Lakeside Dental', ['QuickBooks'])], 'user-1', EMPTY)).toEqual([])
})

test('a skill already answered or asked, a credential and years are left out', () => {
  const gaps = ['QuickBooks', 'SAP', 'Gusto', 'Notary certificate', '3+ years of Excel']
  const history = [made('Harbor & Pine', gaps, 'user-1'), made('Lakeside Dental', gaps, 'user-1')]
  const known = { answers: [{ skill: 'quickbooks', have: false, jobs: [] }], asked: ['SAP'] }
  expect(repeatedSkills(history, 'user-1', known)).toEqual(['Gusto'])
})

test('after a resume, only the repeated skill names are sent', async () => {
  data.tailoredHistory = [made('Harbor & Pine', ['QuickBooks', 'SAP'], 'user-1'), made('Lakeside Dental', ['QuickBooks'], 'user-1')]
  await askRepeated('user-1')
  expect(requests.filter((r) => r.method === 'POST').map((r) => r.body)).toEqual([{ type: 'asked', skills: ['QuickBooks'] }])
  expect(server['user-1'].asked).toEqual(['QuickBooks'])
  await askRepeated('user-1')
  expect(requests.filter((r) => r.method === 'POST')).toHaveLength(1)
})

const posts = () => requests.filter((r) => r.method === 'POST').map((r) => r.body)
const answer = (skill: string, have = true) => ({ skill, have, jobs: have ? [{ company: 'Harbor & Pine', title: 'Office Manager', did: 'ran invoicing' }] : [] })

test('answers an account kept here before this update are used, not sent until a yes', async () => {
  data.savedAnswers = { 'user-1': { list: { answers: [answer('QuickBooks')], asked: [] } } }
  server['user-1'] = { answers: [answer('SAP')], asked: [] }
  await syncAnswers()
  expect(posts()).toEqual([])
  expect(skills(await getAnswers('user-1'))).toEqual(['SAP', 'QuickBooks'])
  expect(await bringOffer()).toEqual({ owner: 'user-1', skills: ['QuickBooks'] })
  data.session = session('user-2')
  expect(skills(await getAnswers('user-2'))).toEqual([])
  expect(await bringOffer()).toBeNull()
})

test('own-key answers are offered once to an account, counting only skills it lacks', async () => {
  data.savedAnswers = { 'own-key': { list: { answers: [answer('QuickBooks'), answer('SAP', false), answer('Gusto')], asked: [] } } }
  server['user-1'] = { answers: [answer('gusto', false)], asked: [] }
  expect(await bringOffer()).toBeNull()
  await syncAnswers()
  expect(await bringOffer()).toEqual({ owner: 'user-1', skills: ['QuickBooks', 'SAP'] })
  await bringAnswers('user-1', true)
  await syncAnswers()
  expect(posts().map((b) => (b as { skill: string }).skill)).toEqual(['QuickBooks', 'SAP'])
  expect(server['user-1'].answers.map((a) => [a.skill, a.have])).toEqual([['gusto', false], ['QuickBooks', true], ['SAP', false]])
  expect(server['user-1'].answers[1].jobs).toEqual(answer('QuickBooks').jobs)
  expect(await bringOffer()).toBeNull()
  expect(skills(await getAnswers('own-key'))).toEqual(['QuickBooks', 'SAP', 'Gusto'])
})

test('a no sends nothing and is not asked again', async () => {
  data.savedAnswers = { 'own-key': { list: { answers: [answer('QuickBooks')], asked: [] } } }
  await syncAnswers()
  await bringAnswers('user-1', false)
  await syncAnswers()
  expect(posts()).toEqual([])
  expect(await bringOffer()).toBeNull()
})

test('with an own key there is nothing to bring', async () => {
  data.settings = { mode: 'byok' }
  data.savedAnswers = { 'own-key': { list: { answers: [answer('QuickBooks')], asked: [] } } }
  expect(await bringOffer()).toBeNull()
})

test('an answer kept here stays here when it is changed, even after a no', async () => {
  data.savedAnswers = { 'user-1': { list: { answers: [answer('QuickBooks'), answer('SAP')], asked: [] } } }
  await syncAnswers()
  await bringAnswers('user-1', false)
  await changeAnswers('user-1', { type: 'removeJob', skill: 'QuickBooks', company: 'Harbor & Pine', title: 'Office Manager' })
  await changeAnswers('user-1', { type: 'answer', skill: 'SAP', have: true, jobs: [{ company: 'Lakeside Dental', title: '' }] })
  await syncAnswers()
  expect(posts()).toEqual([])
  expect(skills(await getAnswers('user-1'))).toEqual(['SAP'])
  expect((await getAnswers('user-1')).answers[0].jobs.map((j) => j.company)).toEqual(['Harbor & Pine', 'Lakeside Dental'])
})

test('removing an answer kept here and then undoing it keeps it here', async () => {
  data.savedAnswers = { 'user-1': { list: { answers: [answer('QuickBooks')], asked: [] } } }
  await syncAnswers()
  await changeAnswers('user-1', { type: 'removeJob', skill: 'QuickBooks', company: 'Harbor & Pine', title: 'Office Manager' })
  await changeAnswers('user-1', { type: 'answer', skill: 'QuickBooks', have: true, jobs: answer('QuickBooks').jobs })
  await syncAnswers()
  expect(posts()).toEqual([])
  expect(skills(await getAnswers('user-1'))).toEqual(['QuickBooks'])
})

test('once the account has a skill also kept here, its copy is the only one', async () => {
  data.savedAnswers = { 'user-1': { list: { answers: [answer('Excel')], asked: [] } } }
  server['user-1'] = { answers: [{ skill: 'Excel', have: true, jobs: [{ company: 'Lakeside Dental', title: '', did: '' }] }], asked: [] }
  await syncAnswers()
  await changeAnswers('user-1', { type: 'removeJob', skill: 'Excel', company: 'Lakeside Dental', title: '' })
  expect(skills(await getAnswers('user-1'))).toEqual([])
  await changeAnswers('user-1', { type: 'answer', skill: 'Excel', have: true, jobs: [{ company: 'Lakeside Dental', title: '' }] })
  await syncAnswers()
  expect(skills(server['user-1'])).toEqual(['Excel'])
})

test('a reply that is not a list is not stored', async () => {
  await changeAnswers('user-1', yes('QuickBooks'))
  vi.mocked(fetch).mockImplementationOnce(async () => new Response('<html>proxy error</html>', { status: 200 }))
  await syncAnswers()
  vi.mocked(fetch).mockImplementationOnce(async () => Response.json({ answers: [] }))
  await syncAnswers()
  expect(skills(await getAnswers('user-1'))).toEqual(['QuickBooks'])
})

test('signing out keeps answers an account kept here before this update', async () => {
  data.savedAnswers = { 'user-1': { list: { answers: [answer('QuickBooks')], asked: [] } } }
  await clearSession()
  await saveSession(session('user-1'))
  expect(skills(await getAnswers('user-1'))).toEqual(['QuickBooks'])
})

test('a yes made for one account never brings answers to the account signed in since', async () => {
  data.savedAnswers = { 'own-key': { list: { answers: [answer('QuickBooks')], asked: [] } } }
  await syncAnswers()
  data.session = session('user-2')
  await bringAnswers('user-1', true)
  await syncAnswers()
  expect(posts()).toEqual([])
})

test('own-key answers one account brought along are not offered to the next', async () => {
  data.savedAnswers = { 'own-key': { list: { answers: [answer('QuickBooks')], asked: [] } } }
  await syncAnswers()
  await bringAnswers('user-1', true)
  data.session = session('user-2')
  await syncAnswers()
  expect(await bringOffer()).toBeNull()
})
