import { useEffect, useState } from 'react'
import { isRunKey } from '../lib/tab-state'
import type { CoverJob, TailorJob } from '../types'

export interface OtherTabRun {
  tabId: number
  company: string
  kind: 'letter' | 'resume'
  ready: boolean
}

type Run = CoverJob | TailorJob

const tabOf = (key: string) => Number(key.split(':')[1])

// A run on another tab keeps going while the user is elsewhere; the panel says
// so, and says when it's ready until they go back to that tab (#522).
export function useOtherTabRun(current: number | undefined): OtherTabRun | null {
  const [runs, setRuns] = useState<Record<string, Run>>({})
  const [ready, setReady] = useState<string[]>([])

  useEffect(() => {
    void chrome.storage.local.get(null).then((all) => {
      setRuns(Object.fromEntries(Object.entries(all).filter(([k]) => isRunKey(k))) as Record<string, Run>)
    })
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
      const finished = keys.filter((k) => (changes[k].oldValue as Run | undefined)?.status === 'loading' && (changes[k].newValue as Run | undefined)?.status === 'done')
      const gone = keys.filter((k) => !changes[k].newValue)
      if (finished.length || gone.length) setReady((cur) => [...cur.filter((k) => !gone.includes(k)), ...finished])
    }
    chrome.storage.onChanged.addListener(changed)
    return () => chrome.storage.onChanged.removeListener(changed)
  }, [])

  useEffect(() => {
    if (current !== undefined) setReady((cur) => cur.filter((k) => tabOf(k) !== current))
  }, [current])

  const others = Object.entries(runs).filter(([k]) => tabOf(k) !== current)
  const pick = others.find(([, r]) => r.status === 'loading') ?? others.find(([k]) => ready.includes(k))
  if (!pick) return null
  const [key, run] = pick
  return { tabId: tabOf(key), company: run.job.company, kind: key.startsWith('coverJob') ? 'letter' : 'resume', ready: run.status !== 'loading' }
}
