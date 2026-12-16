// Shared with the website. Edit here, then run `node scripts/sync-pdf.mjs`,
// which copies this folder to web/lib/pdf/ (both builds fail on a stale copy).
//
// "Your design" (#131): tailors the text inside the user's own Word file and
// keeps everything else about it. The parse copies bullets verbatim, so each
// parsed bullet is found as the paragraph with the same text. A tailored
// bullet replaces that paragraph's text: it goes into the run that held most of
// the text and the other runs are emptied (a bold lead-in goes plain).
// The upload check is this same function without a tailored resume.
//
// String scanning, not DOMParser: the tailor runs in the service worker,
// which has no DOM. jszip is a static import for the same reason: a service
// worker can't use import().
import JSZip from 'jszip'
import { resumeFileName, saveFile } from './file-name'
import type { TailoredResume } from './types'

export interface DesignCheck {
  matched: number
  total: number
  unmatched: string[]
  textBoxBullets: number
  summary: boolean
  headline?: boolean
  skills: 'reordered' | 'table' | 'split' | 'none'
  // An application system may read these layouts out of order (#131).
  layoutWarning?: 'columns' | 'table' | 'textbox'
}

export const DESIGN_MIN_MATCH = 0.8

export function designUsable(check: DesignCheck): boolean {
  return check.total > 0 && check.matched / check.total >= DESIGN_MIN_MATCH
}

type Source = Pick<TailoredResume, 'experience' | 'projects' | 'skills' | 'headline'>

interface TextRun { tagStart: number; contentEnd: number; text: string }
interface Para {
  start: number
  end: number
  runs: TextRun[]
  text: string
  inTable: boolean
  inTextBox: boolean
  cell: number
  // Removing it would take the section's settings or an anchored shape with it (#131).
  keep: boolean
  breaks: Edit[]
}

