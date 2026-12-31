import { deleteApplicationFromBackend, ensureValidSession, fetchSavedJobs } from '../lib/auth'
import { delayedRuns } from '../lib/delayed-runs'
import { jobKey } from '../lib/history'
import { deleteFromHistory, deleteFromTailoredHistory, getMode } from '../lib/storage'
import type { JobData } from '../types'

export const DELETE_PORT = 'history-delete'
export const UNDO_MS = 5000

interface DeleteTarget {
  key: string
  serverId: string | null
  job: Pick<JobData, 'url' | 'company' | 'title'>
  localOnly?: boolean
  coverLetterIds: string[]
  tailoredIds: string[]
}

export type DeletePortMessage = { schedule: DeleteTarget } | { cancel: string }
export interface DeleteResult { key: string; error?: string }

// A Pro account can show the same posting twice: its own card, and one for files only in this
// browser. Deleting the second must not take the first one's files (#682).
async function jobsInAccount(t: DeleteTarget, accessToken: string): Promise<string[]> {
  return (await fetchSavedJobs(accessToken))
    .filter((j) => jobKey(j) === jobKey(t.job) && !(t.localOnly && j.coverLetters.length + j.tailoredResumes.length > 0))
    .map((j) => j.id)
}

async function deleteTarget(t: DeleteTarget): Promise<void> {
  const session = t.serverId || (await getMode()) === 'hosted' ? await ensureValidSession() : null
  if (t.serverId && !session) throw new Error('Sign in again in Settings to delete it.')
  if (session) {
    for (const id of t.serverId ? [t.serverId] : await jobsInAccount(t, session.access_token)) {
      await deleteApplicationFromBackend(session.access_token, id)
    }
  }
  // After a server delete, the hidden local copies would otherwise keep their resume file stored (#401).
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
