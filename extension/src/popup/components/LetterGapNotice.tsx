export function gapNotice(gaps: string[], thinResume: boolean): string | null {
  if (gaps.length > 0) {
    const list = new Intl.ListFormat('en-CA', { type: 'disjunction' }).format(gaps)
    const ask = gaps.length === 1 ? 'Have it? Add it' : 'Have any of them? Add them'
    return `Your resume doesn't mention ${list}, which this posting asks for. ${ask} to your note and regenerate.`
  }
  return thinResume ? 'Your resume is short, so this letter has less to work with. Add detail on scope and results to your note and regenerate.' : null
}

export const noteLine = (gap: string) => `I have ${gap}.`

export const unaddedGaps = (gaps: string[], note: string) => gaps.filter((g) => !note.includes(noteLine(g)))

export default function LetterGapNotice({ gaps, thinResume, note, onAdd }: { gaps: string[]; thinResume: boolean; note: string; onAdd: (line?: string) => void }) {
  const text = gapNotice(gaps, thinResume)
  if (!text) return null
  const open = unaddedGaps(gaps, note)
  return (
    <div className="letter-gap-notice">
      <p>{text}</p>
      {gaps.length === 0 ? (
        <button type="button" className="upload-link" onClick={() => onAdd()}>Add details</button>
      ) : open.length > 0 && (
        <ul className="chips">
          {open.map((g) => (
            <li key={g}>
              <button type="button" className="chip chip-more" aria-label={`Add "${noteLine(g)}" to your note`} onClick={() => onAdd(noteLine(g))}>+ {g}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
