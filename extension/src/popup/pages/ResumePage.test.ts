import { parseHTML } from 'linkedom'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthSession, ResumeData, TailoredHistoryEntry } from '../../types'

const state = vi.hoisted(() => ({
  mode: 'hosted' as 'hosted' | 'byok',
  session: null as AuthSession | null,
  resume: null as ResumeData | null,
  tailored: [] as TailoredHistoryEntry[],
  onSetup: () => {},
}))

vi.mock('../../lib/auth', () => ({ uploadResumeToBackend: vi.fn() }))
vi.mock('../../lib/resume-parser', () => ({ parseResume: vi.fn(), READER_VERSION: 1 }))
vi.mock('../../lib/storage', () => ({
  getCachedTier: () => Promise.resolve(null),
  getMode: () => Promise.resolve(state.mode),
  getResume: () => Promise.resolve(state.resume),
  getSession: () => Promise.resolve(state.session),
  getTailoredHistory: () => Promise.resolve(state.tailored),
  saveResume: () => Promise.resolve(),
  watchResume: () => () => {},
  watchSetup: (cb: () => void) => { state.onSetup = cb; return () => {} },
}))
vi.mock('../components/TemplatePicker', () => ({
  Reveal: ({ children }: { children: unknown }) => children,
  TemplateSetting: () => 'Template picker',
}))

const { default: ResumePage } = await import('./ResumePage')

let container: HTMLElement
let unmount: () => void

beforeEach(() => {
  const { window, document } = parseHTML('<!doctype html><html><body><div id="root"></div></body></html>')
  Object.assign(globalThis, {
    window, document, IS_REACT_ACT_ENVIRONMENT: true,
    chrome: { storage: { local: { get: () => Promise.resolve({}), set: () => Promise.resolve() } } },
  })
  container = document.getElementById('root') as unknown as HTMLElement
})

afterEach(() => {
  act(() => unmount())
  state.mode = 'hosted'
  state.session = null
  state.resume = null
  state.tailored = []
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
const tailoredEntry = { id: 'e1', job: {}, resume: {}, createdAt: new Date().toISOString() } as unknown as TailoredHistoryEntry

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
  it('is hidden before the first tailored resume', async () => {
    signIn()
    state.resume = resume
    const el = await render()
    expect(el.textContent).toContain('resume.pdf')
    expect(el.textContent).not.toContain('Tailored resumes use')
  })

  it('shows once a tailored resume is in History', async () => {
    signIn()
    state.resume = resume
    state.tailored = [tailoredEntry]
    const el = await render()
    expect(el.textContent).toContain('Tailored resumes use')
    expect(el.textContent).toContain('Template picker')
  })

  it('shows for a Word resume before the first tailored resume, without the template picker', async () => {
    signIn()
    state.resume = { ...resume, filename: 'resume.docx' }
    const el = await render()
    expect(el.textContent).toContain('Tailored resumes use')
    expect(el.textContent).toContain("This browser doesn't have your Word file")
    expect(el.textContent).not.toContain('Template picker')
  })
})
