import { useEffect, useRef, useState } from 'react'
import { isRunKey, runRecords } from '../lib/tab-state'
import type { CoverJob, TailorJob } from '../types'

export interface OtherTabRun {
  tabId: number
  company: string
  kind: 'letter' | 'resume'
  ready: boolean
  startedAt: number
}

type Run = CoverJob | TailorJob

const tabOf = (key: string) => Number(key.split(':')[1])

export function useOtherTabRuns(current: number | undefined): OtherTabRun[] {
  const [runs, setRuns] = useState<Record<string, Run>>({})
  const [ready, setReady] = useState<string[]>([])
  const viewing = useRef(current)
  viewing.current = current

  useEffect(() => {
    void runRecords().then((all) => setRuns(all as Record<string, Run>))
    // Progress lands a few times a second, so changes are applied, not read again (#522).
    const changed = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area !== 'local') return
      const keys = Object.keys(changes).filter(isRunKey)
      if (!keys.length) return
      setRuns((cur) => {
        const next = { ...cur }
        for (const k of keys) {
          if (changes[k].newValue) next[k] = changes[k].newValue as Run
          else delete next[k]
        }
        return next
      })
      const finished = keys.filter((k) => tabOf(k) !== viewing.current && (changes[k].oldValue as Run | undefined)?.status === 'loading' && (changes[k].newValue as Run | undefined)?.status === 'done')
      const gone = keys.filter((k) => !changes[k].newValue)
      if (finished.length || gone.length) setReady((cur) => [...cur.filter((k) => !gone.includes(k)), ...finished])
    }
    chrome.storage.onChanged.addListener(changed)
    return () => chrome.storage.onChanged.removeListener(changed)
  }, [])

  useEffect(() => {
    if (current !== undefined) setReady((cur) => cur.filter((k) => tabOf(k) !== current))
  }, [current])

  return Object.entries(runs)
    .filter(([k, r]) => tabOf(k) !== current && (r.status === 'loading' || ready.includes(k)))
    .map(([k, r]) => ({ tabId: tabOf(k), company: r.job.company, kind: k.startsWith('coverJob') ? 'letter' as const : 'resume' as const, ready: r.status !== 'loading', startedAt: r.startedAt }))
    .sort((p, q) => Number(q.ready) - Number(p.ready) || p.startedAt - q.startedAt)
}
