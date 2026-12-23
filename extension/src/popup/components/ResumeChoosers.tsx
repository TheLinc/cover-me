import { useState } from 'react'
import { resumeLabel, uploadedNote } from '../../lib/resume-file'
import { inListOrder, mostRecentFirst, sameResume } from '../../lib/resumes'
import { MAX_RESUMES } from '../../lib/storage'
import type { ResumeData } from '../../types'

function Choice({ resume, type, checked, disabled, onChange }: { resume: ResumeData; type: 'radio' | 'checkbox'; checked: boolean; disabled?: boolean; onChange: () => void }) {
  return (
    <label className="resume-choice">
      <input type={type} name="resume-choice" checked={checked} disabled={disabled} onChange={onChange} />
      <span>{resumeLabel(resume)}<small>{uploadedNote(resume)}</small></span>
    </label>
  )
}

export function ReplaceChooser({ filename, resumes, onReplace, onCancel }: { filename: string; resumes: ResumeData[]; onReplace: (resume: ResumeData) => void; onCancel: () => void }) {
  const [picked, setPicked] = useState<ResumeData>()
  return (
    <fieldset className="resume-card resume-chooser">
      <legend className="sr-only">Which resume should {filename} replace?</legend>
      <p className="resume-chooser-title" aria-hidden="true">Which one should {filename} replace?</p>
      <p>You have {MAX_RESUMES} saved resumes, the most you can keep. Nothing is removed until you choose. Letters and tailored resumes made from the old one stay.</p>
      {inListOrder(resumes).map((r) => <Choice key={r.id} type="radio" resume={r} checked={!!picked && sameResume(r, picked)} onChange={() => setPicked(r)} />)}
      <div className="resume-actions">
        <button type="button" className="btn btn-primary btn-sm" disabled={!picked} onClick={() => picked && onReplace(picked)}>Replace it</button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onCancel}>Cancel</button>
      </div>
    </fieldset>
  )
}

export function KeepChooser({ resumes, onKeep }: { resumes: ResumeData[]; onKeep: (drop: ResumeData[]) => Promise<void> }) {
  const [keep, setKeep] = useState<ResumeData[]>(() => mostRecentFirst(resumes).slice(0, MAX_RESUMES))
  const [busy, setBusy] = useState(false)
  const kept = (r: ResumeData) => keep.some((k) => sameResume(k, r))
  const drop = resumes.filter((r) => !kept(r))
  const count = resumes.length - drop.length
  return (
    <fieldset className="resume-card resume-chooser">
      <legend className="sr-only">Which resumes do you want to keep?</legend>
      <p className="resume-chooser-title" aria-hidden="true">Which resumes do you want to keep?</p>
      <p>Your account and this computer have {resumes.length} together, and you can keep {MAX_RESUMES}. Nothing is removed until you choose. Letters and tailored resumes made from the others stay.</p>
      {inListOrder(resumes).map((r) => (
        <Choice key={r.id} type="checkbox" resume={r} checked={kept(r)} disabled={busy || (!kept(r) && count >= MAX_RESUMES)} onChange={() => setKeep((k) => (kept(r) ? k.filter((x) => !sameResume(x, r)) : [...k, r]))} />
      ))}
      <button type="button" className="btn btn-primary btn-sm" disabled={busy || !count} onClick={() => { setBusy(true); void onKeep(drop).finally(() => setBusy(false)) }}>
        {busy ? 'Saving…' : `Keep ${count === 1 ? 'this one' : `these ${count}`}, remove ${drop.length}`}
      </button>
    </fieldset>
  )
}
