// Shared with the website. Edit here, then run `node scripts/sync-pdf.mjs`,
// which copies it to web/lib/pdf/ and the backend (both builds fail on a stale copy) (#27).
import { contactParts } from './contact.ts'
import { asPrinted } from './groups.ts'
import { CODES, WIDTHS } from './font-widths.ts'
import { GPA_LINE, SKILL_GROUP } from './layout-rules.ts'
import { type Doc, Measure } from './measure.ts'
import { orderedSections, type StandardSection } from './sections.ts'
import type { ResumeSection, ResumeTemplate, TailoredResume } from './types.ts'

// Letter page: 612 × 792 pt (https://github.com/TheLinc/cover-me/commit/a074665df759617a5ebedfaf28370e973177338c)
const PW = 612
const PH = 792

const CODE_POINTS = CODES.split(',').flatMap((range) => {
  const [from, to = from] = range.split('-').map(Number)
  return Array.from({ length: to - from + 1 }, (_, i) => from + i)
})

type FontWidths = Record<number | 'fof', number>

// Gives jsPDF the fonts' exact widths before it measures anything (font-widths.ts), so wrapped
// lines and right-aligned text end at the margin. It also drops kerning from the measure: jsPDF
// subtracts it ("To", "AW") but never prints it in these fonts (#119).
function exactWidths<D extends Doc>(doc: D): D {
  const { fontName, fontStyle } = doc.getFont()
  for (const family of ['helvetica', 'times'] as const) {
    for (const style of ['normal', 'bold', 'italic'] as const) {
      doc.setFont(family, style)
      const { Unicode } = ((doc as unknown as { internal: unknown }).internal as { getFont(): { metadata: { Unicode: { widths: FontWidths; kerning: Record<string, unknown> } } } }).getFont().metadata
      if (Unicode.widths.fof === 1000) continue
      const exact = WIDTHS[family][style].split(',')
      CODE_POINTS.forEach((code, i) => { Unicode.widths[code] = Number(exact[i]) })
      Unicode.widths.fof = 1000
      for (const pair of Object.keys(Unicode.kerning)) delete Unicode.kerning[pair]
    }
  }
  doc.setFont(fontName, fontStyle)
  return doc
}

export type RGB = [number, number, number]

// One layout, several looks: every template is single-column with plain-text
// contact details, so ATS parsing holds (#119). Sizes and gaps are in points.
export interface TemplateStyle {
  font: 'times' | 'helvetica'
  margin: number
  top: number
  bottom: number
  align: 'center' | 'left'
  name: { size: number; bold: boolean; after: number }
  headline: { size: number; after: number }
  contact: { size: number; step: number; after: number; sep: string }
  heading: { size: number; before: number; after: number; colour: RGB; rule: { width: number; colour: RGB } }
  body: number
  entry: number
  lineHeight: number
  entryStep: number
  entryGap: number
  accented?: boolean
}

const BLACK: RGB = [0, 0, 0]
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB
export const DEFAULT_ACCENT = '#4F46E5'
const INDIGO = rgb(DEFAULT_ACCENT)

export const RESUME_TEMPLATES: ResumeTemplate[] = ['classic', 'modern', 'compact', 'minimal']

const CLASSIC: TemplateStyle = {
  font: 'times', margin: 54, top: 52, bottom: 48, align: 'center',
  name: { size: 26, bold: true, after: 16 },
  headline: { size: 11.5, after: 13 },
  contact: { size: 10, step: 12, after: 6, sep: '   |   ' },
  heading: { size: 11, before: 10, after: 9, colour: BLACK, rule: { width: 0.5, colour: BLACK } },
  body: 10, entry: 10.5, lineHeight: 12, entryStep: 13, entryGap: 5,
}

