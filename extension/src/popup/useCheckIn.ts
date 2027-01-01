import { useEffect, useRef, useState } from 'react'
import { answerQuestion, askApplied, nextQuestion, undoAnswer, type CheckInJob, type Question, type SentAnswer } from '../lib/check-in'
import { jobKey } from '../lib/history'

export type CheckInState = ReturnType<typeof useCheckIn>

// Undefined means no job is settled yet, so the question on screen stays (#540).
export function useCheckIn(page: CheckInJob | null | undefined) {
  const [question, setQuestion] = useState<Question | null>(null)
  const [said, setSaid] = useState<SentAnswer | 'moved' | null>(null)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const shown = useRef<Question | null>(null)
  const key = page === undefined ? undefined : page && jobKey(page)
  const turn = useRef(0)
  const busy = useRef(false)

  function show(q: Question | null) {
    shown.current = q
    busy.current = false
    setQuestion(q)
    setSaid(null)
    setSaving(false)
    setFailed(false)
  }

  useEffect(() => {
    const mine = ++turn.current
    if (page !== undefined) void nextQuestion(page).then((q) => { if (turn.current === mine) show(q) })
  }, [key])

  async function ask(job: CheckInJob) {
    if (shown.current?.kind === 'applied') return
    const mine = ++turn.current
    const q = await askApplied(job)
    if (q && turn.current === mine) show(q)
  }

  async function run(save: (q: Question) => Promise<boolean>, next: () => void) {
    const q = shown.current
    if (!q || busy.current) return false
    busy.current = true
    turn.current++
    setSaving(true)
    setFailed(false)
    const saved = await save(q).catch(() => null)
    if (shown.current !== q) return false
    busy.current = false
    setSaving(false)
    if (saved) next()
    else if (saved === false) setSaid('moved')
    else setFailed(true)
    return saved === true
  }

  return {
    question, said, saving, failed, ask,
    answer: (a: SentAnswer) => run((q) => answerQuestion(q, a), () => (a === 'not_yet' ? show(null) : setSaid(a))),
    undo: () => (said && said !== 'moved' ? run((q) => undoAnswer(q, said), () => setSaid(null)) : Promise.resolve(false)),
    stop: () => run((q) => answerQuestion(q, 'stop'), () => show(null)),
    close: () => show(null),
  }
}
