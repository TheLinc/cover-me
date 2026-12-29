// Stands in for jsPDF where a resume's pages are only counted, on the server and in the background script: the same wrapping from the same widths, and nothing is drawn (R14, #653).
export interface Doc {
  setFont(name: string, style?: string): unknown
  getFont(): { fontName: string; fontStyle: string }
  setFontSize(size: number): unknown
  getTextWidth(s: string): number
  splitTextToSize(s: string, width: number): string[]
  text(s: string, x: number, y: number, options?: { align?: 'center' | 'right' }): unknown
  line(x1: number, y1: number, x2: number, y2: number): unknown
  setTextColor(...colour: number[]): unknown
  setDrawColor(...colour: number[]): unknown
  setLineWidth(width: number): unknown
  addPage(): unknown
  getNumberOfPages(): number
}

type Widths = Record<number | 'fof', number>
interface Font { fontName: string; fontStyle: string; metadata: { Unicode: { widths: Widths; kerning: Record<string, unknown> } } }

const FONTS = new Map<string, Font>()

export class Measure implements Doc {
  private font!: Font
  private size = 16
  private pages = 1
  internal = { getFont: () => this.font }

  constructor(private wrapped = new Map<string, string[]>()) {
    this.setFont('helvetica', 'normal')
  }

  setFont(fontName: string, fontStyle = 'normal') {
    const key = `${fontName} ${fontStyle}`
    this.font = FONTS.get(key) ?? { fontName, fontStyle, metadata: { Unicode: { widths: { fof: 1 }, kerning: {} } } }
    FONTS.set(key, this.font)
  }

  getFont() { return this.font }
  setFontSize(size: number) { this.size = size }
  getNumberOfPages() { return this.pages }
  addPage() { this.pages++ }

  private widthsOf(s: string): number[] {
    const { widths } = this.font.metadata.Unicode
    return Array.from({ length: s.length }, (_, i) => (widths[s.charCodeAt(i)] ?? widths.fof) / widths.fof)
  }

  private widthOf(s: string): number {
    const { widths } = this.font.metadata.Unicode
    let wide = 0
    for (let i = 0; i < s.length; i++) wide += (widths[s.charCodeAt(i)] ?? widths.fof) / widths.fof
    return wide
  }

  getTextWidth(s: string) { return this.widthOf(s) * this.size }

  splitTextToSize(text: string, width: number): string[] {
    const key = `${this.font.fontName} ${this.font.fontStyle} ${width / this.size} ${text}`
    const lines = this.wrapped.get(key) ?? this.wrap(text, width / this.size)
    this.wrapped.set(key, lines)
    return lines
  }

  private wrap(text: string, max: number): string[] {
    const space = this.widthOf(' ')
    return text.split(/\r?\n/).flatMap((paragraph) => {
      const lines: string[][] = [[]]
      let used = 0
      let gap = 0
      for (const word of paragraph.split(' ')) {
        const wide = this.widthOf(word)
        if (used + gap + wide <= max) {
          lines[lines.length - 1].push(word)
          used += gap + wide
        } else if (wide <= max) {
          lines.push([word])
          used = wide
        } else {
          const [head, ...rest] = chop(word, this.widthsOf(word), max - used - gap, max)
          lines[lines.length - 1].push(head)
          lines.push(...rest.map((piece) => [piece]))
          used = this.widthOf(rest[rest.length - 1] ?? '')
        }
        gap = space
      }
      return lines.map((l) => l.join(' '))
    })
  }

  text() {}
  line() {}
  setTextColor() {}
  setDrawColor() {}
  setLineWidth() {}
}

function chop(word: string, widths: number[], first: number, max: number): string[] {
  let at = 0
  let used = 0
  while (at < word.length && used + widths[at] < first) used += widths[at++]
  const pieces = [word.slice(0, at)]
  let start = at
  used = 0
  for (; at < word.length; at++) {
    if (used + widths[at] > max) {
      pieces.push(word.slice(start, at))
      start = at
      used = 0
    }
    used += widths[at]
  }
  return start < word.length ? [...pieces, word.slice(start)] : pieces
}
