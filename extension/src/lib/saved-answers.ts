import { applyChange, type Answer, type Change, EMPTY, type Experience, skillKey } from './experience'
import { pickFacts } from './facts'
import { type Entry, entryOf, getSession, getSettings, OWN_KEY, type Owner, resolveMode, type Saved, withLock } from './storage'
import type { JobData, TailoredResume } from '../types'

export const hasSkill = (e: Experience, skill: string) => e.answers.some((a) => skillKey(a.skill) === skillKey(skill))
const view = (e: Entry): Experience => ({ ...e.list, answers: [...e.list.answers, ...(e.held ?? []).filter((a) => !hasSkill(e.list, a.skill))] })
export const asChange = (a: Answer): Change => ({ type: 'answer', skill: a.skill, have: a.have, ...(a.have && { jobs: a.jobs }) })

export function withChanges(owner: Owner, entry: Entry, changes: Change[]): Entry | 'full' {
  let list = entry.list
  for (const c of changes) {
    const r = applyChange(list, c)
    if (r === 'full') return r
    list = r.next
  }
  return { ...entry, list, ...(owner !== OWN_KEY && { unsent: [...entry.unsent ?? [], ...changes] }) }
}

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
  return owner ? view(entryOf(await all(), owner)) : EMPTY
}

export function changeAnswers(owner: Owner, change: Change): Promise<Experience | 'full'> {
  return changeSaved<Experience | 'full'>((saved) => {
    const entry = entryOf(saved, owner)
    const key = 'skill' in change ? skillKey(change.skill) : null
    const local = !!key && !!entry.local?.includes(key)
    const kept = local && !hasSkill(entry.list, key) && applyChange({ answers: entry.held ?? [], asked: [] }, change)
    const next = kept ? (kept === 'full' ? kept : { ...entry, held: kept.next.answers })
      : withChanges(owner, local ? { ...entry, held: entry.held?.filter((a) => skillKey(a.skill) !== key), local: entry.local!.filter((k) => k !== key) } : entry, [change])
    if (next === 'full') return { result: next }
    return { saved: { ...saved, [owner]: next }, result: view(next) }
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
