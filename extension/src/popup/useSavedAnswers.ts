import { useEffect, useState } from 'react'
import { type Change, type Experience } from '../lib/experience'
import { answersOwner, changeAnswers, getAnswers } from '../lib/saved-answers'
import { OWN_KEY, type Owner } from '../lib/storage'

// The worker sends it, so a closed panel doesn't stop it, and reads the account's list after (#687).
const sync = (owner: Owner | null) => { if (owner && owner !== OWN_KEY) void chrome.runtime.sendMessage({ type: 'SYNC_ANSWERS' }).catch(() => {}) }

export interface SavedAnswers extends Experience {
  owner: Owner | null
  change: (c: Change) => Promise<boolean>
}

export function useSavedAnswers(): SavedAnswers | null {
  const [saved, setSaved] = useState<{ owner: Owner | null; list: Experience } | null>(null)

  useEffect(() => {
    let live = true
    const load = async () => {
      const owner = await answersOwner()
      const list = await getAnswers(owner)
      if (live) setSaved({ owner, list })
      return owner
    }
    const onChange = (changes: Record<string, unknown>, area: string) => {
      if (area !== 'local') return
      if (['settings', 'session'].some((k) => k in changes)) void load().then(sync)
      else if ('savedAnswers' in changes) void load()
    }
    void load().then(sync)
    chrome.storage.onChanged.addListener(onChange)
    return () => {
      live = false
      chrome.storage.onChanged.removeListener(onChange)
    }
  }, [])

  if (!saved) return null
  const { owner, list } = saved
  return {
    ...list, owner,
    change: async (c) => {
      const next = owner ? await changeAnswers(owner, c) : 'full'
      if (next === 'full') return false
      setSaved({ owner, list: next })
      sync(owner)
      return true
    },
  }
}
