import { mentions } from '../../lib/ai/resume-grounding'

export function gapNotice(gaps: string[], thinResume: boolean): string | null {
  if (gaps.length > 0) {
    const list = new Intl.ListFormat('en-CA', { type: 'disjunction' }).format(gaps)
    const ask = gaps.length === 1 ? 'Have it? Add it' : 'Have any of them? Add them'
    return `Your resume doesn't mention ${list}, which this posting asks for. ${ask} below and regenerate.`
  }
  return thinResume ? 'Your resume is short, so this letter has less to work with. A resume with more detail on scope and results gets a fuller letter.' : null
}

export const noteLine = (gap: string) => `${gap}: I have this.`

export const unaddedGaps = (gaps: string[], note: string) => gaps.filter((g) => !mentions(note, g))

export default function LetterGapNotice({ gaps, thinResume, note, onAdd, onOpenResume }: {
  gaps: string[]; thinResume: boolean; note: string; onAdd: (line: string) => void; onOpenResume: () => void
}) {
  const text = gapNotice(gaps, thinResume)
  if (!text) return null
  const open = unaddedGaps(gaps, note)
  return (
    <div className="letter-gap-notice">
      <p>{text}</p>
      {gaps.length === 0 ? (
        <button type="button" className="upload-link" onClick={onOpenResume}>Replace your resume</button>
      ) : open.length > 0 && (
        <ul className="chips">
          {open.map((g) => (
            <li key={g}>
              <button type="button" className="chip chip-more" aria-label={`Add "${noteLine(g)}" to the note below`} onClick={() => onAdd(noteLine(g))}>+ {g}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
