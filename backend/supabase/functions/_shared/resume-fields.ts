// Resume fields added for long master resumes (#190): a headline, a project's
// link and tech line, entries in an extra section, and skills in labelled
// groups, one per line. A client built before them prints only the fields it
// knows, and the backend ships before a new extension clears store review,
// so a client asks for them with this header; any other gets them folded
// into the fields it already prints.
export const RESUME_FIELDS_HEADER = 'X-Resume-Fields'
export const RESUME_FIELDS_VERSION = 2

// Compared as a number, so a later version still gets these fields (#190).
export function wantsNewFields(req: Request): boolean {
  return Number(req.headers.get(RESUME_FIELDS_HEADER)) >= RESUME_FIELDS_VERSION
}

// A version that can't add a tie and offer to remove it doesn't pay for the call that finds one (#455).
export const wantsToolTies = (req: Request) => Number(req.headers.get(RESUME_FIELDS_HEADER)) >= 3

// 1.17 saves an edited resume with every field it doesn't know, so a moved heading or a refilled job would stay wrong for good (#653).
export const wantsHeadings = (req: Request) => Number(req.headers.get(RESUME_FIELDS_HEADER)) >= 4

type Rec = Record<string, unknown>
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
const strings = (v: unknown) => (Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string' && s.trim().length > 0) : [])

function withoutHeadings(r: Rec): Rec {
  const plain = (entries: unknown) => (entries as Rec[]).map((e) => {
    const { groups: _g, hidden: _h, ...rest } = e ?? {}
    return rest
  })
  const changes = r.changes as { bullets?: Rec[] } | undefined
  return {
    ...r,
    // Its Restore puts these in place of the certificates that stayed (#653).
    ...(Array.isArray(r.deletedSections) && { deletedSections: (r.deletedSections as Rec[]).filter((d) => !d?.some) }),
    ...(Array.isArray(r.experience) && { experience: plain(r.experience) }),
    ...(Array.isArray(r.projects) && { projects: plain(r.projects) }),
    ...(Array.isArray(changes?.bullets) && { changes: { ...changes, bullets: changes.bullets.map((b) => (typeof b?.from === 'string' ? { ...b, from: b.from.replaceAll('\n', '; ') } : b)) } }),
  }
}

/**
 * The resume in the shape an older client prints in full: each project's tech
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
  if (wantsHeadings(req) || !resume || typeof resume !== 'object') return resume
  const r = withoutHeadings(resume as Rec)
  if (wantsNewFields(req)) return r as T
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
