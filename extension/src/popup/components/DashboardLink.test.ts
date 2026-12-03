import { parseHTML } from 'linkedom'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const { default: DashboardLink } = await import('./DashboardLink')

let container: HTMLElement
let unmount: () => void
let sent: unknown[]
let finish: () => void

beforeEach(() => {
  const { window, document } = parseHTML('<!doctype html><html><body><div id="root"></div></body></html>')
  Object.assign(globalThis, { window, document, IS_REACT_ACT_ENVIRONMENT: true })
  sent = []
  vi.stubGlobal('chrome', { runtime: { sendMessage: (message: unknown) => { sent.push(message); return new Promise<void>((resolve) => { finish = resolve }) } } })
  container = document.getElementById('root') as unknown as HTMLElement
})

afterEach(() => {
  act(() => unmount())
  vi.unstubAllGlobals()
})

it('asks the background to open the website once, however many times it is clicked while waiting', async () => {
  const root = createRoot(container)
  unmount = () => root.unmount()
  await act(async () => { root.render(createElement(DashboardLink, { path: '/dashboard', className: 'btn', children: 'Open your dashboard' })) })
  const link = container.querySelector('a')!

  await act(async () => { link.click() })
  await act(async () => { link.click() })
  expect(link.getAttribute('aria-busy')).toBe('true')
  await act(async () => { finish() })

  expect(sent).toEqual([{ type: 'OPEN_WEBSITE', path: '/dashboard' }])
  expect(link.getAttribute('aria-busy')).toBe('false')
})
