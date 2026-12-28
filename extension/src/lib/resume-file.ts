import { ensureValidSession } from './auth'
import { fromBase64, sha256Hex, toBase64 } from './design'
import { saveFile } from './pdf/file-name'
import { resetProfileLinks } from './profile-links'
import { READER_VERSION } from './resume-parser'
import { putFirst, sameResume, withId } from './resumes'
import { changeResumes, getDesignFile, getLastAccount, getMode, MAX_RESUMES, saveDesignFile } from './storage'
import type { AuthSession, ResumeData, ResumeSource } from '../types'

// The reader version is part of the id, so a re-read under a new reader is
// stored apart from the entry, and the parse, older History entries use (#401).
export async function fileId(bytes: Uint8Array, readerVersion = READER_VERSION): Promise<string> {
  const tag = new TextEncoder().encode(`\nreader:${readerVersion}`)
  const all = new Uint8Array(bytes.length + tag.length)
  all.set(bytes)
  all.set(tag, bytes.length)
  return sha256Hex(all)
}

// A Word upload from before #401 kept its bytes under design.hash with no file.
export function storedFile(resume: ResumeData): ResumeData['file'] {
  return resume.file ?? (resume.design ? { id: resume.design.hash, size: resume.design.size, type: 'docx' } : undefined)
}

export function fileType(name: string): 'pdf' | 'docx' | null {
  return (name.toLowerCase().match(/\.(pdf|docx)$/)?.[1] as 'pdf' | 'docx' | undefined) ?? null
}

export type SavedUpload = { resume: ResumeData; word?: string; hosted?: AuthSession; already?: true }

// A PDF or Word file is kept so it can be read again when the reader improves
// (#401), and a Word file so tailoring can edit it in place (#131).
export async function saveUpload(file: File, text: string, { replace, select = !replace }: { replace?: ResumeData; select?: boolean } = {}): Promise<SavedUpload | { full: true }> {
  const type = fileType(file.name)
  const bytes = type ? new Uint8Array(await file.arrayBuffer()) : null
  const id = bytes ? await fileId(bytes) : undefined
  const uploadedAt = new Date().toISOString()
  // ensureValidSession refreshes an expired token (or clears a dead session),
  // so the upload after this doesn't fail with a stale token (#16).
  const [mode, session, lastAccount] = await Promise.all([getMode(), ensureValidSession(), getLastAccount()])
  let saved: { resume: ResumeData; already?: true } | undefined
  let inherited: string | undefined
  let linksMayBeTheirs = false
  // Signed in (either mode): the copy belongs to this account. Signed out
  // after an account was here: it keeps that owner, so another account can't
  // claim it, and is marked so the owner's next sign-in doesn't upload it
  // either (it may be someone else's) (#16).
  // The resume first: a file stored before anything points to it could be
  // pruned by a History save in between (#131).
  await changeResumes(async (all) => {
    const list = all.map(withId)
    const pick = { lastUsedAt: uploadedAt, unsentPick: true }
    const stored = bytes && id && type ? {
      file: { id, size: bytes.length, type },
      ...(type === 'docx' ? { design: { hash: id, size: bytes.length, status: 'checking' as const, checkedAt: uploadedAt } } : {}),
    } : {}

    const twin = list.find((r) => r.text === text || (id && storedFile(r)?.id === id))
    if (twin) {
      const newFile = id && (storedFile(twin)?.id !== id || (twin.design && twin.design.status !== 'done'))
      const { design: _d, rereadFrom: _r, ...rest } = twin
      saved = { already: true, resume: {
        ...(newFile ? { ...rest, ...stored, text, filename: file.name, updatedAt: uploadedAt, uploadedAt, readerVersion: READER_VERSION, unsent: true } : twin),
        ...(session ? { accountId: session.user.id, signedOutUpload: undefined, ...(twin.signedOutUpload ? { unsent: true } : {}) } : {}),
        ...pick,
      } }
      return putFirst(saved.resume, list)
    }

    const old = replace && list.find((r) => sameResume(r, replace))
    if (!old && list.length >= MAX_RESUMES) return all
    inherited = session ? undefined : list.find((r) => r.accountId)?.accountId ?? lastAccount
    linksMayBeTheirs = !!inherited && !list.some((r) => r.signedOutUpload)
    // Until it syncs, only its text says which of the account's resumes this replaces (#650).
    const replacedUnsynced = old && !all[list.indexOf(old)]!.id ? old.rereadFrom ?? await sha256Hex(new TextEncoder().encode(old.text)) : undefined
    const resume: ResumeData = {
      id: old?.id ?? crypto.randomUUID(), text, filename: file.name, updatedAt: uploadedAt, uploadedAt, readerVersion: READER_VERSION, unsent: true,
      ...(old?.name ? { name: old.name, unsentName: old.unsentName } : {}),
      ...(old ? { layout: old.layout, look: old.look } : {}),
      ...(session ? { accountId: session.user.id } : inherited ? { accountId: inherited, signedOutUpload: true } : {}),
      ...stored,
      ...(replacedUnsynced ? { rereadFrom: replacedUnsynced } : {}),
      ...(select || !old ? pick : { lastUsedAt: old.lastUsedAt, unsentPick: old.unsentPick }),
    }
    saved = { resume }
    return select || !old ? putFirst(resume, list) : list.map((r) => (r.id === old.id ? resume : r))
  })
  if (!saved) return { full: true }
  // Links edited beside another account's copy may be another person's (#16, #473).
  if (linksMayBeTheirs) await resetProfileLinks()
  const { resume } = saved
  // The same file again, under the same reader, keeps the parse it was checked against (#131).
  if (bytes && id) await saveDesignFile(id, { ...(await getDesignFile(id)), data: toBase64(bytes) })
  return { ...saved, word: resume.design?.status === 'checking' ? resume.design.hash : undefined, hosted: mode === 'hosted' && session ? session : undefined }
}

const MIME = { pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }

export async function downloadStoredFile(id: string, filename: string): Promise<boolean> {
  const stored = await getDesignFile(id)
  if (!stored) return false
  const type = fileType(filename)
  saveFile(new Blob([fromBase64(stored.data)], type ? { type: MIME[type] } : {}), filename)
  return true
}

function uploadDate(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) })
}

const line = (verb: string, source: ResumeSource) => `${verb} ${source.filename}, uploaded ${uploadDate(source.uploadedAt)}`
export const uploadedNote = (r: ResumeData) => `${r.name ? `${r.filename}, ` : ''}uploaded ${uploadDate(r.uploadedAt ?? r.updatedAt)}`
export const resumeLabel = (resume: ResumeData) => resume.name ?? resume.filename
export const usingLine = (resume: ResumeData) => line('Using', { ...resumeSource(resume), filename: resumeLabel(resume) })
export const fromLine = (source: ResumeSource) => line('From', source)

// A resume from before #401 has no uploadedAt; updatedAt is the closest date it has.
export function resumeSource(resume: ResumeData): ResumeSource {
  return { filename: resume.filename, uploadedAt: resume.uploadedAt ?? resume.updatedAt, fileId: storedFile(resume)?.id, resumeId: resume.id }
}
