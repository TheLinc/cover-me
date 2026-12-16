import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { TailoredResume } from '../types'
import { changeSavedResume, confirmTie } from './resume-edit'
import { addToCandidateContext, declineTie, getDeclinedTies } from './storage'

let data: Record<string, unknown>
beforeEach(() => {
  data = {}
  vi.stubGlobal('chrome', { storage: { local: {
    get: async (k: string) => (k in data ? { [k]: data[k] } : {}),
    set: async (o: Record<string, unknown>) => { Object.assign(data, o) },
  } } })
})
afterEach(() => vi.unstubAllGlobals())

const tie = { skill: 'PostgreSQL', via: 'Supabase', points: 9 }

test('a Yes keeps what another tab saved to "About you", and is written once', async () => {
  data.candidateContext = 'I led the chess club.\nHas: React (via Next.js)\n'
  await addToCandidateContext('Has: PostgreSQL (via Supabase)')
  await addToCandidateContext('Has: PostgreSQL (via Supabase)')
  expect(data.candidateContext).toBe('I led the chess club.\nHas: React (via Next.js)\nHas: PostgreSQL (via Supabase)')
})

test('a No is kept apart from "About you"', async () => {
  await declineTie(tie)
  expect(await getDeclinedTies()).toEqual([{ skill: 'PostgreSQL', via: 'Supabase' }])
  expect(data.candidateContext).toBeUndefined()
})

test('a Yes goes on the version the editor tab saved, not the one the panel still shows', async () => {
  const shown = { name: 'Maya Chen', experience: [{ bullets: ['Built OpenShelf'] }], education: [], skills: 'Supabase', atsGaps: ['PostgreSQL'], toolTies: [tie] } as unknown as TailoredResume
  data.tailoredHistory = [{ id: 'a', resume: { ...shown, summary: 'My own words.' } }]
  const next = await changeSavedResume('a', shown, (r) => confirmTie(r, tie))
  expect(next).toMatchObject({ summary: 'My own words.', skills: 'Supabase, PostgreSQL (via Supabase)', atsGaps: [] })
  expect((data.tailoredHistory as { resume: unknown }[])[0].resume).toEqual(next)
})
