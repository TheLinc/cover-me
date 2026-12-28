import { afterEach, describe, expect, test, vi } from 'vitest'
import { RESUME_TEMPLATES } from './pdf/resume'
import type { TailoredResume } from './pdf/types'
import { resumeSource, saveUpload } from './resume-file'
import { applySavedLook, getResumeLook, isCachedPro, saveResumeLook, templatesUnlocked } from './resume-template'
import { getResumes } from './storage'
import type { ResumeData } from '../types'
import { isLocked, lowContrast, nextTemplate } from '../popup/components/TemplatePicker'

afterEach(() => vi.unstubAllGlobals())

function fakeLocal(data: Record<string, unknown>) {
  vi.stubGlobal('chrome', { storage: { local: {
    get: async (k: string | string[]) => Object.fromEntries([k].flat().filter((key) => key in data).map((key) => [key, data[key]])),
    set: async (o: Record<string, unknown>) => { Object.assign(data, o) },
    remove: async (k: string | string[]) => { for (const key of [k].flat()) delete data[key] },
  } } })
}

describe('the template Settings shows for the next resume (#119)', () => {
  test('a Pro pick saved before Pro lapsed shows as Classic, which the next resume gets', () => {
    expect(nextTemplate('modern', false)).toBe('classic')
  })

  test('Pro sees the saved pick, and a fresh install sees Classic', () => {
    expect(nextTemplate('modern', true)).toBe('modern')
    expect(nextTemplate(undefined, true)).toBe('classic')
  })
})

describe('which templates an account can pick (#119)', () => {
  test.each([
    ['a Pro account', { settings: { mode: 'hosted' }, cachedTier: 'hosted_pro' }, ['classic', 'modern', 'compact', 'minimal']],
    ['a free account', { settings: { mode: 'hosted' }, cachedTier: 'hosted_free' }, ['classic']],
    ['own key', { settings: { mode: 'byok', apiKey: 'x' } }, ['classic', 'modern', 'compact', 'minimal']],
    ['own key with a free tier left in the cache', { settings: { mode: 'byok', apiKey: 'x' }, cachedTier: 'hosted_free' }, ['classic', 'modern', 'compact', 'minimal']],
    ['a new install that never checked its tier', {}, ['classic']],
  ])('%s', async (_, storage, expected) => {
    fakeLocal(storage)
    const unlocked = await templatesUnlocked()
    expect(RESUME_TEMPLATES.filter((t) => !isLocked(t, unlocked))).toEqual(expected)
  })

  test('own key unlocks templates without counting as Pro, so the editor never reads the account', async () => {
    fakeLocal({ settings: { mode: 'byok', apiKey: 'x' }, cachedTier: 'hosted_pro' })
    expect(await isCachedPro()).toBe(false)
  })
})

describe('an own-key tailored resume (#119)', () => {
  const resume = () => ({ name: 'Pat Doe', experience: [], education: [] }) as unknown as TailoredResume

  test('comes out in the saved template and accent', async () => {
    fakeLocal({ resumeTemplate: 'modern', resumeAccent: '#0F766E' })
    const r = resume()
    await applySavedLook(r)
    expect(r).toMatchObject({ template: 'modern', accent: '#0F766E' })
  })

  test("comes out in its own resume's template, not the last one picked (#650)", async () => {
    const madeFrom: ResumeData = { id: 'a', text: 't', filename: 'a.pdf', updatedAt: '' }
    fakeLocal({ resumeTemplate: 'modern', resumeAccent: '#0F766E', resume: { ...madeFrom, look: { template: 'compact' } } })
    const r = resume()
    await applySavedLook(r, resumeSource(madeFrom))
    expect(r.template).toBe('compact')
    expect(r.accent).toBeUndefined()
  })

  test('stays on the default look when nothing was saved', async () => {
    fakeLocal({})
    const r = resume()
    await applySavedLook(r)
    expect(r.template).toBeUndefined()
    expect(r.accent).toBeUndefined()
  })
})

describe('the warning under the accent picker (#119)', () => {
  test('a pale accent is flagged as hard to read on white, a strong one is not', () => {
    expect(lowContrast('#FFEB3B')).toBe(true)
    expect(lowContrast('#A5B4FC')).toBe(true)
    expect(lowContrast('#3B82F6')).toBe(true)
    expect(lowContrast('#4F46E5')).toBe(false)
    expect(lowContrast('#0F766E')).toBe(false)
  })
})

describe('a template for each resume (#650)', () => {
  const saved = (n: number): ResumeData[] => Array.from({ length: n }, (_, i) => ({ id: `r${i}`, text: `text ${i}`, filename: `${i}.pdf`, updatedAt: `2026-11-0${i + 1}T00:00:00Z` }))
  const seed = (list: ResumeData[]) => fakeLocal({ settings: { provider: 'claude', apiKey: 'k', mode: 'byok' }, resumeTemplate: 'modern', resumeAccent: '#0F766E', resume: list[0], otherResumes: list.slice(1) })
  const looks = async () => Promise.all((await getResumes()).map((r) => getResumeLook(resumeSource(r))))
  const source = (id: string) => ({ filename: 'x.pdf', uploadedAt: '', resumeId: id })

  test('picking one changes that resume only, and the others keep the one they had', async () => {
    seed(saved(3))
    await saveResumeLook({ template: 'compact' }, source('r1'))
    expect(await looks()).toEqual([
      { template: 'modern', accent: '#0F766E' },
      { template: 'compact', accent: '#0F766E' },
      { template: 'modern', accent: '#0F766E' },
    ])
  })

  test('each keeps its own template and accent through later picks', async () => {
    seed(saved(2))
    await saveResumeLook({ accent: '#BE123C' }, source('r0'))
    await saveResumeLook({ template: 'minimal' }, source('r1'))
    expect(await looks()).toEqual([{ template: 'modern', accent: '#BE123C' }, { template: 'minimal', accent: '#0F766E' }])
  })

  test('a new upload starts with the last one picked', async () => {
    seed(saved(2))
    await saveResumeLook({ accent: '#BE123C' }, source('r0'))
    await saveResumeLook({ template: 'minimal' }, source('r1'))
    await saveUpload(new File(['new'], 'new.txt'), 'new')
    expect((await looks())[0]).toEqual({ template: 'minimal', accent: '#0F766E' })
  })

  test("a new file in a resume's place keeps its template and layout", async () => {
    const list = saved(2)
    list[1] = { ...list[1]!, layout: 'cover-me', look: { template: 'compact' } }
    seed(list)
    await saveUpload(new File(['new'], 'new.txt'), 'new', { replace: list[1] })
    expect((await getResumes())[1]).toMatchObject({ filename: 'new.txt', layout: 'cover-me', look: { template: 'compact' } })
  })

  test('a pick on a result whose resume was removed only sets what the next upload starts with', async () => {
    seed(saved(2))
    await saveResumeLook({ template: 'compact' }, source('gone'))
    expect((await looks()).map((l) => l.template)).toEqual(['modern', 'modern'])
    expect((await getResumeLook()).template).toBe('compact')
  })

  test('with no resume saved, the pick is still remembered', async () => {
    fakeLocal({})
    await saveResumeLook({ template: 'compact' })
    expect((await getResumeLook()).template).toBe('compact')
  })
})
