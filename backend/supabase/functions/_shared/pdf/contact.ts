// Shared with the website. Edit here, then run `node scripts/sync-pdf.mjs`,
// which copies it to web/lib/pdf/ and the backend (both builds fail on a stale copy) (#27).
import type { TailoredResume } from './types.ts'

// The resume header's contact line, in the order the PDF, the Word file and
// the dashboard preview print it. A resume parsed before #129 has no links or
// location, only website. Stored resumes are untrusted JSON, so each field is
// checked to be a string.
export function contactParts(resume: TailoredResume): string[] {
  const clean = (parts: unknown[]) => parts.flatMap((p) => (typeof p === 'string' && p.trim() ? [p.trim()] : []))
  const links = clean(Array.isArray(resume.links) ? resume.links : [])
  return [...clean([resume.location, resume.phone, resume.email]), ...(links.length ? links : clean([resume.website]))]
}