const STYLES: Record<ResumeTemplate, TemplateStyle> = {
  classic: CLASSIC,
  modern: {
    ...CLASSIC, font: 'helvetica', align: 'left',
    name: { size: 24, bold: true, after: 15 },
    headline: { size: 11, after: 13 },
    contact: { size: 9, step: 11.5, after: 6, sep: '   |   ' },
    heading: { size: 10.5, before: 11, after: 9, colour: INDIGO, rule: { width: 0.75, colour: INDIGO } },
    body: 9.5, entry: 10, lineHeight: 12, accented: true,
  },
  compact: {
    ...CLASSIC, margin: 40, top: 46, bottom: 36,
    name: { size: 20, bold: true, after: 13 },
    headline: { size: 10.5, after: 12 },
    contact: { size: 9, step: 11, after: 4, sep: '  |  ' },
    heading: { size: 10, before: 7, after: 7.5, colour: BLACK, rule: { width: 0.4, colour: BLACK } },
    body: 9.5, entry: 10, lineHeight: 11, entryStep: 12, entryGap: 3,
  },
  minimal: {
    ...CLASSIC, font: 'helvetica', margin: 64, top: 74, bottom: 56, align: 'left',
    name: { size: 34, bold: false, after: 20 },
    headline: { size: 11, after: 14 },
    contact: { size: 9, step: 12, after: 10, sep: '   ·   ' },
    heading: { size: 9, before: 16, after: 11, colour: [90, 90, 90], rule: { width: 0.3, colour: [200, 200, 200] } },
    body: 9.5, entry: 10, lineHeight: 13.5, entryStep: 14.5, entryGap: 8,
  },
}

// Stored resumes are untrusted JSON: an unknown name, even one on Object's prototype, prints as Classic (#119).
export function templateOf(template: unknown): ResumeTemplate {
  return RESUME_TEMPLATES.find((name) => name === template) ?? 'classic'
}

export const hasAccent = (template: ResumeTemplate) => !!STYLES[template].accented

// Stored resumes are untrusted JSON: anything but a "#RRGGBB" colour prints in the template's own (#119).
export function accentOf(accent: unknown): string | undefined {
  return typeof accent === 'string' && /^#[0-9a-f]{6}$/i.test(accent) ? accent : undefined
}

// The look a resume prints in, the PDF's and the Word copy's, with its accent applied (#119).
export function resumeStyle(resume: Pick<TailoredResume, 'template' | 'accent'>): TemplateStyle {
  const st = STYLES[templateOf(resume.template)]
  const accent = st.accented ? accentOf(resume.accent) : undefined
  return accent ? { ...st, heading: { ...st.heading, colour: rgb(accent), rule: { ...st.heading.rule, colour: rgb(accent) } } } : st
}

// A name too wide for the line shrinks to fit it rather than running into the margin; the Word copy
// sets it at the size an unfitted PDF does (#119, #378).
export function nameSize(resume: TailoredResume, doc: Doc = exactWidths(new Measure()), st = resumeStyle(resume)): number {
  doc.setFont(st.font, st.name.bold ? 'bold' : 'normal')
  doc.setFontSize(st.name.size)
  const w = doc.getTextWidth(pdfSafe(resume.name || 'Resume'))
  return Math.min(st.name.size, Math.floor(((st.name.size * (PW - 2 * st.margin)) / w) * 2) / 2)
}

// Wrapped between items, never inside a URL, once links and a location make the line wider
// than the page; the Word copy breaks where an unfitted PDF does (#149, #119, #378). Lines fill 98% of it:
// Word's own wrapping needs a little room, and a line filled to the margin broke inside a URL
// there (#119). One URL wider than the page still overflows; no real one is (#149).
export function contactLines(resume: TailoredResume, doc: Doc = exactWidths(new Measure()), st = resumeStyle(resume)): string[] {
  doc.setFont(st.font, 'normal')
  doc.setFontSize(st.contact.size)
  const lines: string[] = []
  for (const part of contactParts(resume)) {
    const joined = `${lines[lines.length - 1]}${st.contact.sep}${part}`
    if (lines.length && doc.getTextWidth(pdfSafe(joined)) <= (PW - 2 * st.margin) * 0.98) lines[lines.length - 1] = joined
    else lines.push(part)
  }
  return lines
}

// A note wider than half the line (a long link) goes on its own line under the entry's title
// (#190); the Word copy asks it at an unfitted PDF's size (#119, #378).
export function fitsBeside(resume: TailoredResume, note: string, doc: Doc = exactWidths(new Measure()), st = resumeStyle(resume)): boolean {
  doc.setFont(st.font, 'normal')
  doc.setFontSize(st.entry)
  return doc.getTextWidth(pdfSafe(note)) <= (PW - 2 * st.margin) / 2
}

// The room a right-hand note (dates, a location) keeps beside an entry's title, which wraps
// short of it. The Word copy keeps an unfitted PDF's room with a right indent (#119, #378).
export function noteRoom(resume: TailoredResume, note: string, doc: Doc = exactWidths(new Measure()), st = resumeStyle(resume)): number {
  if (!note) return 0
  doc.setFont(st.font, 'normal')
  doc.setFontSize(st.entry)
  return Math.min(doc.getTextWidth(pdfSafe(note)) + 10, (PW - 2 * st.margin) / 2)
}

