import { useEffect, useState } from 'react'
import { type Change, EMPTY, type Experience } from '../lib/experience'
import { answersOwner, changeAnswers, getAnswers, type Owner } from '../lib/saved-answers'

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
    }
    const onChange = (changes: Record<string, unknown>, area: string) => {
      if (area === 'local' && ['savedAnswers', 'settings', 'session'].some((k) => k in changes)) void load()
    }
    void load()
    chrome.storage.onChanged.addListener(onChange)
    return () => {
      live = false
      chrome.storage.onChanged.removeListener(onChange)
    }
  }, [])

  if (!saved) return null
  const { owner, list } = saved
  return {
    ...EMPTY, ...list, owner,
    change: async (c) => {
      const next = owner ? await changeAnswers(owner, c) : 'full'
      if (next !== 'full') setSaved({ owner, list: next })
      return next !== 'full'
    },
  }
}