export async function tailorDesign(
  file: Uint8Array | ArrayBuffer,
  parsed: Source,
  tailored?: Source & { summary?: string },
): Promise<{ check: DesignCheck; bytes?: Uint8Array }> {
  const zip = await JSZip.loadAsync(file)
  const entry = zip.file('word/document.xml')
  if (!entry) throw new Error('This file isn’t a Word document.')
  const xml = await entry.async('string')
  const { paras, layoutWarning } = scan(xml)
  const cellCount = new Map<number, number>()
  for (const p of paras) if (p.cell >= 0) cellCount.set(p.cell, (cellCount.get(p.cell) ?? 0) + 1)

  const byText = new Map<string, number[]>()
  const inBoxes = new Set<string>()
  paras.forEach((p, i) => {
    const key = norm(p.text)
    if (!key) return
    if (p.inTextBox) inBoxes.add(key)
    else byText.set(key, [...(byText.get(key) ?? []), i])
  })
  const used = new Set<number>()
  const take = (text: string): number | undefined => {
    const i = byText.get(norm(text))?.find((j) => !used.has(j))
    if (i !== undefined) used.add(i)
    return i
  }
  const unmatched: string[] = []
  let textBoxBullets = 0
  let total = 0
  const slotsOf = (bullets: string[]): number[] => bullets.flatMap((b) => {
    total++
    const i = take(b)
    if (i !== undefined) return [i]
    unmatched.push(b)
    if (inBoxes.has(norm(b))) textBoxBullets++
    return []
  })
  const roles = parsed.experience.map((r) => slotsOf(r.bullets))
  const projects = (parsed.projects ?? []).map((r) => slotsOf(r.bullets))
  const firstBullet = Math.min(...used, paras.length)

  const skills = findSkills(paras, used, parsed.skills)
  const summaryAt = findSummary(paras, skills.at === undefined ? used : new Set([...used, skills.at]), firstBullet)
  const above = [...parsed.experience.map((r, i) => [r.title, roles[i]] as const), ...(parsed.projects ?? []).map((r, i) => [r.name, projects[i]] as const)]
    .filter(([, slots]) => !slots.length || slots.includes(firstBullet))
  const headlineAt = findHeadline(paras, firstBullet, parsed.headline, above.map(([title]) => title))

  const check: DesignCheck = {
    matched: total - unmatched.length,
    total,
    unmatched,
    textBoxBullets,
    summary: summaryAt !== undefined,
    headline: headlineAt !== undefined,
    skills: skills.state,
    ...(layoutWarning ? { layoutWarning } : {}),
  }
  if (!tailored) return { check }
  const aligned = tailored.experience.length === parsed.experience.length &&
    tailored.experience.every((r, i) => r.title === parsed.experience[i].title && r.company === parsed.experience[i].company) &&
    (tailored.projects ?? []).length === (parsed.projects ?? []).length
  if (!aligned) return { check: { ...check, matched: 0, unmatched: allBullets(parsed) } }
  if (!designUsable(check)) return { check }

  const edits: Edit[] = []
  const setText = (i: number, text: string) => edits.push(...replaceText(paras[i], text))
  // Word needs a paragraph in every table cell, so a cell's last one is emptied (#131).
  const drop = (i: number) => {
    const p = paras[i]
    const left = cellCount.get(p.cell) ?? 0
    if (p.keep || (p.cell >= 0 && left <= 1)) return setText(i, '')
    if (p.cell >= 0) cellCount.set(p.cell, left - 1)
    edits.push({ start: p.start, end: p.end, text: '' })
  }
  // ponytail: a role with an unmatched bullet fills its matched slots with the
  // first tailored bullets, so the rewrite of the unmatched one can be lost or
  // doubled; marking which tailored bullet came from which needs the model.
  const fill = (slots: number[], bullets: string[]) => slots.forEach((i, k) => (k < bullets.length ? setText(i, bullets[k]) : drop(i)))
  roles.forEach((slots, i) => fill(slots, tailored.experience[i].bullets))
  projects.forEach((slots, i) => fill(slots, tailored.projects![i].bullets))
  if (summaryAt !== undefined && tailored.summary?.trim()) setText(summaryAt, tailored.summary.trim())
  if (headlineAt !== undefined && tailored.headline?.trim() && tailored.headline.trim() !== parsed.headline?.trim()) setText(headlineAt, tailored.headline.trim())
  if (skills.at !== undefined && tailored.skills?.trim()) {
    const p = paras[skills.at]
    let k = 0
    let label = ''
    while (k < p.runs.length && label.trim().length < skills.label.trim().length) label += p.runs[k++].text
    if (skills.label && label.trim() === skills.label.trim() && k < p.runs.length) {
      edits.push(...replaceText({ ...p, runs: p.runs.slice(k), text: '' }, (/\s$/.test(label) ? '' : ' ') + tailored.skills.trim()))
    }
    else setText(skills.at, skills.label + tailored.skills.trim())
  }

  let out = xml
  for (const e of edits.sort((a, b) => b.start - a.start)) out = out.slice(0, e.start) + e.text + out.slice(e.end)
  zip.file('word/document.xml', out)
  return { check, bytes: await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' }) }
}

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

export async function downloadDesignDocx(file: Uint8Array | ArrayBuffer, parsed: Source, resume: TailoredResume, jobTitle?: string): Promise<boolean> {
  const { bytes } = await tailorDesign(file, parsed, resume)
  if (!bytes) return false
  saveFile(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: DOCX_MIME }), resumeFileName(resume, jobTitle, 'docx'))
  return true
}

const allBullets = (r: Source) => [...r.experience, ...(r.projects ?? [])].flatMap((e) => e.bullets)

interface Edit { start: number; end: number; text: string }

