import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Experience } from './experience'
import { addFacts, answersOwner, changeAnswers, getAnswers } from './saved-answers'

let data: Record<string, unknown>
beforeEach(() => {
  data = {}
  vi.stubGlobal('chrome', { storage: { local: {
    get: async (k: string) => (k in data ? { [k]: structuredClone(data[k]) } : {}),
    set: async (o: Record<string, unknown>) => { Object.assign(data, o) },
  } } })
  let last: Promise<unknown> = Promise.resolve()
  vi.stubGlobal('navigator', { locks: { request: (_: string, run: () => Promise<unknown>) => (last = last.then(run)) } })
})
afterEach(() => vi.unstubAllGlobals())

const yes = (skill: string) => ({ type: 'answer' as const, skill, have: true })
const skills = (e: Experience) => e.answers.map((a) => a.skill)
const hosted = (id?: string) => Object.assign(data, { settings: { mode: 'hosted' }, session: id && { user: { id }, access_token: 't' } })

test('own-key answers and each account keep their own list', async () => {
  await changeAnswers('own-key', yes('QuickBooks'))
  await changeAnswers('user-1', yes('SAP'))
  expect(skills(await getAnswers('own-key'))).toEqual(['QuickBooks'])
  expect(skills(await getAnswers('user-1'))).toEqual(['SAP'])
  expect(skills(await getAnswers('user-2'))).toEqual([])
})

test('two answers saved at once are both kept', async () => {
  await Promise.all([changeAnswers('own-key', yes('QuickBooks')), changeAnswers('own-key', yes('SAP'))])
  expect(skills(await getAnswers('own-key'))).toEqual(['QuickBooks', 'SAP'])
})

test('the list belongs to the key user, the signed-in account, or nobody', async () => {
  hosted('user-1')
  expect(await answersOwner()).toBe('user-1')
  hosted()
  expect(await answersOwner()).toBeNull()
  data.settings = { mode: 'byok' }
  expect(await answersOwner()).toBe('own-key')
})

test('a run signed in to one account never gets another account\'s facts', async () => {
  const job = { title: 'Clerk', company: 'Lakeside Dental', description: 'QuickBooks needed', url: '' }
  await changeAnswers('user-1', yes('QuickBooks'))
  hosted('user-2')
  expect((await addFacts(['About me', ''], { job, use: 'text' })).notes).toBe('About me')
  hosted('user-1')
  expect((await addFacts(['About me', ''], { job, use: 'text' })).notes).toBe('About me\n\nI have experience with QuickBooks.')
  hosted()
  expect((await addFacts(['About me', ''], { job, use: 'text' })).notes).toBe('About me')
})
