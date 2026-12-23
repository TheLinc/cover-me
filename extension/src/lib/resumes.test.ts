import { afterEach, describe, expect, test, vi } from 'vitest'
import { saveUpload } from './resume-file'
import { jobResume, pickedFor, pickForJob, removeResume, renameResume, selectResume } from './resumes'
import { getResumes } from './storage'
import type { ResumeData } from '../types'

function fakeLocal(data: Record<string, unknown> = {}) {
  vi.stubGlobal('chrome', { storage: { local: {
    get: async (k: string | string[]) => Object.fromEntries([k].flat().filter((x) => x in data).map((x) => [x, data[x]])),
    set: async (o: Record<string, unknown>) => { Object.assign(data, o) },
    remove: async (k: string | string[]) => { for (const x of [k].flat()) delete data[x] },
  } } })
  return data
}

const pdf = (name: string, ...bytes: number[]) => new File([new Uint8Array(bytes)], name)
const names = async () => (await getResumes()).map((r) => r.filename)
const saved = (n: number): ResumeData[] => Array.from({ length: n }, (_, i) => ({ id: `r${i}`, text: `text ${i}`, filename: `${i}.pdf`, updatedAt: `2026-11-0${i + 1}T00:00:00Z`, lastUsedAt: `2026-11-0${i + 1}T00:00:00Z` }))
const seed = (list: ResumeData[]) => ({ settings: { provider: 'claude', apiKey: 'k', mode: 'byok' }, resume: list[0], otherResumes: list.slice(1) })

afterEach(() => vi.unstubAllGlobals())

describe('saving several resumes (#650)', () => {
  test('an upload is added and selected, and the one before it stays', async () => {
    fakeLocal()
    await saveUpload(pdf('Office.pdf', 1), 'office')
    await saveUpload(pdf('Events.pdf', 2), 'events')
    expect(await names()).toEqual(['Events.pdf', 'Office.pdf'])
    const ids = (await getResumes()).map((r) => r.id)
    expect(new Set(ids).size).toBe(2)
  })

  test('both files stay on the computer', async () => {
    const local = fakeLocal()
    const a = await saveUpload(pdf('Office.pdf', 1), 'office')
    await saveUpload(pdf('Events.pdf', 2), 'events')
    if (!('resume' in a)) throw new Error('not saved')
    expect(local[`designFile:${a.resume.file!.id}`]).toBeDefined()
  })

  test('the resume saved before this version keeps its place beside a new one', async () => {
    fakeLocal({ resume: { text: 'old', filename: 'Old.pdf', updatedAt: '2026-10-01T00:00:00Z' } })
    await saveUpload(pdf('New.pdf', 3), 'new')
    const [, old] = await getResumes()
    expect(old).toMatchObject({ text: 'old', unsent: true })
    expect(old!.id).toBeTruthy()
  })

  test('the same text under a new name adds nothing and selects the saved one', async () => {
    fakeLocal(seed(saved(2)))
    const out = await saveUpload(new File(['text 1'], 'Copy.txt'), 'text 1')
    expect(out).toMatchObject({ already: true, resume: { id: 'r1' } })
    expect(await names()).toEqual(['1.pdf', '0.pdf'])
  })

  test('the same text from another file keeps the entry and uses the newer file', async () => {
    fakeLocal(seed(saved(2)))
    await saveUpload(pdf('Newer.pdf', 9), 'text 1')
    const [first] = await getResumes()
    expect(first).toMatchObject({ id: 'r1', filename: 'Newer.pdf', file: { type: 'pdf', size: 1 }, unsent: true })
  })

  test('with 5 saved, a new one changes nothing until the person picks which to replace', async () => {
    fakeLocal(seed(saved(5)))
    expect(await saveUpload(pdf('Sixth.pdf', 6), 'sixth')).toEqual({ full: true })
    expect(await names()).toEqual(['0.pdf', '1.pdf', '2.pdf', '3.pdf', '4.pdf'])
    const all = await getResumes()
    await saveUpload(pdf('Sixth.pdf', 6), 'sixth', { replace: all[3], select: true })
    expect(await names()).toEqual(['Sixth.pdf', '0.pdf', '1.pdf', '2.pdf', '4.pdf'])
  })

  test('replacing one that is not selected keeps the pick, the id and the name', async () => {
    const list = saved(2)
    list[1]!.name = 'Office jobs'
    fakeLocal(seed(list))
    await saveUpload(pdf('v2.pdf', 7), 'version 2', { replace: list[1] })
    expect(await getResumes()).toMatchObject([{ id: 'r0' }, { id: 'r1', text: 'version 2', name: 'Office jobs', unsent: true }])
  })
})