// Soft line breaks go: they wrapped the old text (#131).
function replaceText(p: Para, text: string): Edit[] {
  const main = p.runs.reduce((a, b) => (b.text.length > a.text.length ? b : a))
  const lead = main.text.match(LEADING_GLYPH)?.[0] ?? ''
  const glyph = /\S/.test(lead) ? lead : ''
  const before = p.runs.indexOf(main)
  const isGlyph = (r: TextRun) => /\S/.test(r.text) && r.text.match(LEADING_GLYPH)?.[0] === r.text
  return [
    ...p.runs
      .filter((r, i) => !(i < before && isGlyph(r)))
      .map((r) => ({ start: r.tagStart, end: r.contentEnd, text: `<w:t xml:space="preserve">${r === main ? escapeXml(glyph + text) : ''}` })),
    ...p.breaks,
  ]
}

const SUMMARY_HEADING = /^(professional |career |executive )?(summary|profile|objective|about me|overview):?$/i
const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length

// The parse leaves the summary out, so it's found in the file (#131).
function findSummary(paras: Para[], used: Set<number>, firstBullet: number): number | undefined {
  const free = (i: number) => !used.has(i) && !paras[i].inTextBox && paras[i].text.trim() !== ''
  const h = paras.findIndex((p) => !p.inTextBox && SUMMARY_HEADING.test(p.text.trim()))
  if (h >= 0) {
    // A summary over several paragraphs would come out half old, half new (#131).
    const next = (from: number) => {
      for (let i = from; i < paras.length; i++) if (!paras[i].inTextBox && paras[i].text.trim()) return i
      return -1
    }
    const at = next(h + 1)
    if (at < 0 || !free(at) || words(paras[at].text) < 8) return undefined
    const after = next(at + 1)
    return after >= 0 && free(after) && words(paras[after].text) >= 8 ? undefined : at
  }
  let seen = 0
  for (let i = 0; i < firstBullet && seen < 5; i++) {
    if (paras[i].inTextBox || !paras[i].text.trim()) continue
    seen++
    if (free(i) && words(paras[i].text) >= 25 && !/^[^:]{1,40}:/.test(paras[i].text)) return i
  }
  return undefined
}

// One line that a role's title also matches may be that role's line, so it's left (#606).
function findHeadline(paras: Para[], firstBullet: number, headline: string | undefined, roleTitles: (string | undefined)[]): number | undefined {
  const want = norm(headline ?? '')
  if (!want) return undefined
  const hits = paras.slice(0, firstBullet).flatMap((p, i) => (!p.inTextBox && norm(p.text) === want ? [i] : []))
  const roleToo = roleTitles.some((t) => norm(t ?? '') === want)
  return hits.length > (roleToo ? 1 : 0) ? hits[0] : undefined
}

function findSkills(paras: Para[], used: Set<number>, skills: string | undefined): { state: DesignCheck['skills']; at?: number; label: string } {
  if (!skills?.trim()) return { state: 'none', label: '' }
  const want = norm(skills)
  for (let i = 0; i < paras.length; i++) {
    const p = paras[i]
    if (used.has(i) || p.inTextBox) continue
    const have = norm(p.text)
    if (have === want) return { state: 'reordered', at: i, label: '' }
    const label = p.text.match(/^[^:]{1,40}:\s*/)?.[0]
    if (label && norm(p.text.slice(label.length)) === want) return { state: 'reordered', at: i, label }
  }
  const first = norm(skills.split(/[,;|•\n]/)[0])
  const inTable = !!first && paras.some((p) => p.inTable && norm(p.text).includes(first))
  return { state: inTable ? 'table' : 'split', label: '' }
}

const LEADING_GLYPH = /^[\s•·▪▫◦●■□‣⁃➢→–—*>-]+/

// The parse may not copy the file's text exactly (#131).
export function norm(s: string): string {
  return s.normalize('NFKC')
    .replace(LEADING_GLYPH, '')
    .replace(/[‘’‛′]/g, "'")
    .replace(/[“”″]/g, '"')
    .replace(/[‐-―−]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.;,]$/, '')
    .toLowerCase()
}

