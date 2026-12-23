import { fetchResumesFromBackend, ResumeChangedError, ResumeLimitError, updateResumeInBackend, uploadResumeToBackend, type SavedResume } from './auth'
import { designCheckRunning, restoreDesign, sha256Hex } from './design'
import { resetProfileLinks } from './profile-links'
import { mostRecentFirst } from './resumes'
import { changeResumes, getResumes, MAX_RESUMES, updateResume, withLock } from './storage'
import type { AuthSession, ResumeData } from '../types'

const hashOf = (text: string) => sha256Hex(new TextEncoder().encode(text))

// A removal waits for a sync that read the account before it, which would
// otherwise put the removed resume back (#650).
export const syncLocked = <T>(run: () => Promise<T>) => withLock('resume-sync', run)

// The same resumes on both sides, all owned by this account (#650):
// - Everything in the account comes down. What this computer has and the
//   account doesn't goes up, until the account has 5. The rest stays here and
//   the Resume tab asks which to keep.
// - Changes made here and not sent yet (`unsent`, `unsentName`,
//   `unsentPick`) go up. Otherwise the account's text, name and pick win, and
//   a resume the account no longer has was removed on another computer.
// - The latest pick wins. That compares this device's clock with the
//   server's, so a badly wrong clock can keep the older pick (#16).
// - Identical text moves nothing, except a re-read the account hasn't recorded
//   yet (#401).
// - Another account's copies, left in this browser after a sign-out, are never
//   uploaded here: they're removed first. Their owner normally has them in
//   their account, unless their last upload failed (#16).
// force: send a Word file's text even while its design check is running, which
// normally sends it itself.
export function syncResume(sess: AuthSession, { force = false } = {}): Promise<void> {
  return syncLocked(() => sync(sess, force))
}

async function sync(sess: AuthSession, force: boolean): Promise<void> {
  const userId = sess.user.id
  const token = sess.access_token
  const theirs = (r: ResumeData) => !!r.accountId && r.accountId !== userId
  // Removed before the fetch, so a failed fetch can't leave them showing as this account's (#16).
  if ((await getResumes()).some(theirs)) {
    await changeResumes((all) => (theirs(all[0]!) ? mostRecentFirst(all.filter((r) => !theirs(r))) : all.filter((r) => !theirs(r))))
    await resetProfileLinks()
  }
  const remote = await fetchResumesFromBackend(token)
  let lostSignedOut = false
  const merged = await changeResumes(async (all) => {
    const next = await merge(all, remote, userId)
    lostSignedOut = all.some((r) => r.signedOutUpload && !next.some((n) => n.text === r.text))
    return next
  })
  // Links edited beside a signed-out copy may be another person's, like the copy (#16, #473).
  if (lostSignedOut) await resetProfileLinks()

  let room = MAX_RESUMES - remote.length
  for (const r of merged) {
    if (r.signedOutUpload) continue
    const there = remote.find((x) => x.id === r.id)
    if (r.rereadFrom) {
      try {
        await uploadResumeToBackend(token, r, { baseTextHash: r.rereadFrom })
      } catch (err) {
        // The account's text changed after the fetch, so it wins on the next
        // pass. The mark stays until then, so nothing uploads this copy plain (#401).
        if (err instanceof ResumeChangedError) return sync(sess, force)
        throw err
      }
      await updateResume((x) => x.id === r.id && x.text === r.text, ({ rereadFrom: _r, ...x }) => x)
    }
    if (r.unsent) {
      if ((!there && room <= 0) || (!force && designCheckRunning(r.design))) continue
      try {
        await sendResume(token, r)
      } catch (err) {
        if (err instanceof ResumeLimitError) continue
        throw err
      }
      if (!there) room--
    } else if (r.unsentName || r.unsentPick) {
      await updateResumeInBackend(token, r.id!, { ...(r.unsentName ? { name: r.name ?? '' } : {}), ...(r.unsentPick ? { select: true } : {}) })
      await markSent(r, r.id!)
    }
  }

  // Pro: the Word files that go with the account's resumes come down too
  // (#174), unless this computer has its own design for one. A static import:
  // Chrome refuses import() in the service worker, where a Google sign-in runs.
  for (const r of await getResumes()) {
    const hash = !r.design && remote.find((x) => x.id === r.id && x.text === r.text)?.designHash
    if (hash) await restoreDesign(token, hash, r.text)
  }
}

export async function sendResume(token: string, r: ResumeData, parse = false) {
  const { id, structured } = await uploadResumeToBackend(token, r, { parse })
  await markSent(r, id ?? r.id!)
  return structured
}

// A change made while this one was being sent still has to go up (#650).
async function markSent(sent: ResumeData, id: string): Promise<void> {
  await updateResume((r) => r.id === sent.id, (r) => ({
    ...r, id,
    unsent: r.updatedAt !== sent.updatedAt || r.text !== sent.text ? r.unsent : undefined,
    unsentName: r.name !== sent.name ? r.unsentName : undefined,
    unsentPick: r.lastUsedAt !== sent.lastUsedAt ? r.unsentPick : undefined,
  }))
}

