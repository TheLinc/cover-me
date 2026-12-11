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

test('a letter whose first save never landed is marked saved once it is', async () => {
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
