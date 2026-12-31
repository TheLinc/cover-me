import { useEffect, useId, useState } from 'react'

export default function DeleteQuestion({ onCancel, onDelete }: { onCancel: () => void; onDelete: (dontShowAgain: boolean) => void }) {
  const [dontShow, setDontShow] = useState(false)
  const id = useId()
  // The list can scroll this Delete under the pointer, so a double-click on the card's Delete must not confirm it (#682).
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 500)
    return () => clearTimeout(timer)
  }, [])
  return (
    <div
      className="resume-ask"
      role="alertdialog"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-text`}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); onCancel() } }}
    >
      <div id={`${id}-title`} className="resume-chooser-title">Delete this job everywhere?</div>
      <p id={`${id}-text`}>This deletes the job from your account, along with its letters and resumes on every computer where you use Cover Me. Download any you want to keep first.</p>
      <label className="compact-toggle">
        <input type="checkbox" checked={dontShow} onChange={(e) => setDontShow(e.target.checked)} />
        Don&apos;t show this again
      </label>
      <div className="resume-actions">
        <button type="button" className="btn btn-secondary btn-sm" autoFocus onClick={onCancel}>Cancel</button>
        <button type="button" className="btn btn-danger btn-sm" disabled={!ready} onClick={() => onDelete(dontShow)}>Delete</button>
      </div>
    </div>
  )
}
