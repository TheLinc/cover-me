import type { TailoredResume } from './pdf/types'
import { sourceResume } from './resumes'
import { changeResumes, getCachedTier, getMode } from './storage'
import type { ResumeData, ResumeSource } from '../types'

export type ResumeLook = Pick<TailoredResume, 'template' | 'accent'>

export async function isCachedPro(): Promise<boolean> {
  return (await getMode()) === 'hosted' && (await getCachedTier()) === 'hosted_pro'
}

// Pro sells generations. An own key pays for its own, so it gets every template (#119).
export async function templatesUnlocked(): Promise<boolean> {
  return (await getMode()) === 'byok' || isCachedPro()
}

// The tailor function applies it for Pro, applySavedLook for an own key (#119).
export async function getResumeLook(resume?: ResumeData | null): Promise<ResumeLook> {
  if (resume?.look) return resume.look
  const { resumeTemplate, resumeAccent } = await chrome.storage.local.get(['resumeTemplate', 'resumeAccent'])
  return { template: (resumeTemplate ?? undefined) as ResumeLook['template'], accent: (resumeAccent ?? undefined) as string | undefined }
}

// Own-key tailoring runs in the extension, so the server never applies the saved look to it (#119).
export async function applySavedLook(resume: TailoredResume, madeFrom?: ResumeData | null): Promise<void> {
  const { template, accent } = await getResumeLook(madeFrom)
  if (template) resume.template = template
  if (accent) resume.accent = accent
}

// The last pick is what a new upload starts with, so each saved resume without its own
// look takes the one it was showing before that changes (#650).
export async function saveResumeLook(pick: ResumeLook, source?: ResumeSource): Promise<void> {
  await changeResumes(async (all) => {
    const last = await getResumeLook()
    const resume = sourceResume(all, source)
    const look = { ...(resume?.look ?? last), ...pick }
    await chrome.storage.local.set({ resumeTemplate: look.template ?? null, resumeAccent: look.accent ?? null })
    return all.map((r) => ({ ...r, look: r === resume ? look : r.look ?? last }))
  })
}
