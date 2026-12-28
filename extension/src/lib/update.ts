import { runsWith } from './tab-state'

const CHECK_EVERY_MS = 60 * 60 * 1000

export type UpdateState = { pendingUpdate?: string } & Record<string, unknown>

// Reloading stops a run in the background, and a stopped run still counts
// against the user's limit (background/index.ts setCoverJob) (#377).
export function updateReady(state: UpdateState): string | null {
  return runsWith(state, 'loading').length ? null : state.pendingUpdate ?? null
}

// Chrome's docs call checking on a timer a misuse, since Chrome checks every
// few hours itself, so the popup asks at most once an hour (#377).
export async function checkForUpdate(now = Date.now()): Promise<void> {
  const { lastUpdateCheck } = await chrome.storage.local.get('lastUpdateCheck')
  if (typeof lastUpdateCheck === 'number' && now - lastUpdateCheck < CHECK_EVERY_MS) return
  await chrome.storage.local.set({ lastUpdateCheck: now })
  const result = await chrome.runtime.requestUpdateCheck().catch(() => null)
  if (result?.status === 'update_available') await savePendingUpdate(result.version)
}

export async function savePendingUpdate(version: string): Promise<void> {
  await chrome.storage.local.set({ pendingUpdate: version })
}

export async function clearPendingUpdate(): Promise<void> {
  await chrome.storage.local.remove('pendingUpdate')
}
