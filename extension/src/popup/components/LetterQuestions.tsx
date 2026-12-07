import { useId, useState } from 'react'
import { ANSWER_LABELS, type Detail } from '../../lib/ai/letter'
import { answerChoices, answerLine, unanswered, type GapAnswer } from '../../lib/gap-answers'
import { ChevronIcon } from './icons'
import { Reveal } from './TemplatePicker'

const CHOICE_TEXT: Record<GapAnswer, string> = {
  have: 'I have it',
  getting: "I'm getting it",
  new: "Mention it: I'm new to it",
  leave: 'Leave it out',
}

export const openItem = (gaps: string[], context: string): string | undefined => unanswered(gaps, context)[0]

// The why-line alone is no reason to show the panel (#454).
export const questionCount = (item: string | undefined, detail: Detail | undefined) => (item || detail ? Number(!!item) + Number(!!detail) + 1 : 0)

export const detailLine = (detail: Detail, answer: string) => (answer.trim() ? `${detail.role || 'Result'}: ${answer.trim()}` : '')

export const whyLine = (why: string) => (why.trim() ? `${ANSWER_LABELS.why}: ${why.trim()}` : '')

export interface GapChoice { answer: GapAnswer; note: string }

export function AnswerChoices({ item, description, value, onChange }: { item: string; description: string; value: GapChoice | null; onChange: (v: GapChoice) => void }) {
  const name = useId()
  return (
    <div className="answer-choices">
      <div className="chips" role="radiogroup" aria-label={`${item}: your answer`}>
        {answerChoices(item, description).map((a) => (
          <label key={a} className={`chip chip-choice${value?.answer === a ? ' is-picked' : ''}`}>
            <input type="radio" name={name} value={a} checked={value?.answer === a} onChange={() => onChange({ answer: a, note: value?.note ?? '' })} />
            {CHOICE_TEXT[a]}
          </label>
        ))}
      </div>
      {value?.answer === 'getting' && (
        <input
          className="form-input answer-note"
          aria-label={`${item}: when you expect it (optional)`}
          placeholder="Expected date or a short note (optional)"
          maxLength={120}
          value={value.note}
          onChange={(e) => onChange({ ...value, note: e.target.value })}
        />
      )}
    </div>
  )
}

export const choiceLine = (item: string, choice: GapChoice | null) => (choice ? answerLine(item, choice.answer, choice.answer === 'getting' ? choice.note : '') : '')

export default function LetterQuestions({ item: openNow, description, detail, onUpdate }: {
  item?: string
  description: string
  detail?: Detail
  onUpdate: (a: { item?: string; gapLine: string; leave: boolean; detailLine: string; whyLine: string }) => Promise<string | null>
}) {
  const [open, setOpen] = useState(false)
  // One missing item per letter; the next waits for a later letter (#454).
  const [first] = useState(openNow)
  const item = openNow === first ? openNow : undefined
  const [choice, setChoice] = useState<GapChoice | null>(null)
  const [result, setResult] = useState('')
  const [why, setWhy] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const count = questionCount(item, detail)
  if (!count) return null

  const answered = !!choice || !!result.trim() || !!why.trim()
  async function update() {
    setBusy(true)
    setError('')
    const failed = await onUpdate({
      item,
      gapLine: item ? choiceLine(item, choice) : '',
      leave: choice?.answer === 'leave',
      detailLine: detail ? detailLine(detail, result) : '',
      whyLine: whyLine(why),
    })
    setBusy(false)
    if (failed) setError(failed)
    else {
      setChoice(null)
      setResult('')
      setWhy('')
    }
  }

  return (
    <section className="letter-questions" aria-label="Make it stronger">
      <button type="button" className="regen-toggle" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <ChevronIcon />
        Make it stronger: {count} quick question{count === 1 ? '' : 's'}
      </button>
      <Reveal shown={open}>
        <div className="question-list">
          {item && (
            <div className="question">
              <p className="question-text"><strong>{item}</strong>: the posting requires it, and your resume doesn&apos;t show it.</p>
              <AnswerChoices item={item} description={description} value={choice} onChange={setChoice} />
            </div>
          )}
          {detail && (
            <div className="question">
              <p className="question-text">{detail.question}</p>
              <input className="form-input" aria-label={detail.question} placeholder="One line, with any numbers (optional)" maxLength={300} value={result} onChange={(e) => setResult(e.target.value)} />
            </div>
          )}
          <div className="question">
            <p className="question-text">Why do you want this job?</p>
            <input className="form-input" aria-label="Why do you want this job?" placeholder="One line, in your words (optional)" maxLength={200} value={why} onChange={(e) => setWhy(e.target.value)} />
          </div>
          <div className="question-foot">
            <p className="composer-hint">Doesn&apos;t use a generation. Answers are saved to About you, apart from why you want this job.</p>
            <button type="button" className="btn btn-secondary btn-sm" disabled={!answered || busy} onClick={() => void update()}>
              {busy ? 'Updating…' : 'Update letter'}
            </button>
          </div>
          {error && <p className="question-error" role="alert">{error}</p>}
        </div>
      </Reveal>
    </section>
  )
}
