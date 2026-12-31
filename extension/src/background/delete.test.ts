import { afterEach, beforeEach, expect, test, vi } from 'vitest'

const auth = vi.hoisted(() => ({ deleteApplicationFromBackend: vi.fn(), ensureValidSession: vi.fn(), fetchSavedJobs: vi.fn() }))
const storage = vi.hoisted(() => ({ deleteFromHistory: vi.fn(), deleteFromTailoredHistory: vi.fn(), forgetSavedJobs: vi.fn() }))
vi.mock('../lib/auth', () => auth)
vi.mock('../lib/storage', async (original) => ({ ...(await original<object>()), ...storage }))

import { handleDeletePort, type DeletePortMessage, type DeleteResult } from './delete'

function fakePort() {
  let onMessage: (msg: DeletePortMessage) => void = () => {}
  let onDisconnect: () => void = () => {}
  const results: DeleteResult[] = []
  const port = {
    postMessage: (r: DeleteResult) => results.push(r),
    onMessage: { addListener: (fn: typeof onMessage) => { onMessage = fn } },
    onDisconnect: { addListener: (fn: typeof onDisconnect) => { onDisconnect = fn } },
  } as unknown as chrome.runtime.Port
  handleDeletePort(port)
  return { send: (m: DeletePortMessage) => onMessage(m), close: () => onDisconnect(), results }
}

const job = { url: 'https://jobs.example/1', title: 'Office Manager', company: 'Harbor & Pine' }
const serverTarget = { key: 'job-a', account: 'u1', serverId: 'app-1', job, coverLetterIds: ['cl-1'], tailoredIds: ['tr-1'] }
const localTarget = { ...serverTarget, serverId: null }
const saved = (id: string, url: string, letters: string[] = []) => ({ id, title: 'Office Manager', company: 'Harbor & Pine', url, createdAt: '2026-12-01', coverLetters: letters.map((l) => ({ id: l })), tailoredResumes: [] })

function deleteNow(target: Extract<DeletePortMessage, { schedule: unknown }>['schedule']) {
  const port = fakePort()
  port.send({ schedule: target })
  port.close()
}

afterEach(() => { vi.useRealTimers() })

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ['setTimeout'], shouldAdvanceTime: true })
  auth.ensureValidSession.mockResolvedValue({ access_token: 'token', user: { id: 'u1' } })
  auth.deleteApplicationFromBackend.mockResolvedValue(undefined)
  auth.fetchSavedJobs.mockResolvedValue([saved('app-1', job.url, ['cl-1'])])
})

test('a server delete also removes the local copies, so their resume file can be pruned', async () => {
  auth.deleteApplicationFromBackend.mockResolvedValue(undefined)
  const port = fakePort()
  port.send({ schedule: serverTarget })
  port.close()
  await vi.waitFor(() => expect(storage.deleteFromTailoredHistory).toHaveBeenCalledWith('tr-1'))
  expect(auth.deleteApplicationFromBackend).toHaveBeenCalledWith('token', 'app-1')
  expect(storage.deleteFromHistory).toHaveBeenCalledWith('cl-1')
})

test('a failed server delete keeps the local copies', async () => {
  auth.deleteApplicationFromBackend.mockRejectedValue(new Error('offline'))
  const port = fakePort()
  port.send({ schedule: serverTarget })
  port.close()
  await vi.waitFor(() => expect(auth.deleteApplicationFromBackend).toHaveBeenCalled())
  await new Promise((r) => setTimeout(r, 0))
  expect(storage.deleteFromHistory).not.toHaveBeenCalled()
  expect(storage.deleteFromTailoredHistory).not.toHaveBeenCalled()
})

test("on Free, a delete also deletes the account's job for that posting, and no other (#682)", async () => {
  auth.fetchSavedJobs.mockResolvedValue([saved('app-2', 'https://jobs.example/2'), saved('app-1', 'https://jobs.example/1'), saved('app-1-again', 'https://jobs.example/1')])
  deleteNow(localTarget)
  await vi.waitFor(() => expect(storage.deleteFromTailoredHistory).toHaveBeenCalledWith('tr-1'))
  expect(auth.deleteApplicationFromBackend.mock.calls).toEqual([['token', 'app-1'], ['token', 'app-1-again']])
  expect(storage.deleteFromHistory).toHaveBeenCalledWith('cl-1')
})

