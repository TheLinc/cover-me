'use client'

import type { ApplicationDetail, ApplicationSummary, FileKind, Stage, StageState } from './applications'
import type { PdfJob, TailoredResume } from './pdf/types'

// A 403 is a Pro account that lapsed mid-visit. The promise never settles once the page is
// leaving, so no error flashes on the way out (#101).
async function call(path: string, init?: RequestInit, proOnly = true): Promise<Response> {
  const res = await fetch(path, init)
  const leaveTo = res.status === 401 ? `/auth?next=${encodeURIComponent(window.location.pathname)}` : proOnly && res.status === 403 ? '/dashboard' : null
  if (leaveTo) {
    window.location.assign(leaveTo)
    return new Promise(() => {})
  }
  return res
}

export const GONE = 'gone'
export const HAS_FILES = 'has files'
export const GONE_MESSAGE = 'This application was already deleted.'

// Kept against the letter and resume IDs, because the extension can add a letter while the
// page is open (#27).
const details = new Map<string, { key: string; promise: Promise<ApplicationDetail> }>()

const contentKey = (app: ApplicationSummary) =>
  [...app.coverLetters.map((l) => l.id), '|', ...app.tailoredResumes.map((r) => r.id)].join(',')

export function loadDetail(app: ApplicationSummary): Promise<ApplicationDetail> {
  const key = contentKey(app)
  const cached = details.get(app.id)
  if (cached && cached.key === key) return cached.promise
  const promise = call(`/api/applications?detail=${encodeURIComponent(app.id)}`).then(async (res) => {
    if (!res.ok) throw new Error(res.status === 404 ? GONE : String(res.status))
    const { application } = (await res.json()) as { application?: ApplicationDetail }
    if (!application) throw new Error('No application in the response')
    return application
  })
  details.set(app.id, { key, promise })
  promise.catch(() => { if (details.get(app.id)?.promise === promise) details.delete(app.id) })
  return promise
}

const postings = new Map<string, Promise<string>>()

export function loadPosting(id: string): Promise<string> {
  const cached = postings.get(id)
  if (cached) return cached
  const promise = call(`/api/applications?posting=${encodeURIComponent(id)}`).then(async (res) => {
    if (!res.ok) throw new Error(res.status === 404 ? GONE : String(res.status))
    return ((await res.json()) as { posting: string }).posting
  })
  postings.set(id, promise)
  promise.catch(() => postings.delete(id))
  return promise
}

export async function setStage(id: string, stage: Stage): Promise<StageState> {
  const res = await call(`/api/applications?id=${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ stage }),
  })
  if (!res.ok) throw new Error(res.status === 404 ? GONE : String(res.status))
  return (await res.json()) as StageState
}

export async function addJob(job: { title: string; company: string; url: string; appliedAt?: string; stage: Stage; description?: string }): Promise<'added' | 'limit' | { title: string | null; company: string | null }> {
  const res = await call('/api/applications', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(job),
  }, false)
  if (res.status === 409) return ((await res.json()) as { existing: { title: string | null; company: string | null } }).existing
  if (res.status === 429) return 'limit'
  if (!res.ok) throw new Error(String(res.status))
  return 'added'
}

export type JobEdit = Pick<ApplicationSummary, 'title' | 'company' | 'url' | 'createdAt' | 'postingSavedAt'>
type Existing = { title: string | null; company: string | null }

export async function editJob(id: string, job: { title: string; company: string; url: string; appliedAt?: string; description: string }): Promise<{ saved: JobEdit } | { existing: Existing }> {
  const res = await call(`/api/applications?id=${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(job),
  }, false)
  if (res.status === 409) {
    const { existing } = (await res.json()) as { existing?: Existing }
    if (existing) return { existing }
    throw new Error(HAS_FILES)
  }
  if (!res.ok) throw new Error(res.status === 404 ? GONE : String(res.status))
  postings.delete(id)
  return { saved: (await res.json()) as JobEdit }
}

export async function deleteApplication(id: string): Promise<void> {
  const res = await call(`/api/applications?id=${encodeURIComponent(id)}`, { method: 'DELETE' })
  if (!res.ok && res.status !== 404) throw new Error(String(res.status))
  details.delete(id)
}

// Read wherever a list or a detail comes in, so an answer from before the delete can't bring a file back (#546).
const deletedFiles = new Set<string>()

export function withoutDeleted<T extends { coverLetters: { id: string }[]; tailoredResumes: { id: string }[] }>(app: T): T {
  const kept = (f: { id: string }) => !deletedFiles.has(f.id)
  if ([...app.coverLetters, ...app.tailoredResumes].every(kept)) return app
  return { ...app, coverLetters: app.coverLetters.filter(kept), tailoredResumes: app.tailoredResumes.filter(kept) }
}

export async function deleteFile(appId: string, kind: FileKind, id: string): Promise<boolean> {
  const res = await call(`/api/applications?${kind}=${encodeURIComponent(id)}`, { method: 'DELETE' })
  if (!res.ok && res.status !== 404) throw new Error(String(res.status))
  deletedFiles.add(id)
  details.delete(appId)
  return res.ok
}

export async function downloadLetter(job: PdfJob, letter: { letter: string; createdAt: string }): Promise<void> {
  const { downloadCoverLetterPdf } = await import('./pdf/cover-letter')
  downloadCoverLetterPdf(letter.letter, { title: job.title, company: job.company }, letter.createdAt)
}

// format 'design': the Word file the resume was tailored in, with the tailored
// text in place (#131); the Cover Me layout's Word file if that can't be done.
export async function downloadResume(jobTitle: string, resume: TailoredResume, format: 'pdf' | 'docx' | 'design' = 'pdf'): Promise<void> {
  if (format === 'design' && resume.sourceHash) {
    const res = await call(`/api/applications?file=${encodeURIComponent(resume.sourceHash)}`)
    if (res.ok) {
      const { docx, structured } = (await res.json()) as { docx: string; structured: TailoredResume }
      const { downloadDesignDocx } = await import('./pdf/docx-design')
      if (await downloadDesignDocx(Uint8Array.from(atob(docx), (c) => c.charCodeAt(0)), structured, resume, jobTitle)) return
    }
  }
  if (format !== 'pdf') {
    const { downloadTailoredResumeDocx } = await import('./pdf/resume-docx')
    return downloadTailoredResumeDocx(resume, jobTitle)
  }
  const { downloadTailoredResumePdf } = await import('./pdf/resume')
  downloadTailoredResumePdf(resume, jobTitle)
}
