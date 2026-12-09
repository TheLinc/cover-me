import { useEffect, useState } from 'react'
import { isRunKey, runRecords } from '../../lib/tab-state'
import { checkForUpdate, updateReady, type UpdateState } from '../../lib/update'

export default function UpdateReady() {
  const [state, setState] = useState<UpdateState>({})

  useEffect(() => {
    const wanted = (k: string) => k === 'pendingUpdate' || isRunKey(k)
    void Promise.all([chrome.storage.local.get('pendingUpdate'), runRecords()]).then(([update, runs]) => setState({ ...update, ...runs }))
    void checkForUpdate()
    const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      const keys = area === 'local' ? Object.keys(changes).filter(wanted) : []
      if (!keys.length) return
      setState((cur) => {
        const next = { ...cur }
        for (const k of keys) {
          if (changes[k].newValue === undefined) delete next[k]
          else next[k] = changes[k].newValue
        }
        return next
      })
    }
    chrome.storage.onChanged.addListener(listener)
    return () => chrome.storage.onChanged.removeListener(listener)
  }, [])

  const version = updateReady(state)
  if (!version) return null

  return (
    <button className="btn btn-primary update-ready" title={`Cover Me ${version} is ready. Restart to update.`} onClick={() => chrome.runtime.reload()}>
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 12a9 9 0 11-3-6.7L21 8" />
        <path d="M21 3v5h-5" />
      </svg>
      Update
    </button>
  )
}
