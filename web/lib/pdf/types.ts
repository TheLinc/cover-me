// Shared with the website. Edit here, then run `node scripts/sync-pdf.mjs`,
// which copies it to web/lib/pdf/ and the backend (both builds fail on a stale copy) (#27).

export interface ResumeExperience {
  title: string
  company: string
  location: string
  dates: string
  bullets: string[]
  /** Headings inside a long job, each from its bullet "at" to the next heading's (R22, #653). */
  groups?: Array<{ heading: string; at: number }>
  /** Kept with the resume but not printed: a student job with nothing for this one (R7, R19, #653). */
  hidden?: boolean
}

export interface ResumeProject {
  name: string
  /** The project's URL as the resume writes it (github.com/…) (#190). */
  link?: string
  /** The project's tech-stack line, verbatim (#190). */
  tech?: string
  bullets: string[]
  hidden?: boolean
}

export interface ResumeEducation {
  institution: string
  degree: string
  location: string
  dates: string
  bullets: string[]
}

// Any section besides summary, experience, projects, education, skills and
// certifications (publications, volunteer work, awards). Copied verbatim by
// the parser and never rewritten by the tailor (#54).
export interface ResumeSection {
  heading: string
  lines: string[]
  /** Set when the section is a list of entries (an award, an open-source
   *  package) rather than loose lines: each prints like a project (#190). */
  entries?: ResumeSectionEntry[]
}

export interface ResumeSectionEntry {
  name: string
  /** Role, placing or issuer ("Creator and Maintainer", "3rd Place | Hosted by AWS") (#190). */
  subtitle?: string
  link?: string
  dates?: string
  bullets: string[]
}

// A section of the Cover Me layout. 'other' stands for the next of otherSections (#118).
export type SectionKey = 'summary' | 'experience' | 'projects' | 'education' | 'certifications' | 'skills' | 'other'

// The PDF's look (#119). Missing means classic, as on every resume made before templates.
export type ResumeTemplate = 'classic' | 'modern' | 'compact' | 'minimal'

export interface TailoredResume {
  name: string
  phone: string
  email: string
  website: string
  /** Every URL on the contact line, website first. Absent on a parse made before #129. */
  links?: string[]
  location?: string
  /** The professional title under the name ("Applied AI Engineer") (#190). */
  headline?: string
  summary?: string
  experience: ResumeExperience[]
  projects?: ResumeProject[]
  education: ResumeEducation[]
  skills?: string
  certifications?: string[]
  otherSections?: ResumeSection[]
  atsScore?: number
  // The original upload's score for the same posting (#228): atsScore less
  // what tailoring's wording gained. Equal to atsScore when it gained nothing.
  atsScoreBefore?: number
  atsGaps?: string[]
  atsRequirements?: string[]
  // Added by the extension, with the points and gaps it took, so removing one puts them back. A removed one stays, to add back (#455).
  toolTies?: Array<{ skill: string; via: string; points: number; gaps?: string[]; removed?: boolean }>
  // The posting's keywords as scored, so a skill the user adds is counted without a model call (#455).
  atsMatch?: { tier1Covered: string[]; tier1Missing: string[]; tier2Covered: string[]; tier2Missing: string[]; gatingGaps: string[] }
  // gap is the requirement the skill cleared, when that has other words: "Tableau or Power BI".
  // known means they told us on another job, so taking it off here doesn't forget it (#686).
  // from is the match before it was added. listed means adding it left Skills as it was, so taking it off does too (#710).
  addedSkills?: Array<{ skill: string; points: number; from?: number; gap?: string; known?: boolean; listed?: boolean }>
  fromAnswers?: string[]
  // What tailoring changed (#461): bullets against the version it started from,
  // keywords against the upload, like the score gain. Missing on older resumes.
  changes?: ResumeChanges
  // Set when the user edits it in the extension's editor tab (#118). The ATS
  // score is from before the edit, less any added tie removed since (#455), and says so. atsGapsBeforeEdits keeps the
  // gaps that score found; atsGaps drops the ones the edits filled.
  editedAt?: string
  atsGapsBeforeEdits?: string[]
  // Holds the user's own input (#171): made with a note, or regenerated from a
  // version that held their edits, so the next Regenerate trusts its text like
  // editedAt. Unlike editedAt, the score is fresh.
  hasEdits?: boolean
  // The print order the user set in the editor (sections.ts). Missing means
  // the standard order (#118).
  sectionOrder?: SectionKey[]
  // Sections deleted in the editor (#197), with the text they had, so they
  // can be restored. Nothing prints them.
  deletedSections?: DeletedSection[]
  // Tailored in the user's own Word file (#131): the SHA-256 of that file.
  // Missing means the Cover Me layout.
  sourceHash?: string
  // The user picked their design, but the file couldn't be edited safely, so
  // this one uses the Cover Me layout (#131).
  designFellBack?: boolean
  source?: ResumeSource
  template?: ResumeTemplate
  // "#RRGGBB" for a template with an accent (Modern). Missing means Cover Me indigo (#119).
  accent?: string
}

export interface ResumeChanges {
  reworded: number
  movedUp: number
  unchanged: number
  trimmed: number
  // The bullets behind the counts, under their role; a long resume lists only some (#461).
  bullets: BulletChange[]
  summary?: 'rewritten' | 'added'
  headline?: string
  // The originals, so the result shows the change before and after; results from before #455 have neither.
  summaryFrom?: string
  headlineFrom?: string
  skills?: { added: string[]; removed: string[]; reordered: boolean }
  // Posting keywords the tailored resume has and the upload doesn't (#461).
  mentions: string[]
}

// A reworded bullet has both wordings, a moved one is marked, and one the
// trim left out has only its original (#461).
export interface BulletChange { at: string; to?: string; from?: string; moved?: boolean }

// The uploaded resume a tailored resume or letter was made from (#401).
// fileId: its file in the extension's store, missing when none was kept and on
// the copies the hosted tailor saves to the account.
export interface ResumeSource { filename: string; uploadedAt: string; fileId?: string; resumeId?: string }

// A deleted section: its content under its own field (an extra section under
// section), and where it sat in the editor's list (#197).
// `some` marks certificates left out of a section that stayed (#653).
export type DeletedSection = { index: number; some?: true } & (
  | { key: 'other'; section: ResumeSection }
  | ({ key: Exclude<SectionKey, 'other'> } & Partial<Pick<TailoredResume, 'summary' | 'experience' | 'projects' | 'education' | 'certifications' | 'skills'>>)
)

// The job fields the letter's PDF prints. The extension's JobData has more (#27).
export interface PdfJob {
  title: string
  company: string
}
