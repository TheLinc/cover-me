import { afterEach, describe, expect, test, vi } from 'vitest'
import { addToHistory, forgetSavedJobs, getHistory, getTailoredHistory, getUploadAsked, isDeleteWarningOff, markUploadAsked, setEntryAccounts, setSavedJobs, turnOffDeleteWarning } from './storage'

function fakeLocal(data: Record<string, unknown> = {}) {
  vi.stubGlobal('chrome', { storage: { local: {
    get: async (k: string | string[]) => Object.fromEntries((Array.isArray(k) ? k : [k]).filter((key) => key in data).map((key) => [key, data[key]])),
    set: async (o: Record<string, unknown>) => { Object.assign(data, o) },
  } } })
  return data
}

const job = { title: 'Engineer', company: 'Northwind', url: 'https://jobs.example/1', description: 'x' }
const resume = { name: 'Pat', phone: '', email: '', website: '', experience: [], education: [] }

afterEach(() => vi.unstubAllGlobals())

describe('which account holds each local entry', () => {
  test('setEntryAccounts marks only the IDs given', async () => {
    fakeLocal({
      history: [{ id: 'l1', job, letter: 'x', createdAt: 'a' }, { id: 'l2', job, letter: 'x', createdAt: 'b' }],
      tailoredHistory: [{ id: 't1', job, resume, createdAt: 'a' }],
    })
    await setEntryAccounts({ letters: { l1: 'me' }, tailored: { t1: 'other' } })
    expect((await getHistory()).map((e) => e.account)).toEqual(['me', undefined])
    expect((await getTailoredHistory()).map((e) => e.account)).toEqual(['other'])
  })

  test("setSavedJobs marks only the IDs given, and leaves a list it doesn't change alone (#682)", async () => {
    fakeLocal({
      history: [{ id: 'l1', job, letter: 'x', createdAt: 'a' }, { id: 'l2', job, letter: 'x', createdAt: 'b' }],
      tailoredHistory: [{ id: 't1', job, resume, createdAt: 'a' }],
    })
    const set = vi.spyOn(chrome.storage.local, 'set')
    await setSavedJobs({ l2: { id: 'j1', account: 'me' } })
    expect((await getHistory()).map((e) => e.savedJob)).toEqual([undefined, { id: 'j1', account: 'me' }])
    expect(set.mock.calls.map((c) => Object.keys(c[0]))).toEqual([['history']])
  })

  test('forgetSavedJobs unlinks only the entries of the deleted jobs, and keeps whose they are (#682)', async () => {
    fakeLocal({
      history: [{ id: 'l1', job, letter: 'x', createdAt: 'a', savedJob: { id: 'j1', account: 'me' } }],
      tailoredHistory: [{ id: 't1', job, resume, createdAt: 'a', savedJob: { id: 'j1', account: 'me' } }, { id: 't2', job, resume, createdAt: 'a', savedJob: { id: 'j2', account: 'me' } }],
    })
    await forgetSavedJobs(['j1'])
    expect([...(await getHistory()), ...(await getTailoredHistory())].map((e) => e.savedJob)).toEqual([{ account: 'me' }, { account: 'me' }, { id: 'j2', account: 'me' }])
  })

  test('a letter that finishes while entries are being linked is kept (#682)', async () => {
    const data = fakeLocal({ history: [{ id: 'l1', job, letter: 'x', createdAt: 'a' }] })
    let last: Promise<unknown> = Promise.resolve()
    vi.stubGlobal('navigator', { locks: { request: (_: string, run: () => Promise<unknown>) => (last = last.then(run)) } })
    await Promise.all([
      setSavedJobs({ l1: { id: 'j1', account: 'me' } }),
      addToHistory({ id: 'l2', job, letter: 'x', createdAt: 'b' }),
    ])
    expect((data.history as { id: string; savedJob?: object }[]).map((e) => [e.id, !!e.savedJob])).toEqual([['l2', false], ['l1', true]])
  })

  test('setEntryAccounts writes only the lists it changes', async () => {
    const data = fakeLocal({ history: [{ id: 'l1', job, letter: 'x', createdAt: 'a' }], tailoredHistory: [] })
    const set = vi.spyOn(chrome.storage.local, 'set')
    await setEntryAccounts({ letters: { l1: 'me' } })
    expect(set.mock.calls.map((c) => Object.keys(c[0]))).toEqual([['history']])
    await setEntryAccounts({ letters: { nope: 'me' }, tailored: {} })
    await setEntryAccounts({ letters: { l1: 'me' } })
    expect(set).toHaveBeenCalledTimes(1)
    expect((data.history as { account?: string }[])[0].account).toBe('me')
  })

  test('remembers which accounts answered the upload prompt', async () => {
    fakeLocal()
    expect(await getUploadAsked()).toEqual([])
    await markUploadAsked('me')
    await markUploadAsked('me')
    expect(await getUploadAsked()).toEqual(['me'])
  })

  test('turning off the delete question counts for that account only (#682)', async () => {
    fakeLocal()
    expect(await isDeleteWarningOff('me')).toBe(false)
    await turnOffDeleteWarning('me')
    await turnOffDeleteWarning('you')
    expect(await Promise.all(['me', 'you', 'other'].map(isDeleteWarningOff))).toEqual([true, true, false])
  })
})
