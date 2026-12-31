import { parseHTML } from 'linkedom'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import type { CheckInJob, Question } from '../../lib/check-in'

const no = async () => false
vi.mock('../../lib/storage', () => ({ isPrivacyNewsPending: no, isPostingNewsPending: no, isSidePanelNewsPending: no, isResumesNewsPending: no, isAnswersNewsSeen: async () => true }))
const nextQuestion = vi.fn()
vi.mock('../../lib/check-in', () => ({ nextQuestion, answerQuestion: async () => true }))
const { useCheckIn } = await import('../useCheckIn')
const { default: NewsStack } = await import('./NewsStack')

it('asks about a second pasted job on a fresh card', async () => {
  const { window, document } = parseHTML('<!doctype html><html><body><div id="root"></div></body></html>')
  Object.assign(globalThis, { window, document, IS_REACT_ACT_ENVIRONMENT: true })
  const box = document.getElementById('root') as unknown as HTMLElement
  const root = createRoot(box)
  const Panel = ({ page }: { page: CheckInJob }) => createElement(NewsStack, { hosted: true, resumeCount: 1, checkIn: useCheckIn(page), asksHere: true, onAddResume: () => {} })
  const visit = async (company: string) => {
    const job = { title: 'Office Manager', company, url: '' }
    nextQuestion.mockResolvedValueOnce({ kind: 'reply', job, appliedAt: '2026-12-20T12:00:00Z', last: false } satisfies Question)
    const page = { title: 'Any page', company: '', url: `https://${company}.example/` }
    await act(async () => { root.render(createElement(Panel, { page })) })
  }
  await visit('Fern')
  await act(async () => { [...box.querySelectorAll('button')].find((b) => b.textContent === 'Rejected')!.click() })
  expect(box.textContent).toContain('Sorry to hear that')
  await visit('Oakline')
  expect(box.textContent).toContain('Did Oakline get back to you?')
  act(() => root.unmount())
})
