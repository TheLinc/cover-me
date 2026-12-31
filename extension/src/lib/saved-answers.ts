import { applyChange, type Answer, type Change, EMPTY, type Experience } from './experience'
import { pickFacts } from './facts'
import { getSession, getSettings, resolveMode, withLock } from './storage'
import type { JobData, TailoredResume } from '../types'

export type Owner = string

export const OWN_KEY = 'own-key'

// Two people can use one browser, so each list is kept under its account, apart from own-key answers (#686).
// An account's changes wait in unsent until the worker has sent them (#687).
export interface Entry { list: Experience; unsent?: Change[] }
type Saved = Record<Owner, Entry>

export async function all(): Promise<Saved> {
  const { savedAnswers } = await chrome.storage.local.get('savedAnswers')
  return (savedAnswers as Saved) ?? {}
}

export function changeSaved<T>(change: (saved: Saved) => { saved?: Saved; result: T } | Promise<{ saved?: Saved; result: T }>): Promise<T> {
  return withLock('saved-answers', async () => {
    const { saved, result } = await change(await all())
    if (saved) await chrome.storage.local.set({ savedAnswers: saved })
    return result
  })
}

export async function answersOwner(): Promise<Owner | null> {
  if (resolveMode(await getSettings()) === 'byok') return OWN_KEY
  return (await getSession())?.user?.id ?? null
}

export async function getAnswers(owner: Owner | null): Promise<Experience> {
  return (owner && (await all())[owner]?.list) || EMPTY
}

export function changeAnswers(owner: Owner, change: Change): Promise<Experience | 'full'> {
  return changeSaved<Experience | 'full'>((saved) => {
    const entry = saved[owner] ?? { list: EMPTY }
    const result = applyChange(entry.list, change)
    if (result === 'full') return { result }
    const unsent = owner === OWN_KEY ? undefined : [...entry.unsent ?? [], change]
    return { saved: { ...saved, [owner]: { ...entry, list: result.next, ...(unsent && { unsent }) } }, result: result.next }
  })
}

export async function addFacts(typed: string[], run: { job: JobData; resumeText?: string; use: 'resume' | 'text'; last?: TailoredResume }): Promise<{ notes?: string; answers: Answer[]; sent: string[] }> {
  const { answers } = await getAnswers(await answersOwner())
  const { notes, skills } = pickFacts({
    answers, description: run.job.description ?? '', last: run.last, resumeText: run.resumeText ?? '', use: run.use,
    notes: typed.filter(Boolean).join('\n\n'),
  })
  return { notes: notes || undefined, answers, sent: skills }
}
