export function gapNotice(gaps: string[], thinResume: boolean): string | null {
  if (gaps.length > 0) {
    const list = gaps.length === 1 ? gaps[0] : `${gaps.slice(0, -1).join(', ')} or ${gaps[gaps.length - 1]}`
    const them = gaps.length === 1 ? 'it if you have it' : 'them if you have them'
    return `Your resume doesn't mention ${list}, which this posting asks for. Add ${them} to get a stronger letter.`
  }
  return thinResume ? 'Your resume is short, so this letter has less to work with. More detail on scope and results gets a fuller letter.' : null
}

export default function LetterGapNotice({ gaps, thinResume, onOpenResume }: { gaps: string[]; thinResume: boolean; onOpenResume: () => void }) {
  const text = gapNotice(gaps, thinResume)
  if (!text) return null
  return (
    <p className="letter-gap-notice">
      {text}{' '}
      <button type="button" className="upload-link" onClick={onOpenResume}>Edit your resume</button>
    </p>
  )
}
