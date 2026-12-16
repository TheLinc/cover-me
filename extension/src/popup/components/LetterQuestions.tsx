import { useCallback, useId, useRef, useState, type ReactNode } from 'react'
import { ANSWER_LABELS, type Detail } from '../../lib/ai/letter'
import { answerChoices, answerLine, unanswered, type GapAnswer } from '../../lib/gap-answers'

export const openItem = (gaps: string[], context: string): string | undefined => unanswered(gaps, context)[0]

export const detailLine = (detail: Detail, answer: string) => (answer.trim() ? `${detail.role || 'Result'}: ${answer.trim()}` : '')

export const whyLine = (why: string) => (why.trim() ? `${ANSWER_LABELS.why}: ${why.trim()}` : '')

export interface GapChoice { answer: GapAnswer; note: string }

export const choiceLine = (item: string, choice: GapChoice | null) => (choice ? answerLine(item, choice.answer, choice.answer === 'getting' ? choice.note : '') : '')

// A credential is held; a skill or tool is something you've worked with (#454).
export function itemQuestion(item: string, description: string): { askable: boolean; credential: boolean; question: string } {
  const choices = answerChoices(item, description)
  const credential = !choices.includes('new')
  return { askable: choices.length > 1, credential, question: credential ? `Do you have ${item}?` : `Have you worked with ${item}?` }
}

const choiceText = (a: GapAnswer, credential: boolean): string =>
  ({ have: 'Yes', getting: credential ? 'Working on it' : 'Learning it now', new: 'Want to learn it', leave: 'No' })[a]

export function AnswerButtons({ item, description, haveLabel = 'Yes', next, onPick }: {
  item: string; description: string; haveLabel?: string; next: string; onPick: (choice: GapChoice) => void
}) {
  const [getting, setGetting] = useState(false)
  const [note, setNote] = useState('')
  const { credential, question } = itemQuestion(item, description)
  if (getting) {
    return (
      <form className="answer-row" onSubmit={(e) => { e.preventDefault(); onPick({ answer: 'getting', note }) }}>
        <input
          className="form-input"
          autoFocus
          aria-label={`When do you expect ${item}? (optional)`}
          placeholder="When? For example, March 2027"
          maxLength={120}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <button type="submit" className="btn btn-primary btn-sm">{next}</button>
      </form>
    )
  }
  return (
    <div className="answer-buttons" role="group" aria-label={question}>
      {answerChoices(item, description).map((a) => (
        <button key={a} type="button" className="answer-button" onClick={() => (a === 'getting' ? setGetting(true) : onPick({ answer: a, note: '' }))}>
          {a === 'have' ? haveLabel : choiceText(a, credential)}
        </button>
      ))}
    </div>
  )
}

type Step = 'gap' | 'detail' | 'why'
type Answers = { gapLine: string; leave: boolean; detailLine: string; whyLine: string }
type Phase = 'asking' | 'updating' | 'updated' | 'saved' | 'failed' | 'skipped'
interface Card { gapItem?: string; passed: Step[]; answers: Answers; texts: Partial<Record<Step, string>>; phase: Phase; error: string }

// The letter tab unmounts while the resume tab shows, so each letter's card lives here
// for the popup's life: a switch back mustn't lose an answer or ask again (#454).
const cards = new Map<string, Card>()

