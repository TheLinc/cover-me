import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { TailoredResume } from '../types'
import { addTies, changeSavedResume, undoTie } from './resume-edit'
import { getDeclinedTies, setTieDeclined } from './storage'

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

test('a removed tie is kept apart from "About you", once, and Add back forgets it', async () => {
  await setTieDeclined(tie, true)
  await setTieDeclined({ skill: 'postgresql', via: 'supabase' }, true)
  expect(await getDeclinedTies()).toEqual([{ skill: 'postgresql', via: 'supabase' }])
  expect(data.candidateContext).toBeUndefined()
  await setTieDeclined(tie, false)
  expect(await getDeclinedTies()).toEqual([])
})

test('Remove goes on the version the editor tab saved, not the one the panel still shows', async () => {
  const shown = addTies({ name: 'Maya Chen', experience: [{ bullets: ['Built OpenShelf'] }], education: [], skills: 'Supabase', atsGaps: ['PostgreSQL'], toolTies: [tie] } as unknown as TailoredResume, [])
  data.tailoredHistory = [{ id: 'a', resume: { ...shown, summary: 'My own words.' } }]
  const next = await changeSavedResume('a', shown, (r) => undoTie(r, shown.toolTies![0]))
  expect(next).toMatchObject({ summary: 'My own words.', skills: 'Supabase', atsGaps: ['PostgreSQL'] })
  expect((data.tailoredHistory as { resume: unknown }[])[0].resume).toEqual(next)
})
