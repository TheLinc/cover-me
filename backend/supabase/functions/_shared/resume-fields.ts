// Resume fields added since the store's older builds. Version 2, for long
// master resumes (#190): a headline, a project's link and tech line, entries
// in an extra section, and skills in labelled groups, one per line. Version 3
// (#236): a job's and a degree's link. A client built before them prints only
// the fields it knows, and the backend ships before a new extension clears
// store review, so a client asks for them with this header; any other gets
// them folded into the fields it already prints.
export const RESUME_FIELDS_HEADER = 'X-Resume-Fields'
export const RESUME_FIELDS_VERSION = 3

// Compared as a number, so a later version still gets these fields (#190).
const fieldsVersion = (req: Request) => Number(req.headers.get(RESUME_FIELDS_HEADER)) || 0

type Rec = Record<string, unknown>
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
const strings = (v: unknown) => (Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string' && s.trim().length > 0) : [])

/**
 * The resume in the shape an older client prints in full. Before version 3, a
 * job's link goes after its company and a degree's after the degree
 * ("Initech | initech.com/launch"), on the line under the title (#236).
 * Before version 2, also each project's tech
 * and link after its name ("tidewatch | Go, SQLite | github.com/x"), not as a
 * bullet, since its Word design matches and fills a project's paragraphs by
 * bullet (a bullet the file doesn't hold fails the design check, and a trimmed
 * project would print the line as a bullet); each extra-section entry as a line ("Name | subtitle | dates | link") followed by
 * its bullets as lines, and grouped skills on one line. The headline stays: an
 * older client never printed one, and keeping it lets a save round-trip.
 * An entry with no name is left out, as the new layouts skip it. A resume
 * without the new fields comes back unchanged. An older extension that edits
 * and saves a tailored resume (PATCH ?resume= in applications) stores this
 * folded form for good (#190).
 */
export function withOlderFields<T>(resume: T, req: Request): T {
  const version = fieldsVersion(req)
  if (version >= RESUME_FIELDS_VERSION || !resume || typeof resume !== 'object') return resume
  const r = { ...(resume as Rec) }
  for (const [list, field] of [['experience', 'company'], ['education', 'degree']] as const) {
    if (!Array.isArray(r[list])) continue
    r[list] = (r[list] as Rec[]).map((e) => {
      if (!e || typeof e !== 'object' || !str(e.link)) return e
      const { link, ...rest } = e
      return { ...rest, [field]: [str(e[field]), str(link)].filter(Boolean).join(' | ') }
    })
  }
  if (version >= 2) return r as T
  if (Array.isArray(r.projects)) {
    r.projects = r.projects.map((p: Rec) => {
      if (!p || typeof p !== 'object' || (!str(p.tech) && !str(p.link))) return p
      const { link, tech, ...rest } = p
      // ponytail: an older client prints a name unwrapped, so a long tech list runs off its PDF page; fine until those clients are gone (#190).
      return { ...rest, name: [str(p.name), str(tech), str(link)].filter(Boolean).join(' | ') }
    })
  }
  if (Array.isArray(r.otherSections)) {
    r.otherSections = r.otherSections.map((s: Rec) => {
      if (!s || typeof s !== 'object' || !Array.isArray(s.entries)) return s
      const { entries, ...rest } = s
      const fromEntries = (entries as Rec[]).flatMap((e) =>
        str(e?.name) ? [[str(e?.name), str(e?.subtitle), str(e?.dates), str(e?.link)].filter(Boolean).join(' | '), ...strings(e?.bullets)] : [])
      return { ...rest, lines: [...fromEntries, ...strings(s.lines)] }
    })
  }
  if (typeof r.skills === 'string' && r.skills.includes('\n')) {
    r.skills = r.skills.split(/\n+/).map((l) => l.trim()).filter(Boolean).join('; ')
  }
  return r as T
}