const ANCHORS = new Set(['w:drawing', 'w:pict', 'w:object', 'mc:AlternateContent', 'w:commentRangeStart'])

const TAG = /<(\/?)([A-Za-z][\w.-]*(?::[\w.-]+)?)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g

// A text box's paragraphs nest inside an outer one, so a run belongs to the innermost (#131).
function scan(xml: string): { paras: Para[]; layoutWarning?: DesignCheck['layoutWarning'] } {
  const paras: Para[] = []
  const stack: string[] = []
  const open: Para[] = []
  const pieces = new Map<Para, string[]>()
  const cells: number[] = []
  const rows: { cells: number; cellHasText: boolean }[] = []
  let nextCell = 0
  let columns = false
  let table = false
  let textbox = false
  let textStart = -1
  let textTag = -1

  for (const m of xml.matchAll(TAG)) {
    const [whole, closing, name, attrs, selfClosing] = m
    const at = m.index!
    const end = at + whole.length
    const para = open[open.length - 1]
    if (closing) {
      if (name === 'w:t' && para && textStart >= 0) {
        const text = decodeXml(xml.slice(textStart, at))
        para.runs.push({ tagStart: textTag, contentEnd: at, text })
        pieces.get(para)!.push(text)
        textStart = -1
      } else if (name === 'w:p' && para) {
        open.pop()
        para.end = end
        para.text = pieces.get(para)!.join('')
        if (para.runs.length) paras.push(para)
        if (para.text.trim()) {
          if (para.inTextBox) textbox = true
          else if (para.inTable) { table = true; if (rows.length) rows[rows.length - 1].cellHasText = true }
        }
      } else if (name === 'w:tc') {
        cells.pop()
        const row = rows[rows.length - 1]
        if (row?.cellHasText) { row.cells++; row.cellHasText = false }
      } else if (name === 'w:tr') {
        if ((rows.pop()?.cells ?? 0) >= 2) columns = true
      }
      const k = stack.lastIndexOf(name)
      if (k >= 0) stack.length = k
      continue
    }
    if (name === 'w:p' && !selfClosing) {
      const p: Para = {
        start: at, end: at, runs: [], text: '',
        inTable: stack.includes('w:tbl'),
        inTextBox: stack.includes('w:txbxContent') || stack.includes('v:textbox'),
        cell: cells[cells.length - 1] ?? -1,
        keep: false,
        breaks: [],
      }
      open.push(p)
      pieces.set(p, [])
    } else if (name === 'w:t' && !selfClosing && para) {
      textTag = at
      textStart = end
    } else if (name === 'w:noBreakHyphen' && stack[stack.length - 1] === 'w:r' && para) {
      // mammoth, which reads the parse's text, gives U+2011 (#131).
      pieces.get(para)!.push('‑')
      para.breaks.push({ start: at, end, text: '' })
    } else if ((name === 'w:tab' || name === 'w:br' || name === 'w:cr') && stack[stack.length - 1] === 'w:r' && para) {
      pieces.get(para)!.push(' ')
      if (name !== 'w:tab' && selfClosing && !/w:type="(page|column)"/.test(attrs)) para.breaks.push({ start: at, end, text: '' })
    } else if ((name === 'w:sectPr' || ANCHORS.has(name)) && para) {
      para.keep = true
    } else if (name === 'w:cols' && /w:num="([2-9]|\d\d)"/.test(attrs)) {
      columns = true
    } else if (name === 'w:tc' && !selfClosing) {
      cells.push(nextCell++)
    } else if (name === 'w:tr' && !selfClosing) {
      rows.push({ cells: 0, cellHasText: false })
    }
    if (!selfClosing) stack.push(name)
  }
  const layoutWarning = columns ? 'columns' : textbox ? 'textbox' : table ? 'table' : undefined
  return { paras, layoutWarning }
}

function decodeXml(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e: string) => {
    if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10))
    return ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" } as Record<string, string>)[e.toLowerCase()]
  })
}

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}
