import { parseHTML } from 'linkedom'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Question } from '../../lib/check-in'

const answerQuestion = vi.fn()
const undoAnswer = vi.fn()
const nextQuestion = vi.fn()
const askApplied = vi.fn()
vi.mock('../../lib/check-in', () => ({ answerQuestion, undoAnswer, nextQuestion, askApplied }))
const { default: CheckIn } = await import('./CheckIn')
const { default: AppliedRow } = await import('./AppliedRow')
const { useCheckIn } = await import('../useCheckIn')
type CheckInState = import('../useCheckIn').CheckInState

class Observer { observe() {} disconnect() {} }
const question: Question = { kind: 'reply', job: { title: 'Office Manager', company: 'Harbor & Pine', url: '' }, account: 'user-1', appliedAt: '2026-12-20T12:00:00Z', last: false }
let card: HTMLElement
let unmount: () => void
let state: CheckInState
const page = { title: 'Office Manager', company: 'Harbor & Pine', url: '' }

function Panel() {
  state = useCheckIn(page)
  const { question } = state
  if (question?.kind === 'reply') return createElement(CheckIn, { question, checkIn: state, onDismiss: state.close })
  return createElement(AppliedRow, { checkIn: state })
}

beforeEach(async () => {
  const { window, document } = parseHTML('<!doctype html><html><body><div id="root"></div></body></html>')
  Object.assign(globalThis, { window, document, IS_REACT_ACT_ENVIRONMENT: true, ResizeObserver: Observer, MutationObserver: Observer })
  nextQuestion.mockReset().mockResolvedValue(question)
  answerQuestion.mockReset().mockResolvedValue(true)
  undoAnswer.mockReset().mockResolvedValue(true)
  card = document.getElementById('root') as unknown as HTMLElement
  const root = createRoot(card)
  unmount = () => root.unmount()
  await act(async () => { root.render(createElement(Panel)) })
})
afterEach(() => { act(() => unmount()) })

const press = (label: string) => act(async () => { [...card.querySelectorAll('button')].find((b) => b.textContent === label && !b.closest('[inert]'))!.click() })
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
  expect(card.textContent).toContain('Already updated')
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

describe('above the Copy and Download buttons', () => {
  const applied: Question = { kind: 'applied', job: question.job, account: 'user-1' }
  const isOpen = () => !!card.querySelector('.template-reveal.is-shown')
  let pointerOver = false
  const pane = () => card.querySelector('.applied-pane:not([inert])')!.textContent

  beforeEach(async () => {
    vi.useFakeTimers()
    askApplied.mockReset().mockResolvedValue(applied)
    await act(async () => { state.close() })
    expect(isOpen()).toBe(false)
    pointerOver = false
    card.querySelector<HTMLElement>('.applied-row')!.matches = () => pointerOver
    await act(async () => { await state.ask(page) })
  })
  afterEach(() => { vi.useRealTimers() })

  it('opens at a copy, says what a Yes did, then closes by itself', async () => {
    expect(isOpen()).toBe(true)
    expect(pane()).toContain('Did you apply?')
    await press('Yes')
    expect(answerQuestion).toHaveBeenLastCalledWith(applied, 'applied')
    expect(pane()).toContain('Marked as applied')
    await act(async () => { vi.advanceTimersByTime(5_900) })
    expect(isOpen()).toBe(true)
    await act(async () => { vi.advanceTimersByTime(100) })
    expect(isOpen()).toBe(false)
  })

  it('waits to close while the pointer is over it', async () => {
    await press('Yes')
    pointerOver = true
    await act(async () => { vi.advanceTimersByTime(30_000) })
    expect(isOpen()).toBe(true)
    pointerOver = false
    await act(async () => { vi.advanceTimersByTime(6_000) })
    expect(isOpen()).toBe(false)
  })

  it('stays open while an Undo saves, and long enough to read that it failed', async () => {
    await press('Yes')
    let fail = () => {}
    undoAnswer.mockReturnValueOnce(new Promise((_, reject) => { fail = () => reject(new Error('offline')) }))
    await press('Undo')
    await act(async () => { vi.advanceTimersByTime(9_000) })
    expect(isOpen()).toBe(true)
    await act(async () => { fail() })
    await act(async () => { vi.advanceTimersByTime(5_000) })
    expect(alert()).toBe("Couldn't undo that. Try again.")
    expect(isOpen()).toBe(true)
  })

  it('stays open until they answer, and keeps an answer in progress when they copy again', async () => {
    await act(async () => { vi.advanceTimersByTime(60_000) })
    expect(isOpen()).toBe(true)
    await press('Yes')
    await act(async () => { await state.ask(page) })
    expect(askApplied).toHaveBeenCalledOnce()
    expect(pane()).toContain('Marked as applied')
  })

  it('keeps the confirmation when the reply to an earlier copy comes in late', async () => {
    await act(async () => { state.close() })
    let reply = (_: Question) => {}
    askApplied.mockReturnValueOnce(new Promise<Question>((resolve) => { reply = resolve }))
    const first = state.ask(page)
    await act(async () => { await state.ask(page) })
    await press('Yes')
    await act(async () => { reply({ ...applied }); await first })
    expect(pane()).toContain('Marked as applied')
  })

  it('takes one answer at a time, so a × pressed while Not yet saves changes nothing', async () => {
    let saved = (_: boolean) => {}
    answerQuestion.mockReturnValueOnce(new Promise<boolean>((resolve) => { saved = resolve }))
    await press('Not yet')
    await act(async () => { card.querySelector<HTMLElement>('[aria-label="Stop asking about this job"]')!.click() })
    expect(answerQuestion).toHaveBeenCalledOnce()
    await act(async () => { saved(true) })
    expect(isOpen()).toBe(false)
  })

  it('Not yet and the × close it, each saving its own answer', async () => {
    await press('Not yet')
    expect(answerQuestion).toHaveBeenLastCalledWith(applied, 'not_yet')
    expect(isOpen()).toBe(false)
    await act(async () => { await state.ask(page) })
    await act(async () => { card.querySelector<HTMLElement>('[aria-label="Stop asking about this job"]')!.click() })
    expect(answerQuestion).toHaveBeenLastCalledWith(applied, 'stop')
    expect(isOpen()).toBe(false)
  })

  it('Undo brings the question back, and a Yes that fails says so', async () => {
    await press('Yes')
    await press('Undo')
    expect(undoAnswer).toHaveBeenLastCalledWith(applied, 'applied')
    expect(pane()).toContain('Did you apply?')
    answerQuestion.mockRejectedValueOnce(new Error('offline'))
    await press('Yes')
    expect(alert()).toBe("Couldn't save that. Try again.")
    expect(pane()).toContain('Did you apply?')
  })

  it('has no link to applications with your own key', async () => {
    expect(card.querySelector('a')).not.toBeNull()
    askApplied.mockResolvedValue({ ...applied, account: undefined })
    await act(async () => { state.close() })
    await act(async () => { await state.ask(page) })
    expect(card.querySelector('a')).toBeNull()
  })
})
