import { parseHTML } from 'linkedom'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ choice: undefined as boolean | undefined, snoozed: false, watch: (_: boolean | undefined) => {} }))
const setPageReadChoice = vi.hoisted(() => vi.fn(async (agreed: boolean) => { state.choice = agreed }))
const snoozePageReadNotice = vi.hoisted(() => vi.fn(async () => { state.snoozed = true }))

vi.mock('../../lib/config', () => ({ SUPABASE_URL: 'https://example.supabase.co', WEB_URL: 'https://www.cover-me.dev' }))
vi.mock('../../lib/storage', () => ({
  getPageReadChoice: () => Promise.resolve(state.choice),
  isPageReadNoticeSnoozed: () => Promise.resolve(state.snoozed),
  setPageReadChoice,
  snoozePageReadNotice,
  watchPageReadChoice: (cb: (agreed: boolean | undefined) => void) => { state.watch = cb; return () => {} },
}))

const { default: PageReadNotice } = await import('./PageReadNotice')

let container: HTMLElement
let unmount: () => void
let rerender: () => Promise<void>

beforeEach(() => {
  const { window, document } = parseHTML('<!doctype html><html><body><div class="page"><a href="#top">Top</a><button>Tailor</button><details><input></details><div id="root"></div></div></body></html>')
  Object.assign(globalThis, { window, document, IS_REACT_ACT_ENVIRONMENT: true })
  container = document.getElementById('root') as unknown as HTMLElement
})

afterEach(() => {
  act(() => unmount())
  state.choice = undefined
  state.snoozed = false
  vi.clearAllMocks()
})

async function render(props: { prominent?: boolean } = {}) {
  const root = createRoot(container)
  unmount = () => root.unmount()
  rerender = async () => { await act(async () => { root.render(createElement(PageReadNotice, props)) }) }
  await rerender()
  return container
}

const button = (el: HTMLElement, name: string) => [...el.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent) === name)

async function click(el: HTMLElement | undefined) {
  await act(async () => { el?.dispatchEvent(new window.Event('click', { bubbles: true })) })
}

describe('PageReadNotice', () => {
  it('asks in a bar in the popup, the reassurance and disclosure behind Details', async () => {
    const el = await render()
    expect(el.querySelector('.page-read-bar #page-read-ask-title')?.textContent).toBe('Read job pages on our server for more accurate details?')
    expect(button(el, 'Allow')).toBeDefined()
    expect(button(el, 'Not now')).toBeDefined()
    const more = el.querySelector('.page-read-bar-more')
    expect(more?.className).toBe('page-read-bar-more')

    await click(button(el, 'Details'))
    expect(more?.className).toBe('page-read-bar-more open')
    expect(button(el, 'Less')?.getAttribute('aria-expanded')).toBe('true')
    expect(el.textContent).toContain('Pages are deleted right after reading and never linked to your account.')
    expect(el.textContent).toContain('your name')
    expect(el.textContent).toContain('whether you use a Cover Me account or your own API key')
  })

  it('asks in a card with the reassurance on the welcome tab', async () => {
    const el = await render({ prominent: true })
    expect(el.querySelector('.page-read-ask-title')?.textContent).toBe('Allow Cover Me to read job pages on its server for more accurate job details?')
    expect(el.querySelector('.page-read-ask-sub')?.textContent).toBe('Pages are deleted right after reading and never linked to your account.')
    expect(button(el, 'Not now')?.textContent).toBe('Not now')
  })

  it('saves the agreement on Allow and goes away', async () => {
    const el = await render()
    await click(button(el, 'Allow'))
    expect(setPageReadChoice).toHaveBeenCalledWith(true)
    expect(el.querySelector('section')).toBeNull()
  })

  it('hands keyboard focus to the control just above it', async () => {
    const el = await render()
    const tailor = document.querySelector('.page > button') as HTMLElement
    tailor.focus = vi.fn()
    await click(button(el, 'Allow'))
    expect(tailor.focus).toHaveBeenCalled()
  })

  it('snoozes on Not now without saving a choice', async () => {
    const el = await render()
    await click(button(el, 'Not now'))
    expect(snoozePageReadNotice).toHaveBeenCalled()
    expect(setPageReadChoice).not.toHaveBeenCalled()
    expect(el.querySelector('section')).toBeNull()
  })

  it('says where to change an Allow on the welcome tab', async () => {
    const el = await render({ prominent: true })
    await click(button(el, 'Allow'))
    expect(el.querySelector('button')).toBeNull()
    expect(el.querySelector('[role="status"]')?.textContent).toBe('Job pages are read on Cover Me’s server.You can turn this off in Settings.')
  })

  it('says it will ask again after Not now on the welcome tab', async () => {
    const el = await render({ prominent: true })
    await click(button(el, 'Not now'))
    expect(el.querySelector('[role="status"]')?.textContent).toBe('Job pages are read on your device for now.Cover Me will ask again later. You can also turn this on in Settings.')
  })

  it('focuses the confirmation once, not on every render', async () => {
    const focus = vi.spyOn(window.HTMLElement.prototype, 'focus')
    const el = await render({ prominent: true })
    await click(button(el, 'Allow'))
    await rerender()
    await rerender()
    expect(focus).toHaveBeenCalledTimes(1)
    expect(focus.mock.contexts[0]).toBe(el.querySelector('[role="status"]'))
    focus.mockRestore()
  })

  it('updates the confirmation when Settings turns reading on later', async () => {
    const el = await render({ prominent: true })
    await click(button(el, 'Not now'))
    await act(async () => { state.watch(true) })
    expect(el.querySelector('[role="status"]')?.textContent).toBe('Job pages are read on Cover Me’s server.You can turn this off in Settings.')
  })

  it('drops the confirmation when Settings turns reading off later', async () => {
    const el = await render({ prominent: true })
    await click(button(el, 'Allow'))
    await act(async () => { state.watch(false) })
    expect(el.querySelector('[role="status"]')).toBeNull()
  })

  it('stays hidden once the user has chosen or snoozed', async () => {
    state.choice = false
    expect((await render()).querySelector('section')).toBeNull()
    act(() => unmount())
    state.choice = undefined
    state.snoozed = true
    expect((await render()).querySelector('section')).toBeNull()
  })
})
