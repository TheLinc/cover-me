import { jsPDF } from 'jspdf'
import { resumeFileName } from './file-name'
import { laidOut } from './layout'
import type { Doc } from './measure'
import type { TailoredResume } from './types'

export * from './layout'

// The resume as a jsPDF document: saved by the download, shown as a blob URL
// by the extension's editor preview, so the two are the same file (#118).
export const tailoredResumePdf = (resume: TailoredResume): jsPDF =>
  laidOut(resume, () => new jsPDF({ unit: 'pt', format: 'letter' }) as jsPDF & Doc)

export function downloadTailoredResumePdf(resume: TailoredResume, jobTitle?: string): void {
  tailoredResumePdf(resume).save(resumeFileName(resume, jobTitle, 'pdf'))
}
