import { parseHTML } from 'linkedom'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Question } from '../../lib/check-in'

const answerQuestion = vi.fn()
const undoAnswer = vi.fn()
vi.mock('../../lib/check-in', () => ({ answerQuestion, undoAnswer }))
const { default: CheckIn } = await import('./CheckIn')

const question: Question = { kind: 'reply', job: { title: 'Office Manager', company: 'Harbor & Pine', url: '' }, account: 'user-1', appliedAt: '2026-12-20T12:00:00Z', last: false }
let card: HTMLElement
let unmount: () => void

beforeEach(async () => {
  const { window, document } = parseHTML('<!doctype html><html><body><div id="root"></div></body></html>')
  Object.assign(globalThis, { window, document, IS_REACT_ACT_ENVIRONMENT: true })
  answerQuestion.mockReset().mockResolvedValue(true)
  undoAnswer.mockReset().mockResolvedValue(true)
  card = document.getElementById('root') as unknown as HTMLElement
  const root = createRoot(card)
  unmount = () => root.unmount()
  await act(async () => { root.render(createElement(CheckIn, { question, onDismiss: () => {} })) })
})
afterEach(() => { act(() => unmount()) })

const press = (label: string) => act(async () => { [...card.querySelectorAll('button')].find((b) => b.textContent === label)!.click() })
const alert = () => card.querySelector('[role=alert]')?.textContent

it('keeps the question when an answer cannot be saved', async () => {
  answerQuestion.mockRejectedValueOnce(new Error('offline'))
  await press('Interview')
  expect(alert()).toBe("Couldn't save that. Try again.")
  expect(card.textContent).toContain('Did Harbor & Pine get back to you?')
})

it('says nothing changed when the board had already moved the job, with nothing to undo', async () => {
  answerQuestion.mockResolvedValueOnce(false)
  await press('Interview')
  expect(card.textContent).toContain('Nothing changed')
  expect(card.textContent).not.toContain('Undo')
})

it('Undo brings the question back, and says so when it fails', async () => {
  await press('Rejected')
  expect(card.textContent).toContain('Closed as rejected')
  undoAnswer.mockRejectedValueOnce(new Error('offline'))
  await press('Undo')
  expect(alert()).toBe("Couldn't undo that. Try again.")
  expect(card.textContent).toContain('Closed as rejected')
  await press('Undo')
  expect(undoAnswer).toHaveBeenLastCalledWith(question, 'rejected')
  expect(card.textContent).toContain('Did Harbor & Pine get back to you?')
  expect(alert()).toBeUndefined()
})
