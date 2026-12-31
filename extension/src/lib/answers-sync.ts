import { type Answer, applyChange, type Change, type Experience, skillKey } from './experience'
import { isCredential, keepable, missingNames } from './facts'
import { jobKey } from './history'
import type { TailoredHistoryEntry } from '../types'
import { ensureValidSession, experienceViaBackend } from './auth'
import { all, answersOwner, asChange, changeAnswers, changeSaved, getAnswers, hasSkill, withChanges } from './saved-answers'
import { type Entry, entryOf, getSession, getSettings, getTailoredHistory, OWN_KEY, resolveMode, type Saved } from './storage'

const same = (a?: Change, b?: Change) => !!a && !!b && JSON.stringify(a) === JSON.stringify(b)
const onTop = (list: Experience, unsent: Change[]) => unsent.reduce((e, c) => {
  const r = applyChange(e, c)
  return r === 'full' ? e : r.next
}, list)

function settle(owner: string, sent: Change | undefined, list?: Experience) {
  return changeSaved(async (saved) => {
    const entry = entryOf(saved, owner)
    const unsent = same(entry.unsent?.[0], sent) ? entry.unsent!.slice(1) : entry.unsent ?? []
    const stillIn = (await getSession())?.user.id === owner
    return { saved: { ...saved, [owner]: { ...entry, unsent, ...(list && stillIn && { list: onTop(list, unsent), synced: true as const }) } }, result: undefined }
  })
}

async function syncOnce(): Promise<void> {
  if (resolveMode(await getSettings()) !== 'hosted') return
  const session = await ensureValidSession()
  if (!session) return
  const owner = session.user.id
  let change = (await all())[owner]?.unsent?.[0]
  do {
    const res = await experienceViaBackend(session.access_token, change).catch(() => null)
    if (!res) return
    const body = await res.json().catch(() => ({})) as Experience & { code?: string }
    if (res.ok && Array.isArray(body.answers) && Array.isArray(body.asked)) await settle(owner, change, body)
    else if (change && (res.status === 400 || res.status === 413 || body.code === 'FULL')) await settle(owner, change)
    else return
  } while ((change = (await all())[owner]?.unsent?.[0]))
}

let running: Promise<void> | null = null
let again = false

export function syncAnswers(): Promise<void> {
  if (running) {
    again = true
    return running
  }
  running = (async () => {
    do {
      again = false
      await syncOnce()
    } while (again)
  })().finally(() => { running = null })
  return running
}

export function repeatedSkills(history: TailoredHistoryEntry[], userId: string, e: Experience): string[] {
  const known = new Set([...e.answers.map((a) => a.skill), ...e.asked].map(skillKey))
  const jobs = new Map<string, { skill: string; jobs: Set<string> }>()
  for (const entry of history.filter((h) => h.countsFor === userId)) {
    for (const skill of missingNames(entry.resume)) {
      const key = skillKey(skill)
      if (known.has(key) || !keepable(skill) || isCredential(skill)) continue
      const seen = jobs.get(key) ?? { skill, jobs: new Set<string>() }
      seen.jobs.add(jobKey(entry.job))
      jobs.set(key, seen)
    }
  }
  return [...jobs.values()].filter((s) => s.jobs.size > 1).map((s) => s.skill)
}

export async function askRepeated(userId: string): Promise<void> {
  const skills = repeatedSkills(await getTailoredHistory(), userId, await getAnswers(userId))
  if (!skills.length) return
  await changeAnswers(userId, { type: 'asked', skills })
  await syncAnswers()
}

// Own-key answers belong to whoever used the key, so once one account takes them, the next one on this computer isn't offered them (#687).
function toBring(saved: Saved, e: Entry): Answer[] {
  const ownKey = saved[OWN_KEY]?.claimedBy ? [] : saved[OWN_KEY]?.list.answers ?? []
  const all = [...e.held ?? [], ...ownKey].filter((a) => !hasSkill(e.list, a.skill))
  return all.filter((a, i) => all.findIndex((b) => skillKey(b.skill) === skillKey(a.skill)) === i)
}

async function account(): Promise<string | null> {
  const owner = await answersOwner()
  return owner && owner !== OWN_KEY ? owner : null
}

export async function bringOffer(): Promise<{ owner: string; skills: string[] } | null> {
  const owner = await account()
  if (!owner) return null
  const saved = await all()
  const e = entryOf(saved, owner)
  const skills = e.synced && !e.offered ? toBring(saved, e).map((a) => a.skill) : []
  return skills.length ? { owner, skills } : null
}

export async function bringAnswers(owner: string, yes: boolean): Promise<void> {
  await changeSaved(async (saved) => {
    if ((await account()) !== owner) return { result: undefined }
    const e = entryOf(saved, owner)
    let next: Entry = { ...e, offered: true }
    for (const a of yes ? toBring(saved, e) : []) {
      const added = withChanges(owner, next, [asChange(a)])
      if (added !== 'full') next = { ...added, held: added.held?.filter((h) => h !== a), local: added.local?.filter((k) => k !== skillKey(a.skill)) }
    }
    const ownKey = saved[OWN_KEY]
    return { saved: { ...saved, [owner]: next, ...(yes && ownKey && { [OWN_KEY]: { ...ownKey, claimedBy: owner } }) }, result: undefined }
  })
}
