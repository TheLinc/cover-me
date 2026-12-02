import { parseHTML } from 'linkedom'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ProfileLinks } from '../../lib/profile-links'

const state = vi.hoisted(() => ({ links: { linkedin: '', url1: '', url2: '' } as ProfileLinks, edited: false }))

vi.mock('../../lib/profile-links', () => ({
  LINK_LABELS: { linkedin: 'LinkedIn', url1: 'URL #1', url2: 'URL #2' },
  getProfileLinks: () => Promise.resolve({ links: state.links, edited: state.edited }),
  saveProfileLink: vi.fn(() => Promise.resolve()),
  resetProfileLinks: vi.fn(() => { state.edited = false; return Promise.resolve() }),
}))

const { default: ProfileLinksSetting } = await import('./ProfileLinksSetting')
const profileLinks = await import('../../lib/profile-links')

let container: HTMLElement
let unmount: () => void

beforeEach(() => {
  const { window, document } = parseHTML('<!doctype html><html><body><div id="root"></div></body></html>')
  Object.assign(globalThis, { window, document, IS_REACT_ACT_ENVIRONMENT: true })
  container = document.getElementById('root') as unknown as HTMLElement
})

afterEach(() => act(() => unmount()))

async function render(links: Partial<ProfileLinks>, edited = false) {
  state.links = { linkedin: '', url1: '', url2: '', ...links }
  state.edited = edited
  const root = createRoot(container)
  unmount = () => root.unmount()
  await act(async () => { root.render(createElement(ProfileLinksSetting)) })
  return container
}

const fields = (el: HTMLElement) => [...el.querySelectorAll('.profile-link')].map((f) => `${f.querySelector('label')!.textContent}=${(f.querySelector('input') as HTMLInputElement).value}`)
const button = (el: HTMLElement, text: string) => [...el.querySelectorAll('button')].find((b) => b.textContent === text)

describe('ProfileLinksSetting', () => {
  it('shows only LinkedIn for a LinkedIn-only resume, and adds URL fields up to two', async () => {
    const el = await render({ linkedin: 'linkedin.com/in/pat' })
    expect(fields(el)).toEqual(['LinkedIn=linkedin.com/in/pat'])
    await act(async () => { button(el, '+ Add URL')!.click() })
    expect(fields(el)).toEqual(['LinkedIn=linkedin.com/in/pat', 'URL #1='])
    await act(async () => { button(el, '+ Add URL')!.click() })
    expect(fields(el)).toEqual(['LinkedIn=linkedin.com/in/pat', 'URL #1=', 'URL #2='])
    expect(button(el, '+ Add URL')).toBeUndefined()
  })

  it('always shows LinkedIn, empty when the resume has only a site', async () => {
    const el = await render({ url1: 'pat.dev' })
    expect(fields(el)).toEqual(['LinkedIn=', 'URL #1=pat.dev'])
  })

  it('offers the resume links back only once a field was edited', async () => {
    expect(button(await render({ linkedin: 'linkedin.com/in/pat' }), 'Use the links on my resume')).toBeUndefined()
    act(() => unmount())
    const el = await render({ linkedin: 'linkedin.com/in/pat-lee' }, true)
    await act(async () => { button(el, 'Use the links on my resume')!.click() })
    expect(profileLinks.resetProfileLinks).toHaveBeenCalled()
    expect(button(el, 'Use the links on my resume')).toBeUndefined()
  })
})
