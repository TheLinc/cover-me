import { parseHTML } from 'linkedom'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthSession, ResumeData } from '../../types'

const state = vi.hoisted(() => ({
  mode: 'hosted' as 'hosted' | 'byok',
  session: null as AuthSession | null,
  resume: null as ResumeData | null,
  stored: {} as Record<string, unknown>,
  onSetup: () => {},
}))

vi.mock('../../lib/auth', () => ({ uploadResumeToBackend: vi.fn() }))
vi.mock('../../lib/resume-parser', () => ({ parseResume: vi.fn(), READER_VERSION: 1 }))
vi.mock('../../lib/storage', () => ({
  getCachedTier: () => Promise.resolve(null),
  getMode: () => Promise.resolve(state.mode),
  getResume: () => Promise.resolve(state.resume),
  getSession: () => Promise.resolve(state.session),
  saveResume: () => Promise.resolve(),
  watchResume: () => () => {},
  watchSetup: (cb: () => void) => { state.onSetup = cb; return () => {} },
}))
vi.mock('../components/TemplatePicker', () => ({
  Reveal: ({ children }: { children: unknown }) => children,
  TemplateSetting: () => 'Template picker',
  useTemplatesUnlocked: () => false,
  nextTemplate: () => 'classic',
  templateName: () => 'Classic',
}))

const { default: ResumePage } = await import('./ResumePage')

let container: HTMLElement
let unmount: () => void

beforeEach(() => {
  const { window, document } = parseHTML('<!doctype html><html><body><div id="root"></div></body></html>')
  Object.assign(globalThis, {
    window, document, IS_REACT_ACT_ENVIRONMENT: true,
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
  state.resume = null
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
    state.resume = resume
    const el = await render()
    expect(el.textContent).toContain('Tailored resumes use')
    expect(el.textContent).toContain('Template picker')
  })

  it('starts shut with the current choice in its summary', async () => {
    signIn()
    state.resume = resume
    const el = await render()
    expect(el.querySelector('details.layout-details')?.hasAttribute('open')).toBe(false)
    expect(el.querySelector('.layout-details summary')?.textContent).toBe('Tailored resumes: Cover Me layout · Classic')
  })

  it('stays open once left open', async () => {
    signIn()
    state.resume = resume
    state.stored = { layoutOptionsOpen: true }
    const el = await render()
    expect(el.querySelector('details.layout-details')?.hasAttribute('open')).toBe(true)
  })

  it('opens with a warning mark when the layout needs attention', async () => {
    signIn()
    state.resume = { ...resume, filename: 'resume.docx' }
    state.stored = { layoutOptionsOpen: false }
    const el = await render()
    expect(el.querySelector('details.layout-details')?.hasAttribute('open')).toBe(true)
    expect(el.querySelector('.layout-details summary [aria-label="Needs attention"]')).not.toBeNull()
  })

  it('stays shut if closed while showing that file\'s warning', async () => {
    signIn()
    state.resume = { ...resume, filename: 'resume.docx' }
    state.stored = { layoutOptionsOpen: false, layoutWarningClosedFor: 'resume.docx' }
    const el = await render()
    expect(el.querySelector('details.layout-details')?.hasAttribute('open')).toBe(false)
    expect(el.querySelector('.layout-details summary [aria-label="Needs attention"]')).not.toBeNull()
  })

  it('has no warning mark when nothing needs attention', async () => {
    signIn()
    state.resume = resume
    const el = await render()
    expect(el.querySelector('.layout-details summary svg[role="img"]')).toBeNull()
  })

  it('shows for a Word resume', async () => {
    signIn()
    state.resume = { ...resume, filename: 'resume.docx' }
    const el = await render()
    expect(el.textContent).toContain('Tailored resumes use')
    expect(el.textContent).toContain("This browser doesn't have your Word file")
  })
})
