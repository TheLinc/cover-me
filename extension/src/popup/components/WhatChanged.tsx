import type { BulletChange, ResumeChanges } from '../../lib/pdf/types'
import { useState } from 'react'
import { ChevronIcon } from './icons'

export interface ChangeRow {
  key: string
  count?: number
  text: string
  bullets?: BulletChange[]
  more?: number
  chips?: string[]
  extra?: string[]
  removed?: string[]
  quiet?: boolean
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many)
const MAX_MENTIONS = 6

export function changeRows(c: ResumeChanges): ChangeRow[] {
  const listed = (count: number, key: string, text: string, pick: (b: BulletChange) => unknown): ChangeRow[] => {
    if (!count) return []
    const bullets = c.bullets.filter(pick)
    return [{ key, count, text, bullets, more: count - bullets.length }]
  }
  const anyChanged = c.reworded || c.movedUp || c.trimmed
  const skills = c.skills
  const skillParts = skills ? [skills.added.length && `${skills.added.length} added`, skills.removed.length && `${skills.removed.length} removed`].filter(Boolean) : []
  return [
    ...listed(c.reworded, 'reworded', plural(c.reworded, 'bullet reworded', 'bullets reworded'), (b) => b.from && b.to),
    ...listed(c.movedUp, 'moved', 'moved up, most relevant first', (b) => b.moved),
    ...listed(c.trimmed, 'trimmed', 'left out as less relevant', (b) => b.from && !b.to),
    ...(skills && skillParts.length ? [{ key: 'skills', text: `Skills: ${[...skillParts, ...(skills.reordered ? ['reordered'] : [])].join(', ')}`, chips: skills.added, removed: skills.removed }] : []),
    ...(skills && !skillParts.length ? [{ key: 'skills', text: 'Skills reordered, most relevant first' }] : []),
    ...(c.mentions.length ? [{ key: 'mentions', text: 'Now mentions', chips: c.mentions.slice(0, MAX_MENTIONS), extra: c.mentions.slice(MAX_MENTIONS) }] : []),
    ...(c.headline ? [{ key: 'headline', text: `Title under your name: "${c.headline}"` }] : []),
    ...(c.summary ? [{ key: 'summary', text: `Summary ${c.summary} for this job` }] : []),
    ...(!anyChanged && c.unchanged ? [{ key: 'kept', text: c.unchanged === 1 ? 'The one bullet kept as written' : `All ${c.unchanged} bullets kept as written` }] : []),
    ...(anyChanged && c.unchanged ? [{ key: 'kept', count: c.unchanged, text: 'kept as written', quiet: true }] : []),
  ]
}

// What the closed card's pill counts: each bullet, skill, title and summary change. Keywords
// come from the rewording, so they show inside but don't add to it (#461).
export function changeTotal(c: ResumeChanges): number {
  const skills = c.skills ? c.skills.added.length + c.skills.removed.length + (c.skills.reordered ? 1 : 0) : 0
  return c.reworded + c.movedUp + c.trimmed + skills + (c.headline ? 1 : 0) + (c.summary ? 1 : 0)
}

export const changeLabel = (n: number) => (n ? `${n} ${plural(n, 'change', 'changes')}` : 'No changes')

function Bullets({ row }: { row: ChangeRow }) {
  const groups: Array<{ at: string; items: BulletChange[] }> = []
  for (const b of row.bullets ?? []) {
    const last = groups[groups.length - 1]
    if (last?.at === b.at) last.items.push(b)
    else groups.push({ at: b.at, items: [b] })
  }
  return (
    <div className="wc-detail">
      {groups.map((g, i) => (
        <div key={i} className="wc-group">
          {g.at && <p className="wc-at">{g.at}</p>}
          <ul className="wc-bullets">
            {g.items.map((b, j) => (
              <li key={j} className={row.key === 'trimmed' ? 'wc-left-out' : undefined}>
                {row.key === 'trimmed' ? b.from : b.to}
                {row.key === 'reworded' && <span className="wc-was">Was: {b.from}</span>}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {!!row.more && <p className="wc-more">{row.more} more not shown</p>}
    </div>
  )
}

function Skills({ row }: { row: ChangeRow }) {
  return (
    <div className="wc-detail">
      {!!row.chips?.length && <ul className="chips">{row.chips.map((s) => <li key={s} className="chip chip-added">+ {s}</li>)}</ul>}
      {!!row.removed?.length && <ul className="chips">{row.removed.map((s) => <li key={s} className="chip chip-removed">− {s}</li>)}</ul>}
    </div>
  )
}

function Mentions({ row }: { row: ChangeRow }) {
  const [all, setAll] = useState(false)
  const extra = row.extra ?? []
  return (
    <div className="wc-mentions">
      <Label row={row} />
      <ul className="chips">
        {[...(row.chips ?? []), ...(all ? extra : [])].map((k) => <li key={k} className="chip chip-added">{k}</li>)}
        {!all && extra.length > 0 && <li><button type="button" className="chip chip-more" onClick={() => setAll(true)}>+{extra.length} more</button></li>}
      </ul>
    </div>
  )
}

function Label({ row }: { row: ChangeRow }) {
  return <span className="wc-label">{row.count !== undefined && <strong className="wc-count">{row.count}</strong>}{row.count !== undefined && ' '}{row.text}</span>
}

export default function WhatChanged({ changes, edited, flat }: { changes?: ResumeChanges; edited?: boolean; flat?: boolean }) {
  const rows = changes ? changeRows(changes) : []
  if (!changes || !rows.length) return null
  return (
    <details className={flat ? 'what-changed wc-flat' : 'what-changed'}>
      <summary className="wc-head">
        <span className="chip-caption mono">What changed</span>
        <span className="wc-pill">{changeLabel(changeTotal(changes))}</span>
        <ChevronIcon />
      </summary>
      {edited && <p className="wc-edited">From before your edits</p>}
      <ul className="wc-rows">
        {rows.map((row) => {
          const opens = !!row.bullets?.length || (row.key === 'skills' && !!(row.chips?.length || row.removed?.length))
          return (
            <li key={row.key} className={row.quiet ? 'wc-row wc-quiet' : 'wc-row'}>
              {opens ? (
                <details>
                  <summary className="wc-summary"><Label row={row} /><ChevronIcon /></summary>
                  {row.key === 'skills' ? <Skills row={row} /> : <Bullets row={row} />}
                </details>
              ) : row.key === 'mentions' ? (
                <Mentions row={row} />
              ) : (
                <div className="wc-summary wc-static"><Label row={row} /></div>
              )}
            </li>
          )
        })}
      </ul>
    </details>
  )
}