test('files the card did not show are unlinked from the deleted job, so History keeps them (#682)', async () => {
  auth.fetchSavedJobs.mockResolvedValue([saved('app-1', job.url)])
  deleteNow(localTarget)
  await vi.waitFor(() => expect(storage.forgetSavedJobs).toHaveBeenCalledWith(['app-1']))
  deleteNow(serverTarget)
  await vi.waitFor(() => expect(storage.forgetSavedJobs).toHaveBeenCalledTimes(2))
})

test.each([['Free', localTarget], ['Pro', { ...serverTarget, serverId: 'app-2' }]])('on %s, a job whose account copy holds files this card did not show is not deleted anywhere (#682)', async (_, target) => {
  auth.fetchSavedJobs.mockResolvedValue([saved('app-1', job.url), saved('app-2', job.url, ['cl-1', 'cl-9'])])
  const port = fakePort()
  port.send({ schedule: target })
  vi.advanceTimersByTime(5000)
  await vi.waitFor(() => expect(port.results).toEqual([{ key: 'job-a', error: 'Your account has more files for this job. Delete it on your dashboard.' }]))
  expect(auth.deleteApplicationFromBackend).not.toHaveBeenCalled()
  expect(storage.deleteFromHistory).not.toHaveBeenCalled()
})

test.each([['signed out', null], ['someone else signed in', { access_token: 'token', user: { id: 'u2' } }]])('%s since the card was shown, nothing is deleted (#682)', async (_, session) => {
  auth.ensureValidSession.mockResolvedValue(session)
  const port = fakePort()
  port.send({ schedule: localTarget })
  vi.advanceTimersByTime(5000)
  await vi.waitFor(() => expect(port.results).toEqual([{ key: 'job-a', error: 'Sign in again in Settings to delete it.' }]))
  expect(auth.fetchSavedJobs).not.toHaveBeenCalled()
  expect(storage.deleteFromHistory).not.toHaveBeenCalled()
})

test('a Pro card whose job is already gone from the account still goes from this browser (#682)', async () => {
  auth.fetchSavedJobs.mockResolvedValue([])
  deleteNow(serverTarget)
  await vi.waitFor(() => expect(storage.deleteFromHistory).toHaveBeenCalledWith('cl-1'))
  expect(auth.deleteApplicationFromBackend).not.toHaveBeenCalled()
})

test("when the account's jobs can't be read, nothing is deleted (#682)", async () => {
  auth.fetchSavedJobs.mockRejectedValue(new Error('offline'))
  deleteNow(localTarget)
  await vi.waitFor(() => expect(auth.fetchSavedJobs).toHaveBeenCalled())
  await new Promise((r) => setTimeout(r, 0))
  expect(auth.deleteApplicationFromBackend).not.toHaveBeenCalled()
  expect(storage.deleteFromHistory).not.toHaveBeenCalled()
})

test('a Pro card of files only in this browser deletes the job from the account only if it holds no other files (#682)', async () => {
  auth.fetchSavedJobs.mockResolvedValue([saved('with-files', job.url, ['cl-9']), saved('empty', job.url)])
  deleteNow({ ...localTarget, localOnly: true })
  await vi.waitFor(() => expect(storage.deleteFromHistory).toHaveBeenCalledWith('cl-1'))
  expect(auth.deleteApplicationFromBackend.mock.calls).toEqual([['token', 'empty']])
})

test('with no account, a delete stays in this browser (#682)', async () => {
  deleteNow({ ...localTarget, account: null })
  await vi.waitFor(() => expect(storage.deleteFromHistory).toHaveBeenCalledWith('cl-1'))
  expect(auth.ensureValidSession).not.toHaveBeenCalled()
})
