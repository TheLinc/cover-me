import { parseHTML } from 'linkedom'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { CheckInJob, Question } from '../../lib/check-in'

const no = async () => false
vi.mock('../../lib/storage', () => ({ isPrivacyNewsPending: no, isPostingNewsPending: no, isSidePanelNewsPending: no, isResumesNewsPending: no, isAnswersNewsSeen: async () => false, markAnswersNewsSeen: no }))
const nextQuestion = vi.fn()
vi.mock('../../lib/check-in', () => ({ nextQuestion, answerQuestion: async () => true, undoAnswer: async () => true }))
const { useCheckIn } = await import('../useCheckIn')
const { default: NewsStack } = await import('./NewsStack')

const Panel = ({ page }: { page: CheckInJob }) => createElement(NewsStack, { hosted: true, resumeCount: 1, checkIn: useCheckIn(page), asksHere: true, onAddResume: () => {} })
class Observer { observe() {} disconnect() {} }
let box: HTMLElement
let root: Root

beforeEach(() => {
  const { window, document } = parseHTML('<!doctype html><html><body><div id="root"></div></body></html>')
  Object.assign(globalThis, { window, document, IS_REACT_ACT_ENVIRONMENT: true, ResizeObserver: Observer, MutationObserver: Observer })
  box = document.getElementById('root') as unknown as HTMLElement
  root = createRoot(box)
})
afterEach(() => { act(() => root.unmount()) })

async function visit(company: string, site = company) {
  const job = { title: 'Office Manager', company, url: '' }
  nextQuestion.mockResolvedValueOnce({ kind: 'reply', job, appliedAt: '2026-12-20T12:00:00Z', last: false } satisfies Question)
  const page = { title: 'Any page', company: '', url: `https://${site}.example/` }
  await act(async () => { root.render(createElement(Panel, { page })) })
}
const press = (label: string) => act(async () => { [...box.querySelectorAll('button')].find((b) => (b.textContent || b.getAttribute('aria-label')) === label && !b.closest('[inert]'))!.click() })
const open = () => [...box.querySelectorAll('.template-reveal.is-shown')].map((r) => r.textContent).join()

it('asks about a second pasted job on a fresh card', async () => {
  await visit('Fern')
  await press('Rejected')
  expect(open()).toContain('Sorry to hear that')
  await visit('Oakline')
  expect(open()).toContain('Did Oakline get back to you?')
})

it('keeps the words on the card while it shrinks away, and the news opens in its place', async () => {
  await visit('Fern')
  expect(open()).toContain('Did Fern get back to you?')
  expect(open()).not.toContain('New: answers')
  await press('Rejected')
  const focused = vi.fn()
  box.querySelector<HTMLElement>('.news-dismiss[aria-label=Dismiss]:not(.check-in *)')!.focus = focused
  await press('Dismiss')
  expect(focused).toHaveBeenCalledOnce()
  const closing = box.querySelector('.check-in')!
  expect(closing.textContent).toContain('Sorry to hear that')
  expect(closing.closest('[inert]')).not.toBeNull()
  expect(open()).toContain('New: answers')
  expect(open()).not.toContain('Sorry to hear that')
})

it('does not take the keyboard when the same question comes back later', async () => {
  await visit('Fern')
  await press('Rejected')
  const focused = vi.fn()
  box.querySelector<HTMLElement>('.check-in')!.focus = focused
  await press('Undo')
  expect(focused).toHaveBeenCalledOnce()
  await press('Rejected')
  await press('Dismiss')
  focused.mockClear()
  await visit('Fern', 'another-page')
  expect(open()).toContain('Did Fern get back to you?')
  expect(focused).not.toHaveBeenCalled()
})