// Letters and units the standard fonts lack and that don't decompose into a
// base letter and an accent: printed as the nearest plain form rather than
// dropped, so "50 \u03bcg" never prints as "50 g" (#190).
const PLAIN: Record<string, string> = {
  '\u0141': 'L', '\u0142': 'l', '\u0110': 'D', '\u0111': 'd', '\u0126': 'H', '\u0127': 'h',
  '\u0131': 'i', '\u0166': 'T', '\u0167': 't', '\u0138': 'k',
  '\u03bc': '\u00b5', '\u03a9': ' ohm', '\u2126': ' ohm',
  '\u2260': '!=', '\u2248': '~', '\u2032': "'", '\u2033': '"', '\u20b9': 'Rs ',
}

// Accent marks a letter can lose and still read the same. U+0338 (the stroke
// that makes "=" into "\u2260") is not one of them (#190).
const ACCENTS = /[\u0300-\u0337\u0339-\u036f]/g

// What the standard PDF fonts print: ASCII, Latin-1 and the WinAnsi extras in
// 0x80-0x9F (Š š Ž ž Œ œ Ÿ, curly quotes, dashes, the bullet, the euro sign) (#190).
const WIN_ANSI = /[\x09\x0A\x0D\x20-\x7E\u00A0-\u00FF\u20AC\u201A\u0192\u201E\u2026\u2020\u2021\u02C6\u2030\u0160\u2039\u0152\u017D\u2018\u2019\u201C\u201D\u2022\u2013\u2014\u02DC\u2122\u0161\u203A\u0153\u017E\u0178]/

const PRINTS_AS_IS = /^[\n\x20-\x7E\u00A1-\u00AC\u00AE-\u00FF\u20AC\u2026\u2018\u2019\u201C\u201D\u2022\u2013\u2014]*$/

// The standard PDF fonts only cover WinAnsi: anything outside it (a non-breaking
// hyphen, an arrow, a zero-width space from a PDF upload) prints as garbage or
// spreads letters apart, so it is swapped for its plain equivalent first. A
// letter outside it loses its accent ("ń" prints as "n"), never the letter (#190).
export function pdfSafe(text: unknown): string {
  if (typeof text === 'string' && PRINTS_AS_IS.test(text)) return text
  return Array.from(String(text ?? '')
    .replace(/[\u200B-\u200D\u2060\uFEFF\u00AD\uFE00-\uFE0F]/g, '')
    .replace(/[\u2010-\u2012\u2212]/g, '-')
    .replace(/[\u00A0\u2000-\u200A\u202F\u205F]/g, ' ')
    .replace(/\u2192/g, '->')
    .replace(/\u2264/g, '<=')
    .replace(/\u2265/g, '>='))
    .map((ch) => {
      if (WIN_ANSI.test(ch)) return ch
      if (PLAIN[ch]) return PLAIN[ch]
      // A superscript keeps a caret, so "10\u2076" never reads as "106"; other
      // compatibility forms print plain, so "CO\u2082" prints as "CO2" (#190).
      if (/[\u2070-\u207f]/.test(ch)) return `^${ch.normalize('NFKD')}`
      const base = ch.normalize('NFKD').replace(ACCENTS, '')
      if (base && Array.from(base).every((c) => WIN_ANSI.test(c))) return base
      // Anything else shows as "?", so a reader sees something is missing;
      // only an emoji is dropped (#190).
      return /\p{Extended_Pictographic}/u.test(ch) ? '' : '?'
    })
    .join('')
}

// 8.8pt body text read as crammed in review; 9.1pt did not (#217, #378).
const FIT_SCALES = [0.97, 0.94, 0.91]
const MIN_BODY = 9

function scaled(st: TemplateStyle, k: number): TemplateStyle {
  return {
    ...st,
    name: { ...st.name, size: st.name.size * k, after: st.name.after * k },
    headline: { size: st.headline.size * k, after: st.headline.after * k },
    contact: { ...st.contact, size: st.contact.size * k, step: st.contact.step * k, after: st.contact.after * k },
    heading: { ...st.heading, size: st.heading.size * k, before: st.heading.before * k, after: st.heading.after * k },
    body: st.body * k,
    entry: st.entry * k,
    lineHeight: st.lineHeight * k,
    entryStep: st.entryStep * k,
    entryGap: st.entryGap * k,
  }
}

