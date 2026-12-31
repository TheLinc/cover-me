import { deleteApplicationFromBackend, ensureValidSession, fetchSavedJobs, type SavedJob } from '../lib/auth'
import { delayedRuns } from '../lib/delayed-runs'
import { jobKey } from '../lib/history'
import { deleteFromHistory, deleteFromTailoredHistory, forgetSavedJobs } from '../lib/storage'
import type { JobData } from '../types'

export const DELETE_PORT = 'history-delete'
export const UNDO_MS = 5000

interface DeleteTarget {
  key: string
  account: string | null
  serverId: string | null
  job: Pick<JobData, 'url' | 'company' | 'title'>
  localOnly?: boolean
  coverLetterIds: string[]
  tailoredIds: string[]
}

export type DeletePortMessage = { schedule: DeleteTarget } | { cancel: string }
export interface DeleteResult { key: string; error?: string }

// The account can hold files this card doesn't show: made on another computer on Pro, finished since it was drawn,
// or on the Pro card beside one for files only in this browser. They must not go with it (#682).
async function jobsInAccount(t: DeleteTarget, accessToken: string): Promise<string[]> {
  const shown = new Set([...t.coverLetterIds, ...t.tailoredIds])
  const hasMore = (j: SavedJob) => [...j.coverLetters, ...j.tailoredResumes].some((e) => !shown.has(e.id))
  const jobs = (await fetchSavedJobs(accessToken)).filter((j) => (t.serverId ? j.id === t.serverId : jobKey(j) === jobKey(t.job)))
  if (!t.localOnly && jobs.some(hasMore)) throw new Error('Your account has more files for this job. Delete it on your dashboard.')
  return jobs.filter((j) => !hasMore(j)).map((j) => j.id)
}

async function deleteTarget(t: DeleteTarget): Promise<void> {
  if (t.account) {
    const session = await ensureValidSession()
    if (session?.user.id !== t.account) throw new Error('Sign in again in Settings to delete it.')
    const ids = await jobsInAccount(t, session.access_token)
    for (const id of ids) await deleteApplicationFromBackend(session.access_token, id)
    // A letter finished after the card was drawn isn't on it, and would look deleted on the dashboard (#682).
    await forgetSavedJobs(ids)
  }
  for (const id of t.coverLetterIds) await deleteFromHistory(id)
  for (const id of t.tailoredIds) await deleteFromTailoredHistory(id)
}

// The worker runs History deletes, so one still finishes when the popup
// closes during its undo window: the port's disconnect runs it at once (#342).
export function handleDeletePort(port: chrome.runtime.Port) {
  let open = true
  const runs = delayedRuns(UNDO_MS, (key, error) => {
    if (open) port.postMessage({ key, error } satisfies DeleteResult)
  })
  port.onMessage.addListener((msg: DeletePortMessage) => {
    if ('schedule' in msg) runs.schedule(msg.schedule.key, () => deleteTarget(msg.schedule))
    else runs.cancel(msg.cancel)
  })
  port.onDisconnect.addListener(() => { open = false; runs.flush() })
}
