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
  const pageKey = useRef(key)

  function show(q: Question | null) {
    shown.current = q
    setQuestion(q)
    setSaid(null)
    setSaving(false)
    setFailed(false)
  }

  useEffect(() => {
    pageKey.current = key
    if (page === undefined) return
    let current = true
    void nextQuestion(page).then((q) => { if (current) show(q) })
    return () => { current = false }
  }, [key])

  async function ask(job: CheckInJob) {
    if (shown.current?.kind === 'applied') return
    const at = pageKey.current
    const q = await askApplied(job)
    if (q && pageKey.current === at) show(q)
  }

  async function run(save: (q: Question) => Promise<boolean>, next: () => void) {
    const q = shown.current
    if (!q) return false
    setSaving(true)
    setFailed(false)
    const saved = await save(q).catch(() => null)
    if (shown.current !== q) return false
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
