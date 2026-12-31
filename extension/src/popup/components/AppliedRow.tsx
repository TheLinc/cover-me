import { useEffect, useLayoutEffect, useRef } from 'react'
import type { CheckInState } from '../useCheckIn'
import { DismissIcon } from './CheckIn'
import DashboardLink from './DashboardLink'
import { AnswerIcon } from './icons'
import { Reveal } from './TemplatePicker'

const CLOSES_AFTER = 6000

export default function AppliedRow({ checkIn }: { checkIn: CheckInState }) {
  const { question, answer, undo, stop, close } = checkIn
  const open = question?.kind === 'applied'
  // What the row last said stays in it while it shrinks away (#540).
  const last = useRef(checkIn)
  if (open) last.current = checkIn
  const { said, saving, failed, question: shown } = last.current
  const row = useRef<HTMLDivElement>(null)
  const answers = useRef<HTMLDivElement>(null)
  const result = useRef<HTMLDivElement>(null)
  const focused = useRef(said)

  useEffect(() => {
    answers.current?.toggleAttribute('inert', !!said)
    result.current?.toggleAttribute('inert', !said)
    if (focused.current !== said && open) (said ? result : answers).current?.focus({ preventScroll: true })
    focused.current = said
  }, [said, open])

  useLayoutEffect(() => {
    if (open || !row.current?.contains(document.activeElement)) return
    row.current.parentElement?.querySelector<HTMLElement>('.letter-actions button')?.focus({ preventScroll: true })
  }, [open])

  useEffect(() => {
    if (!open || !said || saving) return
    const timer = setInterval(() => { if (!row.current?.matches(':hover, :has(:focus-visible)')) close() }, CLOSES_AFTER)
    return () => clearInterval(timer)
  }, [open, said, saving, failed])

  const title = said === 'moved' ? 'Already updated' : 'Marked as applied'
  return (
    <div ref={row} className="applied-row">
      <span className="sr-only" role="status">{open ? (said ? title : 'Did you apply?') : ''}</span>
      <Reveal shown={open}>
        <div className={`applied-box${said ? ' applied-said' : ''}${said === 'moved' ? ' applied-moved' : ''}`}>
          <div className="applied-slides">
            <div ref={answers} role="group" aria-label="Did you apply?" tabIndex={-1} className={`applied-pane${said ? '' : ' just-shown'}`}>
              <p className="check-in-title">Did you apply?</p>
              <button className="btn btn-primary" aria-disabled={saving} onClick={() => void answer('applied')}><AnswerIcon name="check" />Yes</button>
              <button className="btn btn-answer" aria-disabled={saving} onClick={() => void answer('not_yet')}><AnswerIcon name="clock" />Not yet</button>
              <button className="news-dismiss" aria-disabled={saving} aria-label="Stop asking about this job" title="Stop asking about this job" onClick={() => void stop()}><DismissIcon /></button>
            </div>
            <div ref={result} role="group" aria-label={title} tabIndex={-1} className={`applied-pane${said ? ' just-shown' : ''}`}>
              <span className="applied-tick"><AnswerIcon name={said === 'moved' ? 'board' : 'check'} size={12} /></span>
              <p className="check-in-title">{said === 'moved' || !shown?.account ? title : <><span className="when-narrow">Applied</span><span className="when-wide">{title}</span></>}</p>
              {said !== 'moved' && <button className="btn btn-answer" aria-disabled={saving} onClick={() => void undo()}><AnswerIcon name="undo" />Undo</button>}
              {shown?.account && (
                <DashboardLink className="btn btn-answer" path="/dashboard/applications">
                  <span className="when-narrow">My applications</span>
                  <span className="when-wide"><AnswerIcon name="board" />See my applications</span>
                </DashboardLink>
              )}
            </div>
          </div>
          {failed && <p role="alert" className="check-in-failed">Couldn&apos;t {said ? 'undo' : 'save'} that. Try again.</p>}
        </div>
      </Reveal>
    </div>
  )
}
