import { mentions } from '../../lib/ai/resume-grounding'

export function gapNotice(gaps: string[], thinResume: boolean): string | null {
  if (gaps.length === 1) return "Asked for, not on your resume. Have it? Add it:"
  if (gaps.length > 1) return "Asked for, not on your resume. Add any you have:"
  return thinResume ? 'Your resume is short, so this letter has less to work with. A resume with more detail on scope and results gets a fuller letter.' : null
}

export const noteLine = (gap: string) => `${gap}: I have this.`

export const unaddedGaps = (gaps: string[], note: string) => gaps.filter((g) => !mentions(note, g))

export default function LetterGapNotice({ gaps, thinResume, note, onAdd, onOpenResume }: {
  gaps: string[]; thinResume: boolean; note: string; onAdd: (line: string) => void; onOpenResume: () => void
}) {
  const text = gapNotice(gaps, thinResume)
  const open = unaddedGaps(gaps, note)
  if (!text || (gaps.length > 0 && open.length === 0)) return null
  return (
    <section className={`letter-gap-notice${gaps.length > 0 ? ' has-gaps' : ''}`} aria-label={gaps.length > 0 ? 'Not on your resume' : 'Short resume'}>
      <p>{text}</p>
      {gaps.length === 0 ? (
        <button type="button" className="upload-link" onClick={onOpenResume}>Replace your resume</button>
      ) : (
        <ul className="chips">
          {open.map((g) => (
            <li key={g}>
              <button type="button" className="chip chip-add" aria-label={`Add "${noteLine(g)}" to the note below`} onClick={() => onAdd(noteLine(g))}>
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
                {g}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
