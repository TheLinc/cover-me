import { applyChange, type Change, EMPTY, type Experience } from './experience'
import { ensureValidSession, experienceViaBackend } from './auth'
import { all, changeSaved } from './saved-answers'
import { getSession, getSettings, resolveMode } from './storage'

const same = (a?: Change, b?: Change) => !!a && !!b && JSON.stringify(a) === JSON.stringify(b)
const onTop = (list: Experience, unsent: Change[]) => unsent.reduce((e, c) => {
  const r = applyChange(e, c)
  return r === 'full' ? e : r.next
}, list)

// The reply replaces the list here, with what is still waiting put back on top (#687).
function settle(owner: string, sent: Change | undefined, list?: Experience) {
  return changeSaved(async (saved) => {
    const entry = saved[owner] ?? { list: list ?? EMPTY }
    const unsent = same(entry.unsent?.[0], sent) ? entry.unsent!.slice(1) : entry.unsent ?? []
    const stillIn = (await getSession())?.user.id === owner
    return { saved: { ...saved, [owner]: { ...entry, unsent, ...(list && stillIn && { list: onTop(list, unsent) }) } }, result: undefined }
  })
}

async function syncOnce(): Promise<void> {
  if (resolveMode(await getSettings()) !== 'hosted') return
  const session = await ensureValidSession()
  if (!session) return
  const owner = session.user.id
  for (let sent = false; ; sent = true) {
    const change = (await all())[owner]?.unsent?.[0]
    if (sent && !change) return
    const res = await experienceViaBackend(session.access_token, change).catch(() => null)
    if (!res) return
    const body = await res.json().catch(() => ({})) as Experience & { code?: string }
    if (res.ok) await settle(owner, change, body)
    else if (change && (res.status === 400 || res.status === 413 || body.code === 'FULL')) await settle(owner, change)
    else return
    if (!change) return
  }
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
