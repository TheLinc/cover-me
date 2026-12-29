import { parseHTML } from 'linkedom'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthSession, ResumeData } from '../../types'

const state = vi.hoisted(() => ({
  mode: 'hosted' as 'hosted' | 'byok',
  session: null as AuthSession | null,
  resumes: [] as ResumeData[],
  stored: {} as Record<string, unknown>,
  onSetup: () => {},
  onResumes: (_: ResumeData[]) => {},
}))

vi.mock('../../lib/auth', () => ({ uploadResumeToBackend: vi.fn() }))
vi.mock('../../lib/resume-parser', () => ({ parseResume: vi.fn(), READER_VERSION: 1 }))
vi.mock('../../lib/storage', () => ({
  getCachedTier: () => Promise.resolve(null),
  getMode: () => Promise.resolve(state.mode),
  getResumes: () => Promise.resolve(state.resumes),
  getSession: () => Promise.resolve(state.session),
  MAX_RESUMES: 5,
  watchResumes: (cb: (all: ResumeData[]) => void) => { state.onResumes = cb; return () => {} },
  watchSetup: (cb: () => void) => { state.onSetup = cb; return () => {} },
}))
vi.mock('../components/TemplatePicker', async (actual) => ({
  ...await actual<typeof import('../components/TemplatePicker')>(),
  useTemplatesUnlocked: () => true,
}))

const { default: ResumePage } = await import('./ResumePage')

let container: HTMLElement
let unmount: () => void

beforeEach(() => {
  const { window, document } = parseHTML('<!doctype html><html><body><div id="root"></div></body></html>')
  Object.assign(globalThis, {
    window, document, IS_REACT_ACT_ENVIRONMENT: true,
    ResizeObserver: class { observe() {} disconnect() {} },
    chrome: { storage: {
      local: { get: () => Promise.resolve(state.stored), set: (v: Record<string, unknown>) => { Object.assign(state.stored, v); return Promise.resolve() } },
      onChanged: { addListener: () => {}, removeListener: () => {} },
    } },
  })
  container = document.getElementById('root') as unknown as HTMLElement
})

afterEach(() => {
  act(() => unmount())
  state.mode = 'hosted'
  state.session = null
  state.resumes = []
  state.stored = {}
})

async function render() {
  const root = createRoot(container)
  unmount = () => root.unmount()
  await act(async () => { root.render(createElement(ResumePage, { hideHeader: true })) })
  return container
}

function signIn() {
  state.session = { access_token: 't', refresh_token: 'r', expires_at: 0, user: { id: 'u1', email: 'sam@example.com' } }
}

const resume: ResumeData = { text: 'Sam Lee\nAnalyst', filename: 'resume.pdf', updatedAt: new Date().toISOString() }

const privacyLine = (el: HTMLElement) => el.querySelector('.upload-privacy')

describe('ResumePage upload privacy line', () => {
  it('tells a signed-in account the resume is stored encrypted in the account', async () => {
    signIn()
    const line = privacyLine(await render())
    expect(line?.textContent).toBe('Stored encrypted in your account and used to write your letters and resumes. Privacy policy')
    expect(line?.querySelector('a')?.getAttribute('href')).toMatch(/\/privacy$/)
    expect(line?.querySelector('.lock-icon')).not.toBeNull()
  })

  it('tells an own-key user the resume stays on the device', async () => {
    state.mode = 'byok'
    const line = privacyLine(await render())
    expect(line?.textContent).toBe('Stays on this device and goes only to the AI company whose key you use. Privacy policy')
    expect(line?.querySelector('.lock-icon')).toBeNull()
  })

  it('switches to the account wording on a sign-in that writes no resume', async () => {
    const el = await render()
    signIn()
    await act(async () => { state.onSetup() })
    expect(privacyLine(el)?.textContent).toContain('Stored encrypted in your account')
  })

  it('tells a signed-out user the resume stays on the device', async () => {
    const line = privacyLine(await render())
    expect(line?.textContent).toBe("Stays on this device while you're signed out. Privacy policy")
  })
})

describe('ResumePage layout choice', () => {
  it('shows with the template picker as soon as there is a resume', async () => {
    signIn()
    state.resumes = [resume]
    const el = await render()
    expect(el.querySelectorAll('.template-option')).toHaveLength(4)
    expect(el.querySelector('.design-card')?.textContent).toContain('Needs your resume as a Word file')
    expect(el.querySelector('.design-card input')?.hasAttribute('disabled')).toBe(true)
  })

  it('starts shut with the current choice in its summary', async () => {
    signIn()
    state.resumes = [resume]
    const el = await render()
    expect(el.querySelector('details.layout-details')?.hasAttribute('open')).toBe(false)
    expect(el.querySelector('.layout-details summary')?.textContent).toBe('TemplateClassicChange')
  })

  it('stays open once left open', async () => {
    signIn()
    state.resumes = [resume]
    state.stored = { layoutOptionsOpen: true }
    const el = await render()
    expect(el.querySelector('details.layout-details')?.hasAttribute('open')).toBe(true)
  })

  it('shows a Word file problem outside the shut drawer', async () => {
    signIn()
    state.resumes = [{ ...resume, filename: 'resume.docx' }]
    const el = await render()
    expect(el.querySelector('details.layout-details')?.hasAttribute('open')).toBe(false)
    const alert = el.querySelector('.layout-alert')
    expect(alert?.closest('details')).toBeNull()
    expect(alert?.textContent).toContain("This browser doesn't have your Word file")
    expect(alert?.querySelector('button')?.textContent).toBe('Upload it again')
  })

  it('ticks either a template or Your design, never both', async () => {
    const check = { matched: 5, total: 5, unmatched: [], textBoxBullets: 0, summary: true, skills: 'reordered' as const }
    state.resumes = [{ ...resume, filename: 'resume.docx', design: { hash: 'h', size: 1, status: 'done', checkedAt: new Date().toISOString(), check } }]
    const el = await render()
    const ticked = () => [...el.querySelectorAll<HTMLInputElement>('.layout-details input[type=radio]')].filter((i) => i.checked).map((i) => i.value)
    expect(ticked()).toEqual(['yours'])
    expect(el.querySelector('.layout-bar strong')?.textContent).toBe('Your design')
    await act(async () => { state.onResumes([{ ...state.resumes[0]!, layout: 'cover-me', look: { template: 'modern' } }]) })
    expect(ticked()).toEqual(['modern'])
    expect(el.querySelector('.layout-bar strong')?.textContent).toBe('Modern')
  })

  it('shows no alert when nothing needs attention', async () => {
    signIn()
    state.resumes = [resume]
    const el = await render()
    expect(el.querySelector('.layout-alert')).toBeNull()
  })

  it('shows for a Word resume', async () => {
    signIn()
    state.resumes = [{ ...resume, filename: 'resume.docx' }]
    const el = await render()
    expect(el.querySelectorAll('.template-option')).toHaveLength(4)
    expect(el.textContent).toContain("This browser doesn't have your Word file")
  })
})

