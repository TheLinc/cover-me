import type { CoverJob, TailorJob } from '../types'

export type RunKind = 'coverJob' | 'tailorJob'

export const runKey = (kind: RunKind, tabId: number) => `${kind}:${tabId}`
export const pageKey = (tabId: number) => `generatePage:${tabId}`

// The panel belongs to the tab it was opened on, not the window, so it shows only there,
// and opening it with the toolbar button lets it read that tab (#522). Called inside the click,
// since Chrome opens a panel only then.
export function openPanel(tabId: number): Promise<void> {
  chrome.sidePanel.setOptions({ tabId, path: `src/popup/index.html?tab=${tabId}`, enabled: true }).catch(() => {})
  return chrome.sidePanel.open({ tabId })
}

const TAB_KEY = /^(coverJob|tailorJob|generatePage):\d+$/
const RUN_KEY = /^(coverJob|tailorJob):\d+$/
const BEFORE_TABS = ['coverJob', 'tailorJob', 'generatePage']

export const isRunKey = (key: string) => RUN_KEY.test(key)

export function runsWith(items: Record<string, unknown>, status: string): string[] {
  return Object.keys(items).filter((k) => isRunKey(k) && (items[k] as { status?: string } | undefined)?.status === status)
}

// Stored so a run survives the panel closing (https://github.com/TheLinc/cover-me/commit/9f4ea308).
// A closed tab's keys are already gone, and writing would bring back a run no tab can show (#522).
export async function saveRun(kind: RunKind, tabId: number, run: CoverJob | TailorJob): Promise<void> {
  if (await chrome.tabs.get(tabId).then(() => true, () => false)) await chrome.storage.local.set({ [runKey(kind, tabId)]: run })
}

export async function forgetTab(tabId: number): Promise<void> {
  await chrome.storage.local.remove([runKey('coverJob', tabId), runKey('tailorJob', tabId), pageKey(tabId)])
}

// A letter waiting for access was asked for on the page that was showing, not
// the one the tab goes to next (#522).
export const leftPage = (change: chrome.tabs.TabChangeInfo) => change.status === 'loading' || !!change.url

export async function forgetWaiting(tabId: number): Promise<void> {
  const key = pageKey(tabId)
  const { [key]: page } = await chrome.storage.local.get(key)
  if ((page as { waiting?: unknown } | undefined)?.waiting) await chrome.storage.local.set({ [key]: { ...page, waiting: null } })
}

// Tab ids last one browser session (#522).
export async function forgetAllTabs(): Promise<void> {
  const all = await chrome.storage.local.get(null)
  await chrome.storage.local.remove([...Object.keys(all).filter((k) => TAB_KEY.test(k)), ...BEFORE_TABS])
}

// An update restarts the worker, which ends its runs, but tab ids carry over (#522).
export async function forgetStoppedRuns(): Promise<void> {
  await chrome.storage.local.remove([...runsWith(await runRecords(), 'loading'), ...BEFORE_TABS])
}

type KeyList = { getKeys?: () => Promise<string[]> }

// Storage also holds Word files; Chrome 130+ lists its keys, so only the runs are read (#522).
export async function runRecords(): Promise<Record<string, unknown>> {
  const keys = await (chrome.storage.local as KeyList).getKeys?.()
  const items = await chrome.storage.local.get(keys ? keys.filter(isRunKey) : null)
  return Object.fromEntries(Object.entries(items).filter(([k]) => isRunKey(k)))
}
