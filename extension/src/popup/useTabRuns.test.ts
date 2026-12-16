import { parseHTML } from 'linkedom'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useTabRuns, type OtherTabRun } from './useTabRuns'

type Listener = (...args: never[]) => void
let storageChanged: Listener
let tabActivated: Listener
let focusChanged: Listener
let front = 1
let seen: OtherTabRun[]
let unmount: () => void

const run = (status: string) => ({ id: 'r', status, startedAt: 1, job: { company: 'Contoso' } })

function Probe({ current }: { current: number }) {
  seen = useTabRuns(current).others
  return null
}

beforeEach(async () => {
  const { window, document } = parseHTML('<!doctype html><html><body><div id="root"></div></body></html>')
  Object.assign(globalThis, { window, document, IS_REACT_ACT_ENVIRONMENT: true })
  vi.stubGlobal('chrome', {
    storage: {
      local: { get: vi.fn(async () => ({ 'coverJob:2': run('loading') })), getKeys: vi.fn(async () => ['coverJob:2']) },
      onChanged: { addListener: (l: Listener) => { storageChanged = l }, removeListener: () => {} },
    },
    tabs: {
      query: vi.fn(async () => [{ id: front }]),
      onActivated: { addListener: (l: Listener) => { tabActivated = l }, removeListener: () => {} },
    },
    windows: { onFocusChanged: { addListener: (l: Listener) => { focusChanged = l }, removeListener: () => {} } },
  })
  front = 1
  const root = createRoot(document.getElementById('root') as unknown as HTMLElement)
  unmount = () => root.unmount()
  await act(async () => { root.render(createElement(Probe, { current: 1 })) })
})

afterEach(() => {
  act(() => unmount())
  vi.unstubAllGlobals()
})

const finish = () => act(async () => {
  ;(storageChanged as (c: unknown, a: string) => void)({ 'coverJob:2': { oldValue: run('loading'), newValue: run('done') } }, 'local')
})
const bringUp = (tabId: number) => act(async () => { front = tabId; (tabActivated as () => void)() })
const switchWindow = (tabId: number) => act(async () => { front = tabId; (focusChanged as () => void)() })

// The panel stays on tab 1 throughout, as a panel opened from the icon does (#522).
it('announces a letter that finished on a tab the user is not looking at', async () => {
  await finish()
  expect(seen).toEqual([expect.objectContaining({ tabId: 2, ready: true })])
})

it("doesn't announce a letter the user watched finish on its own tab", async () => {
  await bringUp(2)
  await finish()
  await bringUp(1)
  expect(seen).toEqual([])
})

it('stops announcing a ready letter once the user brings up its tab', async () => {
  await finish()
  await bringUp(2)
  await bringUp(1)
  expect(seen).toEqual([])
})

it('announces a letter that finished in another window after the user came back', async () => {
  await switchWindow(2)
  await switchWindow(1)
  await finish()
  expect(seen).toEqual([expect.objectContaining({ tabId: 2, ready: true })])
})

it('stops announcing once Show brings up the tab in another window and the user comes back', async () => {
  await finish()
  await switchWindow(2)
  await switchWindow(1)
  expect(seen).toEqual([])
})

it('a tab switch in a window the user is not in leaves what they see unchanged', async () => {
  await act(async () => { (tabActivated as () => void)() })
  await finish()
  expect(seen).toEqual([expect.objectContaining({ tabId: 2, ready: true })])
  expect(chrome.tabs.query).toHaveBeenLastCalledWith({ active: true, lastFocusedWindow: true })
})
