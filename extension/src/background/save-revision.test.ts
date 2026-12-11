import { beforeEach, expect, test, vi } from 'vitest'
import type { CoverLetter } from '../types'

const auth = vi.hoisted(() => ({ ensureValidSession: vi.fn(), updateLetterOnBackend: vi.fn() }))
const storage = vi.hoisted(() => ({ setEntryAccounts: vi.fn() }))
vi.mock('../lib/auth', () => auth)
vi.mock('../lib/storage', () => storage)

import { saveRevisionToAccount } from './save-revision'

const entry: CoverLetter = {
  id: 'l1',
  job: { title: 'Nurse', company: 'Mercy', description: 'x', url: '' },
  letter: 'Dear team, now with ACLS',
  createdAt: '2026-12-01T00:00:00.000Z',
  saveTo: 'user-a',
}

beforeEach(() => {
  vi.clearAllMocks()
  auth.ensureValidSession.mockResolvedValue({ access_token: 'token-a', user: { id: 'user-a' } })
  auth.updateLetterOnBackend.mockResolvedValue(undefined)
})

test("the updated letter goes to the account that saved it", async () => {
  await saveRevisionToAccount({ ...entry, account: 'user-a' })
  expect(auth.updateLetterOnBackend).toHaveBeenCalledWith('token-a', { ...entry, account: 'user-a' })
  expect(storage.setEntryAccounts).not.toHaveBeenCalled()
})

test('an entry the account had not confirmed is marked for the signed-in user after the send', async () => {
  await saveRevisionToAccount(entry)
  expect(auth.updateLetterOnBackend).toHaveBeenCalledWith('token-a', entry)
  expect(storage.setEntryAccounts).toHaveBeenCalledWith({ letters: { l1: 'user-a' } })
})

test('another signed-in account never gets the letter', async () => {
  auth.ensureValidSession.mockResolvedValue({ access_token: 'token-b', user: { id: 'user-b' } })
  await saveRevisionToAccount(entry)
  expect(auth.updateLetterOnBackend).not.toHaveBeenCalled()
})

test('signed out, nothing is sent', async () => {
  auth.ensureValidSession.mockResolvedValue(null)
  await saveRevisionToAccount(entry)
  expect(auth.updateLetterOnBackend).not.toHaveBeenCalled()
})

test('a letter saved from History, with no saveTo, still gets its update', async () => {
  const saved = { ...entry, saveTo: undefined, account: 'user-a' }
  await saveRevisionToAccount(saved)
  expect(auth.updateLetterOnBackend).toHaveBeenCalledWith('token-a', saved)
})

test('an own-key letter, held by no account, sends nothing', async () => {
  await saveRevisionToAccount({ ...entry, saveTo: undefined })
  expect(auth.ensureValidSession).not.toHaveBeenCalled()
  expect(auth.updateLetterOnBackend).not.toHaveBeenCalled()
})

test('a failed send leaves the entry unconfirmed, so History saves it again later', async () => {
  auth.updateLetterOnBackend.mockRejectedValue(new Error('offline'))
  await expect(saveRevisionToAccount(entry)).rejects.toThrow('offline')
  expect(storage.setEntryAccounts).not.toHaveBeenCalled()
})
