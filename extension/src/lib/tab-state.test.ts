import { afterEach, describe, expect, test, vi } from 'vitest'
import { forgetAllTabs, forgetStoppedRuns, forgetTab, forgetWaiting, leftPage, runRecords, saveRun } from './tab-state'

function fakeChrome(data: Record<string, unknown>, openTabs: number[] = [], listKeys = true) {
  const local = {
    get: vi.fn(async (keys: string | string[] | null) => keys === null ? { ...data } : Object.fromEntries((Array.isArray(keys) ? keys : [keys]).filter((k) => k in data).map((k) => [k, data[k]]))),
    set: vi.fn(async (items: Record<string, unknown>) => { Object.assign(data, items) }),
    remove: vi.fn(async (keys: string | string[]) => { for (const k of Array.isArray(keys) ? keys : [keys]) delete data[k] }),
    ...(listKeys ? { getKeys: vi.fn(async () => Object.keys(data)) } : {}),
  }
  vi.stubGlobal('chrome', {
    storage: { local },
    tabs: { get: vi.fn(async (id: number) => { if (!openTabs.includes(id)) throw new Error(`No tab with id: ${id}`); return { id } }) },
  })
  return { data, local }
}

afterEach(() => { vi.unstubAllGlobals() })

const loading = { id: 'r', status: 'loading' }
const done = { id: 'd', status: 'done' }

describe('each tab keeps its own screen and runs (#522)', () => {
  test('a run on an open tab is saved under that tab', async () => {
    const { data } = fakeChrome({}, [4])
    await saveRun('coverJob', 4, loading as never)
    expect(data).toEqual({ 'coverJob:4': loading })
  })

  test('a run whose tab closed is not saved again', async () => {
    const { data } = fakeChrome({}, [])
    await saveRun('tailorJob', 4, done as never)
    expect(data).toEqual({})
  })

  test('a tab going to another page drops its waiting letter and keeps the rest of its screen', async () => {
    const { data } = fakeChrome({ 'generatePage:4': { waiting: 'letter', compact: true }, 'generatePage:5': { waiting: 'tailor' } })
    await forgetWaiting(4)
    expect(data).toEqual({ 'generatePage:4': { waiting: null, compact: true }, 'generatePage:5': { waiting: 'tailor' } })
  })

  test('a page starting to load or a new URL counts as leaving; a title change or finished load does not', () => {
    expect([{ status: 'loading' }, { url: 'https://x.example/2' }, { title: 'New' }, { status: 'complete' }].map(leftPage)).toEqual([true, true, false, false])
  })

  test('closing a tab forgets its screen and runs, and nothing else', async () => {
    const { data } = fakeChrome({ 'coverJob:4': done, 'tailorJob:4': done, 'generatePage:4': {}, 'coverJob:5': done, history: [] })
    await forgetTab(4)
    expect(data).toEqual({ 'coverJob:5': done, history: [] })
  })

  test('a new browser session forgets every tab, and the one screen older builds kept', async () => {
    const { data } = fakeChrome({ 'coverJob:4': done, 'generatePage:9': {}, coverJob: done, generatePage: {}, history: [], coverJobs: 1 })
    await forgetAllTabs()
    expect(data).toEqual({ history: [], coverJobs: 1 })
  })

  test('an update keeps each tab\'s screen but drops runs the restart stopped', async () => {
    const { data } = fakeChrome({ 'coverJob:4': done, 'tailorJob:4': loading, 'generatePage:4': { manualDescription: 'pasted' }, coverJob: done, generatePage: {} })
    await forgetStoppedRuns()
    expect(data).toEqual({ 'coverJob:4': done, 'generatePage:4': { manualDescription: 'pasted' } })
  })

  test('run records are read without reading the rest of storage', async () => {
    const { local } = fakeChrome({ 'coverJob:4': done, 'tailorJob:6': loading, 'design:abc': 'big', 'generatePage:4': {} })
    expect(await runRecords()).toEqual({ 'coverJob:4': done, 'tailorJob:6': loading })
    expect(local.get).toHaveBeenCalledWith(['coverJob:4', 'tailorJob:6'])
  })

  test('without a key list, run records still come back alone', async () => {
    fakeChrome({ 'coverJob:4': done, 'design:abc': 'big' }, [], false)
    expect(await runRecords()).toEqual({ 'coverJob:4': done })
  })
})
