import { useEffect, useRef, useState } from 'react'
import { isRunKey, runKey, runRecords } from '../lib/tab-state'
import type { CoverJob, TailorJob } from '../types'

export interface OtherTabRun {
  tabId: number
  company: string
  kind: 'letter' | 'resume'
  ready: boolean
  startedAt: number
}

type Run = CoverJob | TailorJob

export function runStatus(letter?: string, resume?: string): string {
  return letter === 'loading' ? 'Writing…'
    : resume === 'loading' ? 'Tailoring…'
    : letter === 'error' ? 'Letter failed'
    : resume === 'error' ? 'Tailoring failed'
    : letter === 'done' || resume === 'done' ? 'Done'
    : ''
}

const tabOf = (key: string) => Number(key.split(':')[1])

export function useTabRuns(current: number | undefined): { others: OtherTabRun[]; status: string | null } {
  const [runs, setRuns] = useState<Record<string, Run> | null>(null)
  const [ready, setReady] = useState<string[]>([])
  // A panel stays on its own tab, so what the user has seen is the tab they
  // bring up, not the panel's (#522).
  const [active, setActive] = useState(current)
  const viewing = useRef(active)
  viewing.current = active

  useEffect(() => {
    let windowId: number | undefined
    void (async () => { windowId = await chrome.tabs.getCurrent() ? undefined : (await chrome.windows.getCurrent()).id })()
    void chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => { if (tab?.id !== undefined) setActive(tab.id) })
    const activated = (info: chrome.tabs.TabActiveInfo) => { if (windowId === undefined || info.windowId === windowId) setActive(info.tabId) }
    chrome.tabs.onActivated.addListener(activated)
    return () => chrome.tabs.onActivated.removeListener(activated)
  }, [])
  useEffect(() => setActive(current), [current])

  useEffect(() => {
    void runRecords().then((all) => setRuns(all as Record<string, Run>))
    // Progress lands a few times a second, so changes are applied, not read again (#522).
    const changed = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area !== 'local') return
      const keys = Object.keys(changes).filter(isRunKey)
      if (!keys.length) return
      setRuns((cur) => {
        const next = { ...cur ?? {} }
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
    if (active !== undefined) setReady((cur) => cur.filter((k) => tabOf(k) !== active))
  }, [active])

  if (!runs) return { others: [], status: null }
  const others = Object.entries(runs)
    .filter(([k, r]) => tabOf(k) !== current && (r.status === 'loading' || ready.includes(k)))
    .map(([k, r]) => ({ tabId: tabOf(k), company: r.job.company, kind: k.startsWith('coverJob') ? 'letter' as const : 'resume' as const, ready: r.status !== 'loading', startedAt: r.startedAt }))
    .sort((p, q) => Number(q.ready) - Number(p.ready) || p.startedAt - q.startedAt)
  const status = current === undefined ? '' : runStatus(runs[runKey('coverJob', current)]?.status, runs[runKey('tailorJob', current)]?.status)
  return { others, status }
}