// What a hosted run sends as resumeId. A resume the account doesn't have yet
// goes up first, or the run would use another one (#650).
export async function accountResumeId(sess: AuthSession, resume: ResumeData | undefined): Promise<string | undefined> {
  if (!resume || resume.signedOutUpload) return undefined
  if (resume.id && !resume.unsent) return resume.id
  await syncResume(sess, { force: true }).catch(() => { throw new Error("Couldn't save this resume to your account. Check your internet and try again.") })
  const now = (await getResumes()).find((r) => r.id === resume.id || r.text === resume.text)
  if (now?.unsent) throw new Error('Your account already has 5 resumes, so this one isn\'t in it yet. Open the Resume tab and choose which to keep.')
  return now?.id
}

async function merge(local: ResumeData[], remote: SavedResume[], userId: string): Promise<ResumeData[]> {
  const hashes = await Promise.all(remote.map((r) => hashOf(r.text)))
  const picked = remote.find((r) => r.selected)
  const twins = new Map<ResumeData, SavedResume>()
  const claim = (find: (l: ResumeData) => SavedResume | undefined) => {
    for (const l of local) {
      const r = twins.has(l) ? undefined : find(l)
      if (r && ![...twins.values()].includes(r)) twins.set(l, r)
    }
  }
  claim((l) => remote.find((r) => r.id === l.id))
  claim((l) => remote.find((r) => r.text === l.text))
  claim((l) => (l.id ? undefined : remote[hashes.indexOf(l.rereadFrom ?? '')]))

  let pick: ResumeData | undefined
  const kept = local.flatMap((l, i): ResumeData[] => {
    const r = twins.get(l)
    const next = r ? mine(l, r, hashes[remote.indexOf(r)]!, userId) : onlyHere(l, remote, userId)
    // One from before #650 was the selected one, on both sides.
    const pickedAt = l.unsentPick || !l.id ? Date.parse(l.lastUsedAt ?? l.updatedAt) : NaN
    if (i === 0 && next && (r || remote.length < MAX_RESUMES) && (!picked || pickedAt >= Date.parse(picked.lastUsedAt))) pick = next
    return next ? [next] : []
  })
  const all: ResumeData[] = [...kept, ...remote.filter((r) => ![...twins.values()].includes(r)).map((r) => copyOf(r, userId))]
  const first = pick ?? all.find((r) => r.id === picked?.id) ?? mostRecentFirst(all)[0]
  if (!first) return []
  const moved = first === pick && first.id !== picked?.id
  return [{ ...first, unsentPick: moved || undefined }, ...all.filter((r) => r !== first).map(({ unsentPick: _p, ...r }) => r)]
}

function copyOf({ selected: _s, designHash: _d, ...r }: SavedResume, userId: string): ResumeData {
  return { ...r, accountId: userId }
}

function mine(l: ResumeData, r: SavedResume, remoteHash: string, userId: string): ResumeData {
  const same = l.text === r.text
  // A re-read the account never got replaces the account's text only while that
  // is still the text it was read from, whatever the dates (#401).
  if (!same && (l.rereadFrom ? l.rereadFrom !== remoteHash : !l.unsent)) return copyOf(r, userId)
  // Matching the account's copy, a signed-out copy is in the account after all (#16).
  const { signedOutUpload: _s, unsent, name, ...rest } = l
  const readerVersion = same ? Math.max(l.readerVersion ?? 0, r.readerVersion ?? 0) || undefined : l.readerVersion
  const uploadedAt = l.uploadedAt ?? (same ? r.uploadedAt : undefined)
  const keptName = l.unsentName ? name : r.name
  return {
    ...rest, id: r.id, accountId: userId, lastUsedAt: l.unsentPick ? l.lastUsedAt : r.lastUsedAt,
    ...(readerVersion ? { readerVersion } : {}), ...(uploadedAt ? { uploadedAt } : {}), ...(keptName ? { name: keptName } : {}),
    // The same text, uploaded here and on another computer, is one resume (#650).
    ...(unsent && l.id === r.id ? { unsent } : {}),
  }
}

function onlyHere(l: ResumeData, remote: SavedResume[], userId: string): ResumeData | null {
  // Added while signed out: maybe someone else's on a shared browser, so never
  // uploaded here, and dropped once the account has a resume (#16).
  if (l.signedOutUpload) return remote.length ? null : { ...l, accountId: userId }
  if (l.unsent) return { ...l, accountId: userId }
  if (l.id) return null
  // Saved before #650. This account's own older copy was replaced from another
  // computer. A re-read whose base text the account no longer has lost to it (#401).
  const newest = Math.max(...remote.map((r) => Date.parse(r.updatedAt)))
  if (remote.length && (l.rereadFrom || (l.accountId && Date.parse(l.updatedAt) < newest))) return null
  const { rereadFrom: _r, ...rest } = l
  return { ...rest, id: crypto.randomUUID(), accountId: userId, lastUsedAt: l.updatedAt, unsent: true }
}
