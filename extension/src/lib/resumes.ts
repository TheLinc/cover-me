import { deleteResumeFromBackend, ensureValidSession } from './auth'
import { syncResume, syncLocked } from './resume-sync'
import { changeResumes, getMode, getResumes, updateResume } from './storage'
import { jobKey } from './history'
import { resumeSource } from './resume-file'
import type { JobData, ResumeData, ResumeSource } from '../types'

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

interface JobPick { job: string; source: ResumeSource }
const JOB_PICKS_KEPT = 50

export async function getJobPicks(): Promise<JobPick[]> {
  return ((await chrome.storage.local.get('jobPicks')).jobPicks as JobPick[] | undefined) ?? []
}

export async function pickForJob(job: JobData, resume: ResumeData): Promise<JobPick[]> {
  const key = jobKey(job)
  const picks = [{ job: key, source: resumeSource(resume) }, ...(await getJobPicks()).filter((p) => p.job !== key)].slice(0, JOB_PICKS_KEPT)
  await chrome.storage.local.set({ jobPicks: picks })
  return picks
}

export const pickedFor = (picks: JobPick[], job: JobData | null) => picks.find((p) => job && p.job === jobKey(job))?.source

// By file and upload date when the id finds none: entries from before #650 have no
// id, and a sign-in takes the account's id for a resume it already has.
export function sourceResume(all: ResumeData[], source: ResumeSource | undefined): ResumeData | undefined {
  if (!source) return undefined
  return all.find((r) => r.id && r.id === source.resumeId)
    ?? all.find((r) => r.filename === source.filename && (r.uploadedAt ?? r.updatedAt) === source.uploadedAt)
}

export const jobResume = (all: ResumeData[], source: ResumeSource | undefined, picked?: ResumeSource): ResumeData | undefined =>
  sourceResume(all, picked) ?? sourceResume(all, source) ?? all[0]
