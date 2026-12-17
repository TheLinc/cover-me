import { tieLabel } from '../../lib/ai/tool-ties'
import type { TailoredResume } from '../../types'

type AddedTie = NonNullable<TailoredResume['toolTies']>[number]

export default function TiesAdded({ resume, onRemove }: { resume: TailoredResume; onRemove: (tie: AddedTie) => void }) {
  if (!resume.toolTies?.length) return null
  return (
    <section className="ties-added" aria-label="Skills added from your tools">
      {resume.toolTies.map((t) => (
        <p key={tieLabel(t)}>
          <span>Added {resume.skills ? `"${tieLabel(t)}" to your skills` : `${t.skill} beside ${t.via}`}, since your {t.via} work counts as {t.skill}.</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={(e) => e.detail < 2 && onRemove(t)}>Remove</button>
        </p>
      ))}
    </section>
  )
}