export default function LetterQuestions({ letterKey, item, description, detail, hosted, onUpdate, fallback }: {
  letterKey: string
  item?: string
  description: string
  detail?: Detail
  hosted: boolean
  onUpdate: (a: Answers & { item?: string }) => Promise<string | null>
  fallback: ReactNode
}) {
  const inputId = useId()
  const [card, setCardState] = useState<Card>(() => {
    // One missing item per letter; the next waits for a later letter (#454).
    const first = cards.get(letterKey) ?? { gapItem: item && itemQuestion(item, description).askable ? item : undefined, passed: [], answers: { gapLine: '', leave: false, detailLine: '', whyLine: '' }, texts: {}, phase: 'asking', error: '' }
    cards.set(letterKey, first)
    return first
  })
  const [text, setText] = useState('')
  // Reads the stored card, so an update that ends after a tab switch still lands (#454).
  const setCard = (patch: Partial<Card>) => {
    const next = { ...cards.get(letterKey)!, ...patch }
    cards.set(letterKey, next)
    setCardState(next)
  }
  const { gapItem, passed, answers, texts, phase, error } = card

  // The card eases to each step's height instead of jumping (#454).
  const [height, setHeight] = useState<number>()
  const observer = useRef<ResizeObserver>()
  const measure = useCallback((el: HTMLDivElement | null) => {
    observer.current?.disconnect()
    if (!el) return
    observer.current = new ResizeObserver(() => setHeight(el.offsetHeight))
    observer.current.observe(el)
  }, [])

  const steps: Step[] = [...(gapItem && item === gapItem ? ['gap' as const] : []), ...(detail ? ['detail' as const] : []), 'why']
  // The why-line alone is no reason to show the card (#454).
  if (phase === 'skipped' || (phase === 'asking' && !passed.length && steps.length === 1)) return <>{fallback}</>

  async function finish(all: Answers) {
    if (!all.gapLine && !all.detailLine && !all.whyLine) return setCard({ phase: 'skipped' })
    setCard({ phase: 'updating', error: '' })
    const failed = await onUpdate({ ...all, item: gapItem })
    if (failed) setCard({ phase: 'failed', error: failed })
    else setCard({ phase: all.detailLine || all.whyLine || (all.gapLine && !all.leave) ? 'updated' : 'saved' })
  }

  function advance(step: Step, patch: Partial<Answers> = {}) {
    const all = { ...answers, ...patch }
    const done = [...passed, step]
    setCard({ answers: all, passed: done, texts: { ...texts, [step]: step === 'gap' ? '' : text } })
    setText('')
    if (steps.every((s) => done.includes(s))) void finish(all)
  }

  const CLEARED: Record<Step, Partial<Answers>> = { gap: { gapLine: '', leave: false }, detail: { detailLine: '' }, why: { whyLine: '' } }
  function back() {
    const step = passed[passed.length - 1]
    setCard({ passed: passed.slice(0, -1), answers: { ...answers, ...CLEARED[step] } })
    setText(texts[step] ?? '')
  }

  const current = phase === 'asking' ? steps.find((s) => !passed.includes(s)) : undefined
  const last = steps.filter((s) => !passed.includes(s)).length === 1
  const status = { asking: '', skipped: '', failed: '', updating: 'Updating your letter…', updated: 'Done. Your letter now uses your answers.', saved: `Saved. You won't be asked about ${gapItem} again.` }[phase]
  const hint = current === 'why' ? 'Used for this letter only.' : 'Saved for your next letters too.'

  return (
    <section className="letter-questions" aria-label="Make this letter stronger" style={{ height }}>
      <div className="lq-body" ref={measure}>
      <div className="lq-head">
        <span className="lq-title">Make this letter stronger</span>
        {current && <span className="lq-step">{steps.indexOf(current) + 1} of {steps.length}</span>}
      </div>

      <p className="lq-status" role="status">{phase === 'updating' && <span className="lq-dot" aria-hidden="true" />}{status}</p>
      {phase === 'failed' && (
        <>
          <p className="question-error" role="alert">{error}</p>
          <div className="lq-foot">
            <button type="button" className="btn btn-primary btn-sm" onClick={() => void finish(answers)}>Try again</button>
            <button type="button" className="lq-skip" onClick={() => setCard({ phase: 'skipped' })}>Not now</button>
          </div>
        </>
      )}

      {current === 'gap' && gapItem && (
        <>
          <p className="question-text">The posting requires <strong>{gapItem}</strong>. {itemQuestion(gapItem, description).credential ? 'Do you have it?' : 'Have you worked with it?'}</p>
          <AnswerButtons
            item={gapItem}
            description={description}
            next="Next"
            onPick={(c) => advance('gap', { gapLine: choiceLine(gapItem, c), leave: c.answer === 'leave' })}
          />
        </>
      )}
      {current && current !== 'gap' && (
        <form className="lq-text" onSubmit={(e) => {
          e.preventDefault()
          advance(current, current === 'detail' && detail ? { detailLine: detailLine(detail, text) } : { whyLine: whyLine(text) })
        }}>
          <label className="question-text" htmlFor={inputId}>{current === 'detail' ? detail?.question : 'Why do you want this job?'}</label>
          <div className="answer-row">
            <input
              key={current}
              id={inputId}
              className="form-input"
              autoFocus={passed.length > 0}
              placeholder={current === 'detail' ? 'One line. A number helps.' : 'One line, in your words'}
              maxLength={current === 'detail' ? 300 : 200}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <button type="submit" className="btn btn-primary btn-sm" disabled={!text.trim()}>{last ? 'Done' : 'Next'}</button>
          </div>
        </form>
      )}
      {current && (
        <div className="lq-foot">
          {passed.length > 0 && (
            <button type="button" className="lq-back" aria-label="Back to the previous question" onClick={back}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
              Back
            </button>
          )}
          <span className="lq-hint">{hosted ? `Free. ${hint}` : hint}</span>
          <button type="button" className="lq-skip" onClick={() => advance(current)}>Skip</button>
        </div>
      )}
      </div>
    </section>
  )
}
