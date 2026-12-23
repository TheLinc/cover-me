import { deleteResumeFromBackend, ensureValidSession } from './auth'
import { syncResume, syncLocked } from './resume-sync'
import { changeResumes, getMode, getResumes, updateResume } from './storage'
import type { ResumeData, ResumeSource } from '../types'

export const sameResume = (a: ResumeData, b: ResumeData): boolean => (a.id && b.id ? a.id === b.id : a.text === b.text)

// Once there are two, each needs an id. A resume from before #650 has none, and
// the account may not have its text yet.
export const withId = (r: ResumeData): ResumeData => (r.id ? r : { ...r, id: crypto.randomUUID(), unsent: true })

const lastUsed = (r: ResumeData) => Date.parse(r.lastUsedAt ?? r.updatedAt) || 0
export const mostRecentFirst = (list: ResumeData[]): ResumeData[] => [...list].sort((a, b) => lastUsed(b) - lastUsed(a))

// Newest upload first, so a card keeps its place when another is selected (#650).
export const inListOrder = (list: ResumeData[]): ResumeData[] =>
  [...list].sort((a, b) => Date.parse(b.uploadedAt ?? b.updatedAt) - Date.parse(a.uploadedAt ?? a.updatedAt))

export const putFirst = (r: ResumeData, all: ResumeData[]): ResumeData[] =>
  [r, ...all.filter((x) => !sameResume(x, r)).map(({ unsentPick: _p, ...x }) => x)]

export function without(all: ResumeData[], gone: (r: ResumeData) => boolean): ResumeData[] {
  const rest = all.filter((r) => !gone(r))
  return all[0] && gone(all[0]) ? mostRecentFirst(rest) : rest
}

export async function selectResume(resume: ResumeData): Promise<void> {
  await changeResumes((all) => {
    const picked = all.find((r) => sameResume(r, resume))
    if (!picked || picked === all[0]) return all
    return putFirst({ ...picked, lastUsedAt: new Date().toISOString(), unsentPick: true }, all)
  })
}

export async function renameResume(resume: ResumeData, name: string): Promise<void> {
  await updateResume((r) => sameResume(r, resume), (r) => ({ ...r, name: name.trim() || undefined, unsentName: true }))
}

// A pick or a name that can't be sent now goes up with the next sync (#650).
export async function sendChanges(): Promise<void> {
  const session = (await getMode()) === 'hosted' ? await ensureValidSession() : null
  if (session) await syncResume(session).catch(() => {})
}

// Hosted, the account's copy goes first: one removed only here would come back
// with the next sync (#650).
export async function removeResume(resume: ResumeData): Promise<void> {
  const session = (await getMode()) === 'hosted' ? await ensureValidSession() : null
  if (session && !resume.id) await syncResume(session)
  await syncLocked(async () => {
    const gone = (await getResumes()).find((r) => sameResume(r, resume)) ?? resume
    if (session && gone.id && !gone.signedOutUpload) await deleteResumeFromBackend(session.access_token, gone.id)
    await changeResumes((all) => without(all, (r) => sameResume(r, gone)))
  })
}

// Entries from before #650 name a file and its upload date, no id.
export function jobResume(all: ResumeData[], source: ResumeSource | undefined): ResumeData | undefined {
  return all.find((r) => (source?.resumeId ? r.id === source.resumeId : source && r.filename === source.filename && (r.uploadedAt ?? r.updatedAt) === source.uploadedAt)) ?? all[0]
}
