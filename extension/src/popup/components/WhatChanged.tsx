import type { ResumeChanges } from '../../lib/pdf/types'
import { ChevronIcon } from './icons'

const MAX_MENTIONS = 5

export function changeLines(c: ResumeChanges): string[] {
  const n = c.reworded
  const counts = [
    n && `${n} bullet${n === 1 ? '' : 's'} reworded`,
    c.movedUp && `${c.movedUp} moved up`,
    c.unchanged && `${c.unchanged} unchanged`,
    c.trimmed && `${c.trimmed} left out`,
  ].filter(Boolean)
  const kept = !n && !c.movedUp && !c.trimmed && c.unchanged
  const more = c.mentions.length - MAX_MENTIONS
  return [
    kept ? `${kept === 1 ? "The one bullet" : `All ${kept} bullets`} kept as written` : counts.join(', '),
    c.mentions.length ? `Now mentions: ${c.mentions.slice(0, MAX_MENTIONS).join(', ')}${more > 0 ? ` and ${more} more` : ''}` : '',
    c.summary ? `Summary ${c.summary} for this job` : '',
  ].filter(Boolean)
}

export default function WhatChanged({ changes, edited }: { changes?: ResumeChanges; edited?: boolean }) {
  const lines = changes ? changeLines(changes) : []
  if (!changes || !lines.length) return null
  return (
    <div className="what-changed">
      <div className="chip-caption mono">What changed</div>
      {edited && <p className="ats-edited">From before your edits</p>}
      <ul className="what-changed-lines">
        {lines.map((line) => <li key={line}>{line}</li>)}
      </ul>
      {changes.pairs.length > 0 && (
        <details className="tailor-details">
          <summary className="tailor-summary">
            See reworded bullets
            <ChevronIcon />
          </summary>
          <ol className="what-changed-pairs">
            {changes.pairs.map(({ from, to }, i) => (
              <li key={i}>
                <p className="what-changed-to">{to}</p>
                <p className="what-changed-from">Was: {from}</p>
              </li>
            ))}
          </ol>
          {changes.reworded > changes.pairs.length && <p className="what-changed-from">{changes.reworded - changes.pairs.length} more not shown</p>}
        </details>
      )}
    </div>
  )
}
