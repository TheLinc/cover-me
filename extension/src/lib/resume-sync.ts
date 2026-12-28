import { fetchResumesFromBackend, ResumeChangedError, ResumeLimitError, ResumeTooLargeError, updateResumeInBackend, uploadResumeToBackend, type SavedResume } from './auth'
import { designCheckRunning, restoreDesign, sha256Hex } from './design'
import { resetProfileLinks } from './profile-links'
import { mostRecentFirst, putFirst, without } from './resumes'
import { changeResumes, getAccountPick, getResumes, getSession, MAX_RESUMES, setAccountPick, updateResume, withLock } from './storage'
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
// - The latest pick wins. When both sides picked since the last sync, that
//   compares this device's clock with the server's (#16).
// - Identical text moves nothing, except a re-read the account hasn't recorded
//   yet (#401).
// - Another account's copies, left in this browser after a sign-out, are never
//   uploaded here: they're removed first. Their owner normally has them in
//   their account, unless their last upload failed (#16).
// force: send a Word file's text even while its design check is running, which
// normally sends it itself.
export function syncResume(sess: AuthSession, { force = false } = {}): Promise<void> {
  return syncLocked(() => sync(sess, force).catch((err) => {
    // The account's text changed after the fetch, so it wins on the next
    // pass. The mark stays until then, so nothing uploads this copy plain (#401).
    if (err instanceof ResumeChangedError) return sync(sess, force)
    throw err
  }))
}

async function sync(sess: AuthSession, force: boolean): Promise<void> {
  const userId = sess.user.id
  const token = sess.access_token
  // Signed out, or someone else in, since this was asked for: what's here may be theirs (#650).
  const checkSignedIn = async () => { if ((await getSession())?.user.id !== userId) throw new Error('Signed out') }
  await checkSignedIn()
  const theirs = (r: ResumeData) => !!r.accountId && r.accountId !== userId
  // Removed before the fetch, so a failed fetch can't leave them showing as this account's (#16).
  if ((await getResumes()).some(theirs)) {
    await changeResumes(async (all) => {
      await checkSignedIn()
      return without(all, theirs)
    })
    await resetProfileLinks()
  }
  const remote = await fetchResumesFromBackend(token)
  let lostSignedOut = false
  const seenPick = await getAccountPick()
  const merged = await changeResumes(async (all) => {
    await checkSignedIn()
    const next = await merge(all, remote, userId, seenPick)
    lostSignedOut = all.some((r) => r.signedOutUpload && !next.some((n) => n.text === r.text))
    return next
  })
  const picked = remote.find((r) => r.selected)
  if (picked) await setAccountPick(picked.id)
  // Links edited beside a signed-out copy may be another person's, like the copy (#16, #473).
  if (lostSignedOut) await resetProfileLinks()

  let room = MAX_RESUMES - remote.length
  let failed: unknown
  for (const r of merged) try {
    if (r.signedOutUpload) continue
    const there = remote.find((x) => x.id === r.id)
    if (r.rereadFrom) {
      await uploadResumeToBackend(token, r, { baseTextHash: r.rereadFrom })
      await updateResume((x) => x.id === r.id && x.text === r.text, ({ rereadFrom: _r, ...x }) => x)
    }
    if (r.unsent) {
      if ((!there && room <= 0) || (!force && designCheckRunning(r.design))) continue
      await sendResume(token, r)
      if (!there) room--
    } else if (r.unsentName || r.unsentPick) {
      await updateResumeInBackend(token, r.id!, { ...(r.unsentName ? { name: r.name ?? '' } : {}), ...(r.unsentPick ? { select: true } : {}) })
      await markSent(r, r.id!)
    }
  } catch (err) {
    if (err instanceof ResumeChangedError) throw err
    if (!(err instanceof ResumeLimitError)) failed ??= err
  }

  // Pro: the Word files that go with the account's resumes come down too
  // (#174), unless this computer has its own design for one. A static import:
  // Chrome refuses import() in the service worker, where a Google sign-in runs.
  for (const r of await getResumes()) {
    const hash = !r.design && !r.file && remote.find((x) => x.id === r.id && x.text === r.text)?.designHash
    if (hash) await restoreDesign(token, hash, r.text)
  }
  if (failed) throw failed
}

export async function sendResume(token: string, r: ResumeData, parse?: 'later'): Promise<void> {
  const { id } = await uploadResumeToBackend(token, r, { parse })
  await markSent(r, id ?? r.id!)
}