export function laidOut<D extends Doc>(saved: TailoredResume, make: () => D): D {
  const resume = asPrinted(saved)
  const st = resumeStyle(resume)
  const full = drawResume(resume, st, make())
  const pages = full.getNumberOfPages()
  if (pages === 1) return full
  for (const k of FIT_SCALES.filter((k) => st.body * k >= MIN_BODY)) {
    const doc = drawResume(resume, scaled(st, k), make())
    if (doc.getNumberOfPages() < pages) return doc
  }
  return full
}

// Cutting a long resume to fit counts it over a hundred times, and the server allows 2 s of work, so one count keeps its wrapped lines for the next (#653).
export function pageCounter(): (resume: object) => number {
  const wrapped = new Map<string, string[]>()
  return (resume) => laidOut(resume as TailoredResume, () => new Measure(wrapped)).getNumberOfPages()
}

export const resumePages = (resume: object): number => pageCounter()(resume)

function drawResume<D extends Doc>(resume: TailoredResume, st: TemplateStyle, blank: D): D {
  const doc = exactWidths(blank)
  const { font, heading } = st
  const ML = st.margin
  const MR = PW - st.margin
  const CW = MR - ML
  const LH = st.lineHeight
  const BODY = st.body
  const ENTRY = st.entry
  let y = st.top

  function need(pts: number) {
    if (y + pts > PH - st.bottom) {
      doc.addPage()
      y = st.top
    }
  }

  const text = (s: string, x: number, opts?: { align?: 'center' | 'right' }) => doc.text(pdfSafe(s), x, y, opts)
  const width = (s: string) => doc.getTextWidth(pdfSafe(s))
  const wrap = (s: string, w: number) => doc.splitTextToSize(pdfSafe(s), w) as string[]
  const header = (s: string) => (st.align === 'center' ? text(s, PW / 2, { align: 'center' }) : text(s, ML))

  doc.setFont(font, st.name.bold ? 'bold' : 'normal')
  doc.setFontSize(nameSize(resume, doc, st))
  header(resume.name || 'Resume')
  y += st.name.after

  if (resume.headline?.trim()) {
    doc.setFont(font, 'normal')
    doc.setFontSize(st.headline.size)
    header(resume.headline.trim())
    y += st.headline.after
  }

  const contact = contactLines(resume, doc, st)
  contact.forEach((line, i) => {
    if (i) y += st.contact.step
    header(line)
  })
  if (contact.length) y += st.contact.after

  // A heading never ends a page: it needs room for the first thing under it too (#119).
  function sectionHeading(title: string, first: number) {
    y += heading.before
    need(3 + heading.after + first)
    doc.setFont(font, 'bold')
    doc.setFontSize(heading.size)
    const tinted = heading.colour !== BLACK
    if (tinted) doc.setTextColor(...heading.colour)
    text(title, ML)
    if (tinted) doc.setTextColor(0)
    y += 3
    doc.setDrawColor(...heading.rule.colour)
    doc.setLineWidth(heading.rule.width)
    doc.line(ML, y, MR, y)
    y += heading.after
  }

  // A left side too wide for the line wraps under itself (#190).
  function colLines(left: string, right: string, leftStyle: 'bold' | 'italic') {
    const rightW = noteRoom(resume, right, doc, st)
    doc.setFontSize(ENTRY)
    doc.setFont(font, leftStyle)
    return wrap(left || '', CW - rightW)
  }

  // The note sits beside the title's last line, so the text reads title then dates (#119).
  function twoCol(left: string, right: string, leftStyle: 'bold' | 'italic') {
    const lines = colLines(left, right, leftStyle)
    need(14 + LH * (lines.length - 1))
    lines.forEach((line, i) => {
      if (i) y += LH
      text(line, ML)
    })
    if (right) {
      doc.setFont(font, 'normal')
      doc.text(pdfSafe(right), MR, y, { align: 'right' })
    }
    y += st.entryStep
  }

  // Name and a right-hand note (a link, dates) on one line, then the subtitle (a
  // project's stack, an award's issuer) in italics under it, like a job's company
  // line. A note wider than half the line (a long link) goes on its own line (#190).
  function entryHeader(name: string, subtitle: string | undefined, right: string | undefined) {
    const inline = !!right && fitsBeside(resume, right, doc, st)
    twoCol(name, inline ? right! : '', 'bold')
    if (subtitle) twoCol(subtitle, '', 'italic')
    if (right && !inline) {
      doc.setFont(font, 'normal')
      doc.setFontSize(BODY)
      for (const line of wrap(right, CW)) {
        need(LH)
        text(line, ML)
        y += LH
      }
      y += 1
    }
  }

  const BULLET_X = ML + 4
  const TEXT_X = ML + 14
  const WRAP_W = MR - TEXT_X

  function bulletLines(s: string): string[] {
    doc.setFont(font, 'normal')
    doc.setFontSize(BODY)
    return wrap(s, WRAP_W)
  }

  const bulletNeed = (s: string) => bulletLines(s).length * LH + 2

  // An entry's title lines never end a page: they move over with its first bullet (#119).
  const entryNeed = (lines: number, gap: number, first: string | undefined) =>
    first === undefined ? (lines - 1) * st.entryStep + 14 : lines * st.entryStep + gap + bulletNeed(first)

  // A title, company line or link that wraps needs its extra lines kept with the entry too (#378).
  const wrapped = (left: string, right: string, leftStyle: 'bold' | 'italic') => (colLines(left, right, leftStyle).length - 1) * LH
  function headerWraps(name: string, subtitle: string | undefined, right: string | undefined) {
    const inline = !!right && fitsBeside(resume, right, doc, st)
    let h = wrapped(name, inline ? right! : '', 'bold') + (subtitle ? wrapped(subtitle, '', 'italic') : 0)
    if (right && !inline) {
      doc.setFont(font, 'normal')
      doc.setFontSize(BODY)
      h += wrap(right, CW).length * LH + 1
    }
    return h
  }

  function bullet(s: string) {
    need(bulletNeed(s))
    const lines = bulletLines(s)
    doc.setFont(font, 'normal')
    doc.setFontSize(BODY)
    text('•', BULLET_X)
    for (const line of lines) {
      doc.text(line, TEXT_X, y)
      y += LH
    }
    y += 1
  }

  const GROUP_GAP = LH * 0.2
  function headingLines(s: string): string[] {
    doc.setFont(font, 'italic')
    doc.setFontSize(BODY)
    return wrap(s, CW)
  }

  function groupHeading(s: string, first: string, top: boolean) {
    need(GROUP_GAP + headingLines(s).length * LH + bulletNeed(first))
    if (!top) y += GROUP_GAP
    for (const line of headingLines(s)) {
      text(line, ML)
      y += LH
    }
  }

  function paragraph(s: string) {
    doc.setFont(font, 'normal')
    doc.setFontSize(BODY)
    for (const line of wrap(s, CW)) {
      need(LH)
      doc.text(line, ML, y)
      y += LH
    }
  }

  // Skills: one line per labelled group ("Languages: Python, SQL") with the
  // label in bold, or a plain comma list (#190).
  function skillGroups(s: string) {
    return s.split(/\n+/).map((l) => l.trim()).filter(Boolean).map((group) => {
      const m = SKILL_GROUP.exec(group)
      doc.setFontSize(BODY)
      doc.setFont(font, 'normal')
      if (!m) return { label: '', labelW: 0, lines: wrap(group, CW), gap: 0 }
      const label = `${m[1].trim()}:`
      doc.setFont(font, 'bold')
      // jsPDF drops a trailing space from the measured width, so the space is measured on its own (#190, #119).
      const labelW = width(label) + width(' ')
      doc.setFont(font, 'normal')
      const firstLine = wrap(m[2], CW - labelW)[0] ?? ''
      const rest = pdfSafe(m[2]).slice(firstLine.length).trim()
      return { label, labelW, lines: [firstLine, ...(rest ? wrap(rest, CW) : [])], gap: 1 }
    })
  }

  // The section is a few lines, so it moves to the next page whole rather than leaving its last line there alone (#119).
  const skillsHeight = (groups: ReturnType<typeof skillGroups>) => groups.reduce((h, g) => h + g.lines.length * LH + g.gap, 0)

  function skills(groups: ReturnType<typeof skillGroups>) {
    for (const { label, labelW, lines, gap } of groups) {
      need(lines.length * LH)
      doc.setFontSize(BODY)
      lines.forEach((line, i) => {
        if (i === 0 && label) {
          doc.setFont(font, 'bold')
          text(label, ML)
        }
        doc.setFont(font, 'normal')
        doc.text(line, ML + (i === 0 ? labelW : 0), y)
        y += LH
      })
      y += gap
    }
  }

  const entryGap = () => { y += st.entryGap }

  // Each section, drawn in the order the user set (sections.ts) (#118).
  const draw: Record<StandardSection, () => void> = {
    summary: () => {
      if (resume.summary) {
        sectionHeading('SUMMARY', LH)
        paragraph(resume.summary)
      }
    },
    experience: () => {
      if (resume.experience?.length) {
        const jobNeed = (exp: (typeof resume.experience)[number]) =>
          entryNeed(2, 2, exp.bullets?.[0]) + (exp.groups?.length ? LH : 0) + wrapped(exp.title, exp.dates, 'bold') + wrapped(exp.company, exp.location, 'italic')
        sectionHeading('EXPERIENCE', jobNeed(resume.experience[0]))
        for (const exp of resume.experience) {
          need(jobNeed(exp))
          twoCol(exp.title, exp.dates, 'bold')
          twoCol(exp.company, exp.location, 'italic')
          y += 2
          ;(exp.bullets ?? []).forEach((b, i) => {
            const group = exp.groups?.find((g) => g.at === i)
            if (group?.heading) groupHeading(group.heading, b, i === 0)
            bullet(b)
          })
          entryGap()
        }
      }
    },
    projects: () => {
      if (resume.projects?.length) {
        const projNeed = (proj: (typeof resume.projects)[number]) =>
          entryNeed(proj.tech ? 2 : 1, 0, proj.bullets?.[0]) + headerWraps(proj.name || '', proj.tech, proj.link)
        sectionHeading('PROJECTS', projNeed(resume.projects[0]))
        for (const proj of resume.projects) {
          need(projNeed(proj))
          entryHeader(proj.name || '', proj.tech, proj.link)
          for (const b of proj.bullets ?? []) bullet(b)
          entryGap()
        }
      }
    },
    education: () => {
      if (resume.education?.length) {
        type Edu = (typeof resume.education)[number]
        const restOf = (edu: Edu) => (edu.bullets ?? []).filter((b) => !GPA_LINE.test(b.trim()))
        const degreeOf = (edu: Edu) =>
          [edu.degree, ...(edu.bullets ?? []).filter((b) => GPA_LINE.test(b.trim())).map((g) => g.trim())].filter(Boolean).join('  |  ')
        const eduNeed = (edu: Edu) =>
          entryNeed(2, 2, restOf(edu)[0]) + wrapped(edu.institution, edu.dates, 'bold') + wrapped(degreeOf(edu), edu.location, 'italic')
        sectionHeading('EDUCATION', eduNeed(resume.education[0]))
        for (const edu of resume.education) {
          need(eduNeed(edu))
          twoCol(edu.institution, edu.dates, 'bold')
          twoCol(degreeOf(edu), edu.location, 'italic')
          y += 2
          for (const b of restOf(edu)) bullet(b)
          entryGap()
        }
      }
    },
    certifications: () => {
      if (resume.certifications?.length) {
        sectionHeading('CERTIFICATIONS', bulletNeed(resume.certifications[0]))
        for (const cert of resume.certifications) bullet(cert)
      }
    },
    skills: () => {
      if (resume.skills) {
        const groups = skillGroups(resume.skills)
        sectionHeading('SKILLS', skillsHeight(groups))
        skills(groups)
      }
    },
  }

  // Its entries, each printed like a project, then any lines outside an entry (#190).
  const drawOther = (section: ResumeSection) => {
    const entries = section.entries?.filter((e) => e?.name) ?? []
    const lines = section.lines ?? []
    if (!entries.length && !lines.length) return
    const otherNeed = (e: (typeof entries)[number]) =>
      entryNeed(e.subtitle ? 2 : 1, e.dates && e.link ? LH + 1 : 0, e.bullets?.[0]) + headerWraps(e.name, e.subtitle, e.dates || e.link)
    sectionHeading(String(section.heading ?? '').toUpperCase(), entries.length ? otherNeed(entries[0]) : bulletNeed(lines[0]))
    for (const e of entries) {
      need(otherNeed(e))
      entryHeader(e.name, e.subtitle, e.dates || e.link)
      if (e.dates && e.link) {
        doc.setFont(font, 'italic')
        doc.setFontSize(BODY)
        text(e.link, ML)
        y += LH + 1
      }
      for (const b of e.bullets ?? []) bullet(b)
      entryGap()
    }
    for (const line of lines) bullet(line)
  }

  for (const s of orderedSections(resume)) {
    if (s.key === 'other') drawOther(resume.otherSections![s.index])
    else draw[s.key]()
  }

  return doc
}
