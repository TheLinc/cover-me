// Shared with the website's ATS checker (#343). Edit here, then run `node scripts/sync-pdf.mjs`,
// which copies this folder to web/lib/pdf/ (both builds fail on a stale copy).

export interface PdfTextItem {
  str?: string
  hasEOL?: boolean
  transform?: number[]
  width?: number
  height?: number
}

// One page's text with its real line breaks and word spaces. pdf.js hands
// back runs of glyphs, not words: a kerned heading comes as "N" + "orthern",
// so joining every run with a space prints "N orthern Arizona". Runs on the
// same baseline are joined with a space only where there is a visible gap
// between them; a baseline change or a run marked end-of-line starts a new line (#190).
export function pdfPageText(items: PdfTextItem[]): string {
  let out = ''
  let prev: { x: number; y: number; end: number; size: number } | null = null
  for (const item of items) {
    if (typeof item.str !== 'string') continue
    const t = item.transform ?? [1, 0, 0, 1, 0, 0]
    const x = t[4] ?? 0
    const y = t[5] ?? 0
    const size = Math.abs(t[3] ?? 0) || item.height || 10
    if (prev) {
      const sameLine = Math.abs(y - prev.y) < Math.max(prev.size, size) * 0.5
      if (!sameLine) {
        if (!out.endsWith('\n')) out += '\n'
      } else if (item.str && !/\s$/.test(out) && !/^\s/.test(item.str)) {
        // A gap wider than ~a fifth of the type size is a space between words.
        // A run that starts left of the last one (a right-aligned date drawn
        // before its title) is a new word too (#190).
        if (x - prev.end > size * 0.2 || x < prev.x) out += ' '
      }
    }
    out += item.str
    if (item.hasEOL && !out.endsWith('\n')) out += '\n'
    prev = item.str || !prev ? { x, y, end: x + (item.width ?? 0), size } : prev
  }
  return out.replace(/[ \t]+\n/g, '\n')
}
