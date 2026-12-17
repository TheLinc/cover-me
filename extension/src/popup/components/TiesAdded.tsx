import { escapeRe } from '../../lib/ai/resume-grounding'
import { tieLabel, type ToolTie } from '../../lib/ai/tool-ties'
import { tieGaps } from '../../lib/resume-edit'
import type { TailoredResume } from '../../types'

type AddedTie = NonNullable<TailoredResume['toolTies']>[number]
interface Excerpt { where: string; before: string; mark: string; after: string }

function clip(before: string, after: string): [string, string] {
  const start = before.length > 56 ? before.indexOf(' ', before.length - 56) : -1
  const end = after.length > 36 ? after.lastIndexOf(' ', 36) : -1
  return [start < 0 ? before : `…${before.slice(start)}`, end < 0 ? after : `${after.slice(0, end)} …`]
}

export function tieLine(r: TailoredResume, tie: ToolTie): Excerpt | null {
  const find = (where: string, text: string, added: RegExp): Excerpt | null => {
    const m = added.exec(text)
    if (!m) return null
    const [before, after] = clip(text.slice(0, m.index), text.slice(m.index + m[0].length))
    return { where, before, mark: m[0], after }
  }
  if (r.skills) {
    const label = new RegExp(escapeRe(tieLabel(tie)), 'i')
    return r.skills.split('\n').map((l) => find('Skills', l, label)).find(Boolean) ?? null
  }
  const named = new RegExp(`(?<=${escapeRe(tie.via)} )\\(${escapeRe(tie.skill)}\\)`, 'i')
  const entries = [
    ...r.experience.map((e) => ({ where: e.company || e.title, lines: e.bullets })),
    ...(r.projects ?? []).map((p) => ({ where: p.name, lines: [p.tech ?? '', ...p.bullets] })),
  ]
  for (const e of entries) for (const l of e.lines) {
    const hit = find(e.where ?? '', l, named)
    if (hit) return hit
  }
  return null
}

export default function TiesAdded({ resume, onRemove, onAddBack }: {
  resume: TailoredResume
  onRemove: (tie: AddedTie) => void
  onAddBack: (tie: AddedTie) => void
}) {
  const ties = (resume.toolTies ?? []).filter((t) => (t.removed ? tieGaps(resume, t).length > 0 : tieLine(resume, t)))
  if (!ties.length) return null
  const raisedTo = (t: AddedTie) => (resume.atsScore === undefined || t.points <= 0 ? '' : ` Adding it back raises your match to ${Math.min(100, resume.atsScore + t.points)}.`)
  const adds = (t: AddedTie) => (t.points > 0 ? ` It adds ${t.points} to your match.` : '')
  const caption = ties.every((t) => t.removed) ? 'Left off your resume' : ties.some((t) => t.removed) ? 'From your tools' : 'Added to your resume'
  return (
    <section className="ties" aria-label="Skills added from your tools">
      <div className="chip-caption mono">{caption}</div>
      <ul className="tie-list">
        {ties.map((t) => {
          const line = t.removed ? null : tieLine(resume, t)!
          return (
            <li key={tieLabel(t)} className={t.removed ? 'tie tie-off' : 'tie'}>
              <p className="tie-slip">
                {line ? <>
                  <span className="tie-where mono">{line.where}</span>
                  {line.before}<mark><span className="sr-only">added: </span>{line.mark}</mark>{line.after}
                </> : <s>{tieLabel(t)}</s>}
              </p>
              <div className="tie-foot">
                <p className="tie-why" aria-live="polite">
                  {t.removed ? `Left off because you removed it.${raisedTo(t)}` : `Your ${t.via} work counts as ${t.skill}.${adds(t)}`}
                </p>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  aria-label={`${t.removed ? 'Add back' : 'Remove'} ${tieLabel(t)}`}
                  onClick={(e) => e.detail < 2 && (t.removed ? onAddBack(t) : onRemove(t))}
                >
                  {t.removed ? 'Add back' : 'Remove'}
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
