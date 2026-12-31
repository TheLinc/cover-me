import { applyChange, type Answer, type Change, EMPTY, type Experience, skillKey } from './experience'
import { pickFacts } from './facts'
import { getSession, getSettings, resolveMode, withLock } from './storage'
import type { JobData, TailoredResume } from '../types'

export type Owner = string

export const OWN_KEY = 'own-key'

// Two people can use one browser, so each list is kept under its account, apart from own-key answers (#686).
// An account's changes wait in unsent until the worker has sent them (#687).
export interface Entry { list: Experience; unsent?: Change[]; held?: Answer[]; synced?: true; offered?: true; claimedBy?: string }
export type Saved = Record<Owner, Entry>

// An account's list from before #687 has no unsent. It was promised to stay on this computer, so it is held here, used but not sent (#687).
export function entryOf(saved: Saved, owner: Owner): Entry {
  const e = saved[owner]
  if (owner === OWN_KEY) return e ?? { list: EMPTY }
  if (!e) return { list: EMPTY, unsent: [] }
  return e.unsent ? e : { list: { ...EMPTY, asked: e.list.asked }, unsent: [], held: e.list.answers }
}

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
    const held = 'skill' in change ? entry.held?.find((a) => skillKey(a.skill) === skillKey(change.skill) && !hasSkill(entry.list, a.skill)) : undefined
    const next = withChanges(owner, held ? { ...entry, held: entry.held!.filter((a) => a !== held) } : entry, held ? [asChange(held), change] : [change])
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
