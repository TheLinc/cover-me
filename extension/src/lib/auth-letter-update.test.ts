import { afterEach, expect, test, vi } from 'vitest'
import { updateLetterOnBackend } from './auth'
import type { CoverLetter } from '../types'

afterEach(() => vi.unstubAllGlobals())

const entry: CoverLetter = {
  id: '6f1c2a9e-1b7d-4c55-9a0e-3d2f8b4e7c11',
  job: { title: 'Nurse', company: 'Mercy', description: 'x', url: 'https://jobs.example.com/1' },
  letter: 'Dear team, now with ACLS',
  createdAt: '2026-12-01T00:00:00.000Z',
}

test('updateLetterOnBackend replaces the saved letter\'s text', async () => {
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => new Response('{"success":true}', { status: 200 }))
  vi.stubGlobal('fetch', fetchMock)
  await updateLetterOnBackend('token', entry)
  expect(fetchMock).toHaveBeenCalledTimes(1)
  const [url, init] = fetchMock.mock.calls[0]
  expect(url).toMatch(/\/functions\/v1\/letters\?id=6f1c2a9e-1b7d-4c55-9a0e-3d2f8b4e7c11$/)
  expect(init.method).toBe('PATCH')
  expect(JSON.parse(init.body as string)).toEqual({ letter: 'Dear team, now with ACLS' })
})

test('a letter the account never got is saved whole instead', async () => {
  const fetchMock = vi.fn(async (_url: string, init: RequestInit) => new Response('{}', { status: init.method === 'PATCH' ? 404 : 200 }))
  vi.stubGlobal('fetch', fetchMock)
  await updateLetterOnBackend('token', entry)
  const [, init] = fetchMock.mock.calls[1]
  expect(init.method).toBe('POST')
  expect(JSON.parse(init.body as string)).toMatchObject({ id: entry.id, letter: 'Dear team, now with ACLS' })
})

test('a letter deleted from the account is not saved back', async () => {
  const fetchMock = vi.fn(async () => new Response('{"error":"Not found"}', { status: 404 }))
  vi.stubGlobal('fetch', fetchMock)
  await updateLetterOnBackend('token', { ...entry, account: 'user-a' })
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

test('a failed update is reported', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{"error":"Failed to update letter"}', { status: 500 })))
  await expect(updateLetterOnBackend('token', entry)).rejects.toThrow('Failed to update letter')
})