describe('ResumePage with several resumes (#650)', () => {
  const several = (n: number): ResumeData[] => Array.from({ length: n }, (_, i) => ({ ...resume, id: `r${i}`, text: `text ${i}`, filename: `${i}.pdf`, uploadedAt: `2026-11-0${i + 1}T00:00:00Z` }))
  const cards = (el: HTMLElement) => [...el.querySelectorAll('section.resume-card')]

  it('lists the newest upload first and marks the selected one', async () => {
    state.resumes = several(3)
    state.resumes[0]!.name = 'Office jobs'
    const el = await render()
    expect(cards(el).map((c) => c.getAttribute('aria-label'))).toEqual(['2.pdf', '1.pdf', 'Office jobs'])
    expect(cards(el).map((c) => !!c.querySelector('input[name="resume"]') && c.classList.contains('selected'))).toEqual([false, false, true])
  })

  it('one resume has nothing to choose', async () => {
    state.resumes = several(1)
    const [card] = cards(await render())
    expect(card!.querySelector('input[name="resume"]')).toBeNull()
    expect(card!.textContent).toContain('Replace')
  })

  it("shows the template inside the selected resume's card, with that resume's own pick", async () => {
    state.resumes = several(2)
    state.resumes[0]!.look = { template: 'compact' }
    state.resumes[1]!.look = { template: 'modern' }
    const el = await render()
    expect(cards(el).map((c) => c.querySelector('.layout-details summary')?.textContent)).toEqual(['TemplateModernChange', 'TemplateCompactChange'])
    expect(cards(el).map((c) => !!c.querySelector('.layout-details')?.closest('[inert]'))).toEqual([true, false])
  })

  it("gives each card its own radio group, so one card's choice can't untick another's", async () => {
    state.resumes = several(3)
    const el = await render()
    const groups = cards(el).map((c) => new Set([...c.querySelectorAll('.layout-details input[type=radio]')].map((i) => i.getAttribute('name'))))
    expect(groups.map((g) => g.size)).toEqual([1, 1, 1])
    expect(new Set(groups.flatMap((g) => [...g])).size).toBe(3)
  })

  it('keeps both cards mounted when the pick changes, so one shrinks as the other grows', async () => {
    state.resumes = several(2)
    state.stored = { layoutOptionsOpen: 'once' }
    const el = await render()
    const before = [...el.querySelectorAll('.layout-details')]
    await act(async () => { state.onResumes([...state.resumes].reverse()) })
    expect([...el.querySelectorAll('.layout-details')]).toEqual(before)
    expect(before.map((d) => !!d.closest('[inert]'))).toEqual([false, true])
    expect(before.map((d) => d.hasAttribute('open'))).toEqual([true, false])
  })

  it('with several, the template choices are shut, however one resume left them', async () => {
    state.resumes = several(2)
    state.stored = { layoutOptionsOpen: true }
    expect((await render()).querySelectorAll('details.layout-details[open]')).toHaveLength(0)
  })

  it('opens the template choices once when Generate asks for them', async () => {
    state.resumes = several(2)
    state.stored = { layoutOptionsOpen: 'once' }
    expect([...(await render()).querySelectorAll('details.layout-details')].map((d) => d.hasAttribute('open'))).toEqual([false, true])
    expect(state.stored.layoutOptionsOpen).toBe(false)
  })

  it('with one resume, they stay open after Generate asked for them', async () => {
    state.resumes = several(1)
    state.stored = { layoutOptionsOpen: 'once' }
    await render()
    expect(state.stored.layoutOptionsOpen).toBe(true)
  })

  it('past 5, asks which to keep and starts with the most recently used', async () => {
    state.resumes = several(7).map((r, i) => ({ ...r, lastUsedAt: `2026-12-${10 + i}T00:00:00Z` }))
    const el = await render()
    expect(el.textContent).toContain('Which resumes do you want to keep?')
    expect(cards(el)).toHaveLength(0)
    expect(el.querySelector('.resume-chooser button')?.textContent).toBe('Keep these 5, remove 2')
  })
})
