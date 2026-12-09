// Each browser tab keeps its own Generate screen and runs, so a letter for one
// posting never shows on another tab (#522). Tab ids last one browser session.
export type RunKind = 'coverJob' | 'tailorJob'

export const runKey = (kind: RunKind, tabId: number) => `${kind}:${tabId}`
export const pageKey = (tabId: number) => `generatePage:${tabId}`

const TAB_KEY = /^(coverJob|tailorJob|generatePage):\d+$/
const RUN_KEY = /^(coverJob|tailorJob):\d+$/
const BEFORE_TABS = ['coverJob', 'tailorJob', 'generatePage']

export const isRunKey = (key: string) => RUN_KEY.test(key)

export function runsWith(items: Record<string, unknown>, status: string): string[] {
  return Object.keys(items).filter((k) => isRunKey(k) && (items[k] as { status?: string } | undefined)?.status === status)
}

export async function forgetTab(tabId: number): Promise<void> {
  await chrome.storage.local.remove([runKey('coverJob', tabId), runKey('tailorJob', tabId), pageKey(tabId)])
}

export async function forgetAllTabs(): Promise<void> {
  const all = await chrome.storage.local.get(null)
  await chrome.storage.local.remove([...Object.keys(all).filter((k) => TAB_KEY.test(k)), ...BEFORE_TABS])
}
