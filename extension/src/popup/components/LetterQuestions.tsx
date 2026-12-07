import { useState, type ReactNode } from 'react'
import { ANSWER_LABELS, type Detail } from '../../lib/ai/letter'
import { answerChoices, answerLine, unanswered, type GapAnswer } from '../../lib/gap-answers'

const CHOICE_TEXT: Record<GapAnswer, string> = {
  have: 'Yes',
  getting: 'Working on it',
  new: 'Learning it',
  leave: 'No',
}

export const openItem = (gaps: string[], context: string): string | undefined => unanswered(gaps, context)[0]

// The why-line alone is no reason to show the card (#454).
export const questionCount = (item: string | undefined, detail: Detail | undefined) => (item || detail ? Number(!!item) + Number(!!detail) + 1 : 0)

export const detailLine = (detail: Detail, answer: string) => (answer.trim() ? `${detail.role || 'Result'}: ${answer.trim()}` : '')

export const whyLine = (why: string) => (why.trim() ? `${ANSWER_LABELS.why}: ${why.trim()}` : '')

export interface GapChoice { answer: GapAnswer; note: string }

export const choiceLine = (item: string, choice: GapChoice | null) => (choice ? answerLine(item, choice.answer, choice.answer === 'getting' ? choice.note : '') : '')

// One tap answers; only "Working on it" asks for more, and that is optional (#454).
export function AnswerButtons({ item, description, haveLabel = CHOICE_TEXT.have, next, onPick }: {
  item: string; description: string; haveLabel?: string; next: string; onPick: (choice: GapChoice) => void
}) {
  const [getting, setGetting] = useState(false)
  const [note, setNote] = useState('')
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
    <div className="answer-buttons" role="group" aria-label={`Do you have ${item}?`}>
      {answerChoices(item, description).map((a) => (
        <button key={a} type="button" className="answer-button" onClick={() => (a === 'getting' ? setGetting(true) : onPick({ answer: a, note: '' }))}>
          {a === 'have' ? haveLabel : CHOICE_TEXT[a]}
        </button>
      ))}
    </div>
  )
}

type Step = 'gap' | 'detail' | 'why'
type Answers = { gapLine: string; leave: boolean; detailLine: string; whyLine: string }
const NONE: Answers = { gapLine: '', leave: false, detailLine: '', whyLine: '' }

export default function LetterQuestions({ item, description, detail, onUpdate, fallback }: {
  item?: string
  description: string
  detail?: Detail
  onUpdate: (a: Answers & { item?: string }) => Promise<string | null>
  fallback: ReactNode
}) {
  // One missing item per letter; the next waits for a later letter (#454).
  const [gapItem] = useState(item)
  const [passed, setPassed] = useState<Step[]>([])
  const [answers, setAnswers] = useState<Answers>(NONE)
  const [text, setText] = useState('')
  const [phase, setPhase] = useState<'asking' | 'updating' | 'updated' | 'saved' | 'failed' | 'skipped'>('asking')
  const [error, setError] = useState('')

  const steps: Step[] = [...(gapItem && item === gapItem ? ['gap' as const] : []), ...(detail ? ['detail' as const] : []), 'why']
  if (phase === 'skipped' || (phase === 'asking' && !passed.length && steps.length === 1)) return <>{fallback}</>

  async function finish(all: Answers) {
    if (!all.gapLine && !all.detailLine && !all.whyLine) return setPhase('skipped')
    setPhase('updating')
    setError('')
    const failed = await onUpdate({ ...all, item: gapItem })
    if (failed) {
      setError(failed)
      setPhase('failed')
    } else setPhase(all.detailLine || all.whyLine || (all.gapLine && !all.leave) ? 'updated' : 'saved')
  }

  function advance(step: Step, patch: Partial<Answers> = {}) {
    const all = { ...answers, ...patch }
    const done = [...passed, step]
    setAnswers(all)
    setPassed(done)
    setText('')
    if (steps.every((s) => done.includes(s))) void finish(all)
  }

  const current = steps.find((s) => !passed.includes(s))
  const last = steps.filter((s) => !passed.includes(s)).length === 1
  const position = `${steps.indexOf(current ?? 'why') + 1} of ${steps.length}`

  return (
    <section className="letter-questions" aria-label="Make this letter stronger">
      <div className="lq-head">
        <span className="lq-title">Make this letter stronger</span>
        {phase === 'asking' && <span className="lq-step">{position}</span>}
      </div>

      {phase === 'updating' && <p className="lq-status" role="status"><span className="lq-dot" aria-hidden="true" />Updating your letter…</p>}
      {phase === 'updated' && <p className="lq-status" role="status">Done. Your letter now uses your answers.</p>}
      {phase === 'saved' && <p className="lq-status" role="status">Saved. You won&apos;t be asked about {gapItem} again.</p>}
      {phase === 'failed' && (
        <>
          <p className="question-error" role="alert">{error}</p>
          <div className="lq-foot">
            <button type="button" className="btn btn-primary btn-sm" onClick={() => void finish(answers)}>Try again</button>
            <button type="button" className="lq-skip" onClick={() => setPhase('skipped')}>Not now</button>
          </div>
        </>
      )}

      {phase === 'asking' && current === 'gap' && gapItem && (
        <>
          <p className="question-text">The posting requires <strong>{gapItem}</strong>. Do you have it?</p>
          <AnswerButtons
            item={gapItem}
            description={description}
            next={last ? 'Done' : 'Next'}
            onPick={(c) => advance('gap', { gapLine: choiceLine(gapItem, c), leave: c.answer === 'leave' })}
          />
        </>
      )}
      {phase === 'asking' && current !== 'gap' && current && (
        <form className="lq-text" onSubmit={(e) => {
          e.preventDefault()
          advance(current, current === 'detail' && detail ? { detailLine: detailLine(detail, text) } : { whyLine: whyLine(text) })
        }}>
          <label className="question-text" htmlFor="lq-input">{current === 'detail' ? detail?.question : 'Why do you want this job?'}</label>
          <div className="answer-row">
            <input
              id="lq-input"
              className="form-input"
              placeholder={current === 'detail' ? 'One line. A number helps.' : 'One line, in your words'}
              maxLength={current === 'detail' ? 300 : 200}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <button type="submit" className="btn btn-primary btn-sm" disabled={!text.trim()}>{last ? 'Done' : 'Next'}</button>
          </div>
        </form>
      )}
      {phase === 'asking' && current && (
        <div className="lq-foot">
          <span className="lq-hint">Free. Your answers are saved for next time.</span>
          <button type="button" className="lq-skip" onClick={() => advance(current)}>Skip</button>
        </div>
      )}
    </section>
  )
}