describe('choosing, naming and removing (#650)', () => {
  test('selecting another marks the pick to send, and only that one', async () => {
    fakeLocal(seed(saved(3)))
    await selectResume((await getResumes())[2]!)
    await selectResume((await getResumes()).find((r) => r.id === 'r1')!)
    expect((await getResumes()).map((r) => [r.id, !!r.unsentPick])).toEqual([['r1', true], ['r2', false], ['r0', false]])
  })

  test('a name is kept, and an empty one goes back to the file name', async () => {
    fakeLocal(seed(saved(1)))
    await renameResume((await getResumes())[0]!, '  Office jobs ')
    expect((await getResumes())[0]).toMatchObject({ name: 'Office jobs', unsentName: true })
    await renameResume((await getResumes())[0]!, ' ')
    expect((await getResumes())[0]!.name).toBeUndefined()
  })

  test('removing the selected one selects the most recently used of the rest', async () => {
    const list = saved(4)
    fakeLocal({ ...seed([list[3]!, list[0]!, list[2]!, list[1]!]), profileLinks: { linkedin: 'linkedin.com/in/pat' } })
    await removeResume(list[3]!)
    expect((await getResumes())[0]!.id).toBe('r2')
    expect(await chrome.storage.local.get('profileLinks')).toEqual({ profileLinks: { linkedin: 'linkedin.com/in/pat' } })
  })

  test('removing the last one leaves none', async () => {
    const local = fakeLocal(seed(saved(1)))
    await removeResume((await getResumes())[0]!)
    expect(await getResumes()).toEqual([])
    expect(local.resume).toBeUndefined()
  })

  test("a removed resume's file stays only while a letter or tailored resume uses it", async () => {
    const list = saved(3)
    list[1]!.file = { id: 'used', size: 1, type: 'pdf' }
    list[2]!.file = { id: 'unused', size: 1, type: 'pdf' }
    const local = fakeLocal({
      ...seed(list), designFiles: ['used', 'unused'], 'designFile:used': { data: 'AA==' }, 'designFile:unused': { data: 'AA==' },
      history: [{ id: 'l', letter: 'x', createdAt: '', job: {}, source: { filename: '1.pdf', uploadedAt: '', fileId: 'used' } }],
    })
    await removeResume(list[1]!)
    await removeResume(list[2]!)
    expect(local['designFile:used']).toBeDefined()
    expect(local['designFile:unused']).toBeUndefined()
  })
})

describe("a job's resume (#650)", () => {
  const list = saved(3)
  test('is the one it was made from', () => {
    expect(jobResume(list, { filename: 'x', uploadedAt: '', resumeId: 'r2' })).toBe(list[2])
  })
  test('is the one switched to for that job, until it is removed', async () => {
    fakeLocal()
    const posting = { url: 'https://x.test/1', title: 'Clerk', company: 'Harbor & Pine', description: '' }
    const picks = await pickForJob(posting, list[0]!)
    const picked = pickedFor(picks, posting)
    expect(picked).toMatchObject({ resumeId: 'r0' })
    expect(pickedFor(picks, { ...posting, url: 'https://x.test/1/apply' })).toBe(picked)
    expect(pickedFor(picks, { ...posting, url: 'https://x.test/2' })).toBeUndefined()
    expect(jobResume(list, { filename: '', uploadedAt: '', resumeId: 'r2' }, picked)).toBe(list[0])
    expect(jobResume(list.slice(1), { filename: '', uploadedAt: '', resumeId: 'r2' }, picked)).toBe(list[2])
  })

  test('made before this version, is found by its file and upload date', () => {
    expect(jobResume(list, { filename: '1.pdf', uploadedAt: list[1]!.updatedAt })).toBe(list[1])
  })
  test('is still found once the account gave it another id', () => {
    expect(jobResume(list, { filename: '1.pdf', uploadedAt: list[1]!.updatedAt, resumeId: 'before-sign-in' })).toBe(list[1])
  })
  test('is the selected one after a removal, or with nothing known', () => {
    expect(jobResume(list, { filename: '9.pdf', uploadedAt: '', resumeId: 'gone' })).toBe(list[0])
    expect(jobResume(list, undefined)).toBe(list[0])
  })
})
