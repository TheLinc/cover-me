import { escapeRe } from '../../lib/ai/resume-grounding'
import { tieLabel, type ToolTie } from '../../lib/ai/tool-ties'
import { tieGaps } from '../../lib/resume-edit'
import type { TailoredResume } from '../../types'

type AddedTie = NonNullable<TailoredResume['toolTies']>[number]
interface Hit { where: string; line: string; start: number; end: number }
export interface Slip { where: string; parts: Array<{ text: string; mark?: boolean }> }

function findTie(r: TailoredResume, tie: ToolTie): Hit | null {
  const find = (where: string, line: string, added: RegExp): Hit | null => {
    const m = added.exec(line)
    return m ? { where, line, start: m.index, end: m.index + m[0].length } : null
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

function clip(before: string, after: string): [string, string] {
  const start = before.length > 56 ? before.indexOf(' ', before.length - 56) : -1
  const end = after.length > 36 ? after.lastIndexOf(' ', 36) : -1
  return [start < 0 ? before : `…${before.slice(start)}`, end < 0 ? after : `${after.slice(0, end)} …`]
}

export function tieSlips(r: TailoredResume, ties: ToolTie[]): Slip[] {
  const lines = new Map<string, Hit[]>()
  for (const t of ties) {
    const hit = findTie(r, t)
    if (hit) lines.set(`${hit.where}\n${hit.line}`, [...(lines.get(`${hit.where}\n${hit.line}`) ?? []), hit])
  }
  return [...lines.values()].map((hits) => {
    hits.sort((a, b) => a.start - b.start)
    const { where, line } = hits[0]
    const [before, after] = clip(line.slice(0, hits[0].start), line.slice(hits[hits.length - 1].end))
    const parts: Slip['parts'] = before ? [{ text: before }] : []
    hits.forEach((h, i) => {
      if (i) {
        const gap = line.slice(hits[i - 1].end, h.start)
        if (gap) parts.push({ text: gap })
      }
      parts.push({ text: line.slice(h.start, h.end), mark: true })
    })
    return { where, parts: after ? [...parts, { text: after }] : parts }
  })
}

export const shownTies = (r: TailoredResume) => (r.toolTies ?? []).filter((t) => (t.removed ? tieGaps(r, t).length > 0 : findTie(r, t)))

export default function TiesAdded({ resume, onRemove, onAddBack }: {
  resume: TailoredResume
  onRemove: (tie: AddedTie) => void
  onAddBack: (tie: AddedTie) => void
}) {
  const ties = shownTies(resume)
  if (!ties.length) return null
  const kept = ties.filter((t) => !t.removed)
  const raisedTo = (t: AddedTie) => (resume.atsScore === undefined || t.points <= 0 ? '' : ` Adding it back raises your match to ${Math.min(100, resume.atsScore + t.points)}.`)
  return (
    <section className="ties" aria-label="Skills added from your tools">
      <p className="cc-group-head">Added from tools you already list</p>
      {tieSlips(resume, kept).map((s) => (
        <p key={`${s.where}${s.parts.map((p) => p.text).join('')}`} className="tie-slip">
          <span className="tie-where mono">{s.where}</span>
          {s.parts.map((p, i) => (p.mark ? <mark key={i}><span className="sr-only">added: </span>{p.text}</mark> : p.text))}
        </p>
      ))}
      <ul className="tie-list">
        {ties.map((t) => (
          <li key={tieLabel(t)} className={t.removed ? 'tie tie-off' : 'tie'}>
            <p className="tie-why" aria-live="polite">
              {t.removed ? <>Left off: <b>{tieLabel(t)}</b>.{raisedTo(t)}</> : <>Your {t.via} work counts as <b>{t.skill}</b>.</>}
            </p>
            <button
              type="button"
              className="cc-link"
              aria-label={`${t.removed ? 'Add back' : 'Take off'} ${tieLabel(t)}`}
              onClick={(e) => e.detail < 2 && (t.removed ? onAddBack(t) : onRemove(t))}
            >
              {t.removed ? 'Add back' : 'Take off'}
            </button>
          </li>
        ))}
      </ul>
      {kept.length > 0 && <p className="cc-faint">Taking one off removes only the added words, and is free.</p>}
    </section>
  )
}
