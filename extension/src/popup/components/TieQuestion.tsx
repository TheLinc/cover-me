import { tieLabel, type OfferedTie } from '../../lib/ai/tool-ties'

export default function TieQuestion({ tie, inSkills, added, onAnswer }: {
  tie?: OfferedTie; inSkills: boolean; added?: string; onAnswer: (tie: OfferedTie, yes: boolean) => void
}) {
  if (!tie && !added) return null
  return (
    <section className="tie-question" aria-label="Confirm a skill">
      <p role="status" className="tie-added">{added}</p>
      {tie && <>
        <p>Your resume shows {tie.via}. The posting asks for {tie.skill}. <strong>Count your {tie.via} work as {tie.skill}?</strong></p>
        <p className="hint">Yes {inSkills ? `adds "${tieLabel(tie)}" to your skills` : `adds ${tie.skill} beside ${tie.via} on this resume`}.</p>
        <div className="tie-answers">
          <button type="button" className="btn btn-secondary btn-sm" onClick={(e) => e.detail < 2 && onAnswer(tie, true)}>Yes</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={(e) => e.detail < 2 && onAnswer(tie, false)}>No</button>
        </div>
      </>}
    </section>
  )
}
