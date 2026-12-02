import { parseHTML } from 'linkedom'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const handoff = vi.hoisted(() => ({ resolve: (_url: string) => {}, calls: 0 }))

vi.mock('../../lib/auth', () => ({
  websiteUrl: () => {
    handoff.calls++
    return new Promise<string>((resolve) => { handoff.resolve = resolve })
  },
}))

const { default: DashboardLink } = await import('./DashboardLink')

let container: HTMLElement
let unmount: () => void
const tabs: string[] = []

beforeEach(() => {
  const { window, document } = parseHTML('<!doctype html><html><body><div id="root"></div></body></html>')
  Object.assign(globalThis, { window, document, IS_REACT_ACT_ENVIRONMENT: true })
  vi.stubGlobal('chrome', { tabs: { create: async ({ url }: { url: string }) => { tabs.push(url) } } })
  container = document.getElementById('root') as unknown as HTMLElement
})

afterEach(() => {
  act(() => unmount())
  vi.unstubAllGlobals()
  tabs.length = 0
  handoff.calls = 0
})

it('opens one tab at the signed-in URL, however many times it is clicked while waiting', async () => {
  const root = createRoot(container)
  unmount = () => root.unmount()
  await act(async () => { root.render(createElement(DashboardLink, { path: '/dashboard', className: 'btn', children: 'Open your dashboard' })) })
  const link = container.querySelector('a')!

  await act(async () => { link.click() })
  await act(async () => { link.click() })
  expect(link.getAttribute('aria-busy')).toBe('true')
  await act(async () => { handoff.resolve('https://web.test/auth/extension?next=%2Fdashboard#token_hash=abc') })

  expect(handoff.calls).toBe(1)
  expect(tabs).toEqual(['https://web.test/auth/extension?next=%2Fdashboard#token_hash=abc'])
  expect(link.getAttribute('aria-busy')).toBe('false')
})
