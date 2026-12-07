const SHORT_RESUME = 'Your resume is short, so this letter has less to work with. A resume with more detail on scope and results gets a fuller letter.'

export default function LetterGapNotice({ thinResume, onOpenResume }: { thinResume: boolean; onOpenResume: () => void }) {
  if (!thinResume) return null
  return (
    <section className="letter-gap-notice" aria-label="Short resume">
      <p>{SHORT_RESUME}</p>
      <button type="button" className="upload-link" onClick={onOpenResume}>Replace your resume</button>
    </section>
  )
}