// A change made while this one was being sent still has to go up (#650).
async function markSent(sent: ResumeData, id: string): Promise<void> {
  if (sent.unsentPick) await setAccountPick(id)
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
  const failed = await syncResume(sess, { force: true }).then(() => undefined, (err: unknown) => err ?? true)
  const now = (await getResumes()).find((r) => r.id === resume.id || r.text === resume.text)
  if (now?.id && !now.unsent) return now.id
  if (failed && now) {
    if (failed instanceof ResumeTooLargeError) throw new Error('This resume is too long to save to your account. Shorten it and upload it again.')
    throw new Error("Couldn't save this resume to your account. Check your internet and try again.")
  }
  if (now) throw new Error("Your account already has 5 resumes, so this one isn't in it yet. Open the Resume tab and choose which to keep.")
  return undefined
}

async function merge(local: ResumeData[], remote: SavedResume[], userId: string, seenPick?: string): Promise<ResumeData[]> {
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
  claim((l) => remote[hashes.indexOf(l.rereadFrom ?? '')])

  let pick: ResumeData | undefined
  const kept = local.flatMap((l, i): ResumeData[] => {
    const r = twins.get(l)
    const next = r ? mine(l, r, hashes[remote.indexOf(r)]!, userId) : onlyHere(l, remote, userId)
    // One from before #650 was the selected one, on both sides.
    const pickedAt = l.unsentPick || !l.id ? Date.parse(l.lastUsedAt ?? l.updatedAt) : NaN
    if (i === 0 && next && (r || remote.length < MAX_RESUMES) && (!picked || (l.unsentPick && picked.id === seenPick) || pickedAt >= Date.parse(picked.lastUsedAt))) pick = next
    return next ? [next] : []
  })
  const all: ResumeData[] = [...kept, ...remote.filter((r) => ![...twins.values()].includes(r)).map((r) => copyOf(r, userId))]
  const first = pick ?? all.find((r) => r.id === picked?.id) ?? mostRecentFirst(all)[0]
  if (!first) return []
  const moved = first === pick && first.id !== picked?.id
  return putFirst({ ...first, unsentPick: moved || undefined }, all)
}

function copyOf({ selected: _s, designHash: _d, ...r }: SavedResume, userId: string): ResumeData {
  return { ...r, accountId: userId }
}

function mine(l: ResumeData, r: SavedResume, remoteHash: string, userId: string): ResumeData {
  const same = l.text === r.text
  // Put in this one's place while signed out, maybe by someone else on a shared browser (#16, #650).
  if (l.signedOutUpload && !same) return copyOf(r, userId)
  // The account's copy can't be read, so this one goes up in its place (#650).
  if (!r.text && l.text) return { ...l, id: r.id, accountId: userId, unsent: true }
  // A re-read the account never got replaces the account's text only while that
  // is still the text it was read from, whatever the dates (#401).
  if (!same && (l.rereadFrom ? l.rereadFrom !== remoteHash : !l.unsent)) {
    return { ...copyOf(r, userId), ...(l.layout ? { layout: l.layout } : {}), ...(l.look ? { look: l.look } : {}) }
  }
  // Matching the account's copy, a signed-out copy is in the account after all (#16).
  const { signedOutUpload: _s, unsent, name, ...rest } = l
  const readerVersion = same ? Math.max(l.readerVersion ?? 0, r.readerVersion ?? 0) || undefined : l.readerVersion
  const uploadedAt = l.uploadedAt ?? (same ? r.uploadedAt : undefined)
  const keptName = l.unsentName ? name : r.name
  return {
    ...rest, id: r.id, accountId: userId, lastUsedAt: l.unsentPick ? l.lastUsedAt : r.lastUsedAt,
    ...(readerVersion ? { readerVersion } : {}), ...(uploadedAt ? { uploadedAt } : {}), ...(keptName ? { name: keptName } : {}),
    // The same text, uploaded here and on another computer, is one resume (#650).
    ...(unsent && (l.id === r.id || !same) ? { unsent } : {}),
  }
}

function onlyHere(l: ResumeData, remote: SavedResume[], userId: string): ResumeData | null {
  // Added while signed out: maybe someone else's on a shared browser, so never
  // uploaded here, and dropped once the account has a resume (#16).
  if (l.signedOutUpload) return remote.length ? null : { ...l, accountId: userId }
  const { rereadFrom, ...rest } = l
  if (l.unsent) return { ...rest, accountId: userId }
  if (l.id) return null
  // Saved before #650. This account's own older copy was replaced from another
  // computer. A re-read whose base text the account no longer has lost to it (#401).
  const newest = Math.max(...remote.map((r) => Date.parse(r.updatedAt)))
  if (remote.length && (rereadFrom || (l.accountId && Date.parse(l.updatedAt) < newest))) return null
  return { ...rest, id: crypto.randomUUID(), accountId: userId, lastUsedAt: l.updatedAt, unsent: true }
}
