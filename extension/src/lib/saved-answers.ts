import { applyChange, type Answer, type Change, EMPTY, type Experience } from './experience'
import { pickFacts } from './facts'
import { getSession, getSettings, resolveMode, withLock } from './storage'
import type { JobData, TailoredResume } from '../types'

export type Owner = string

// Two people can use one browser, so each list is kept under its account, apart from own-key answers (#686).
type Saved = Record<Owner, { list: Experience }>

async function all(): Promise<Saved> {
  const { savedAnswers } = await chrome.storage.local.get('savedAnswers')
  return (savedAnswers as Saved) ?? {}
}

export async function answersOwner(): Promise<Owner | null> {
  if (resolveMode(await getSettings()) === 'byok') return 'own-key'
  return (await getSession())?.user?.id ?? null
}

export async function getAnswers(owner: Owner | null): Promise<Experience> {
  return (owner && (await all())[owner]?.list) || EMPTY
}

export function changeAnswers(owner: Owner, change: Change): Promise<Experience | 'full'> {
  return withLock('saved-answers', async () => {
    const saved = await all()
    const result = applyChange(saved[owner]?.list ?? EMPTY, change)
    if (result === 'full') return result
    await chrome.storage.local.set({ savedAnswers: { ...saved, [owner]: { ...saved[owner], list: result.next } } })
    return result.next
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
