import { Fragment, useState, type ReactNode } from 'react'
import { tieLabel } from '../../lib/ai/tool-ties'
import type { BulletChange, ResumeChanges } from '../../lib/pdf/types'
import type { PostingTitle } from '../../lib/resume-edit'
import type { TailoredResume } from '../../types'
import { andList } from './GapChips'
import { ChevronIcon, EditIcon } from './icons'
import TiesAdded, { shownTies } from './TiesAdded'
import { Bullets, Skills, changeTotal } from './WhatChanged'

type AddedTie = NonNullable<TailoredResume['toolTies']>[number]
interface Part { text: string; added: boolean }

export function newWords(from: string, to: string): Part[] {
  const key = (w: string) => w.toLowerCase().replace(/^\W+|\W+$/g, '')
  const a = from.split(/\s+/).filter(Boolean).map(key)
  const b = to.split(/\s+/).filter(Boolean)
  const lcs = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) {
    lcs[i][j] = a[i] === key(b[j]) ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1])
  }
  const parts: Part[] = []
  const push = (text: string, added: boolean) => {
    const last = parts[parts.length - 1]
    if (last?.added === added) last.text += ` ${text}`
    else parts.push({ text, added })
  }
  let i = 0
  let j = 0
  while (j < b.length) {
    if (i < a.length && a[i] === key(b[j])) { push(b[j++], false); i++ }
    else if (i < a.length && lcs[i + 1][j] >= lcs[i][j + 1]) i++
    else push(b[j++], true)
  }
  return parts
}

export function skillsText(s: NonNullable<ResumeChanges['skills']>, ties: string[]): string {
  const own = s.added.filter((a) => !ties.includes(a))
  const above = s.added.length - own.length
  if (!s.added.length && !s.removed.length) return 'skills reordered, most relevant first'
  const theAbove = above === 1 ? 'the one above' : `the ${above} above`
  const added = own.length ? `added ${andList(own, 3)}${above ? `, plus ${theAbove}` : ''}` : above ? `added ${theAbove}` : ''
  const removed = s.removed.length ? `${added ? 'Removed' : 'removed'} ${andList(s.removed, 3)}` : ''
  return `skills: ${[added, removed].filter(Boolean).map((x) => `${x}.`).join(' ')}`
}

function Change({ from, to, children }: { from?: string; to: string; children?: ReactNode }) {
  return (
    <div className="cc-change">
      {from && <p className="cc-was"><span className="sr-only">Was: </span>{from}</p>}
      <p className="cc-after">
        {from ? newWords(from, to).map((p, i) => <Fragment key={i}>{i ? ' ' : ''}{p.added ? <mark>{p.text}</mark> : p.text}</Fragment>) : to}
        {children}
      </p>
    </div>
  )
}

function Row({ count, text, open, quiet, children }: { count?: number; text: string; open?: boolean; quiet?: boolean; children?: ReactNode }) {
  const label = <span className="cc-label">{count !== undefined && <b className="cc-n">{count}</b>}<span>{text}</span></span>
  if (!children) return <li className={quiet ? 'cc-row cc-quiet' : 'cc-row'}><div className="cc-summary">{label}</div></li>
  return (
    <li className="cc-row">
      <details open={open}>
        <summary className="cc-summary">{label}<ChevronIcon /></summary>
        <div className="cc-detail">{children}</div>
      </details>
    </li>
  )
}

const plural = (n: number, one: string, many: string) => `${n === 1 ? one : many}`
const clipped = (s: string, n = 70) => (s.length > n ? `${s.slice(0, s.lastIndexOf(' ', n))} …` : s)

export default function ChangesCard({ resume, postingTitle, onRestore, onTie }: {
  resume: TailoredResume
  postingTitle?: PostingTitle
  onRestore: (change: BulletChange) => void
  onTie: (tie: AddedTie, keep: boolean) => void
}) {
  const [allReworded, setAllReworded] = useState(false)
  const c = resume.changes
  const shown = shownTies(resume)
  const hasTies = shown.length > 0
  // Open from the start only when a skill was added without asking, so the user sees it (#455). Fixed at mount, so Take off doesn't shut it.
  const [startOpen] = useState(() => shown.some((t) => !t.removed))
  if (!c && !hasTies) return null
  const ties = (resume.toolTies ?? []).filter((t) => !t.removed).map(tieLabel)
  const reworded = c?.bullets.filter((b) => b.from && b.to) ?? []
  const moved = c?.bullets.filter((b) => b.moved) ?? []
  const trimmed = c?.bullets.filter((b) => b.from && !b.to) ?? []
  const titleLine = postingTitle && <p className="cc-faint">Recruiters search for the posting&apos;s title, {postingTitle.title}. Your past job titles are unchanged.</p>
  const intro = c && (c.headline || c.summary) && (
    <Row
      count={(c.headline ? 1 : 0) + (c.summary ? 1 : 0)}
      text={c.headline && c.summary ? 'summary and the line under your name' : c.headline ? 'line under your name' : `summary ${c.summary}`}
      open
    >
      {c.headline && <Change from={c.headlineFrom} to={c.headline} />}
      {c.summary && resume.summary && <Change from={c.summary === 'rewritten' ? c.summaryFrom : undefined} to={resume.summary} />}
      {titleLine}
    </Row>
  )
  const rows = c && [
    intro,
    !!c.reworded && (
      <Row key="reworded" count={c.reworded} text={plural(c.reworded, 'bullet reworded', 'bullets reworded')} open>
        {reworded.length > 0 && <>
          {(allReworded ? reworded : reworded.slice(0, 1)).map((b, i) => (
            <div key={i} className="cc-bullet">
              {allReworded && <p className="cc-at">{b.at}</p>}
              <Change from={b.from} to={b.to!}>
                {' '}<button type="button" className="cc-link" aria-label={`Use my original: ${b.from}`} onClick={() => onRestore(b)}>Use my original</button>
              </Change>
            </div>
          ))}
          {reworded.length > 1 && !allReworded && <button type="button" className="cc-link" onClick={() => setAllReworded(true)}>Show all {reworded.length}</button>}
          {allReworded && c.reworded > reworded.length && <p className="cc-faint">{c.reworded - reworded.length} more not shown</p>}
        </>}
      </Row>
    ),
    !!c.movedUp && (
      <Row key="moved" count={c.movedUp} text={`${plural(c.movedUp, 'bullet', 'bullets')} moved up, most relevant first`}>
        {moved.length > 0 && <Bullets row={{ key: 'moved', text: '', bullets: moved, more: c.movedUp - moved.length }} />}
      </Row>
    ),
    c.skills && (c.skills.added.length || c.skills.removed.length || c.skills.reordered) && (
      <Row key="skills" count={c.skills.added.length + c.skills.removed.length || undefined} text={skillsText(c.skills, ties)}>
        {(c.skills.added.length - ties.length > 3 || c.skills.removed.length > 3) && (
          <Skills row={{ key: 'skills', text: '', chips: c.skills.added.filter((s) => !ties.includes(s)), removed: c.skills.removed }} />
        )}
      </Row>
    ),
    !!c.trimmed && (c.trimmed === 1 && trimmed.length === 1
      ? <Row key="trimmed" count={1} text={`bullet left out: "${clipped(trimmed[0].from!)}"`} />
      : <Row key="trimmed" count={c.trimmed} text={`${plural(c.trimmed, 'bullet', 'bullets')} left out as less relevant`}>
          {trimmed.length > 0 && <Bullets row={{ key: 'trimmed', text: '', bullets: trimmed, more: c.trimmed - trimmed.length }} />}
        </Row>),
    !!c.unchanged && <Row key="kept" count={c.unchanged} text={`${plural(c.unchanged, 'bullet', 'bullets')} kept as written`} quiet />,
  ].filter(Boolean)
  const total = c ? changeTotal(c) : 0
  const shows = shown.some((t) => !t.removed) || !!intro || reworded.length > 0
  const kept = shown.filter((t) => !t.removed).length
  return (
    <details className="result-card changes-card" open={startOpen}>
      <summary className="card-head">
        <span className="card-icon" aria-hidden="true"><EditIcon /></span>
        <span className="card-title">
          <h3>What changed on your resume</h3>
          <span className="card-sub">
            {kept ? `Includes ${kept === 1 ? 'a skill' : `${kept} skills`} added from tools you list. Open to check.` : 'Open to see each change, before and after.'}
          </span>
        </span>
        {total > 0 && <span className="cc-pill" aria-label={`${total} changes`}>{total}</span>}
        <ChevronIcon />
      </summary>
      <div className="cc-body">
        {resume.editedAt && <p className="cc-faint">From before your edits</p>}
        {shows && <p className="cc-muted"><mark>Highlighted</mark> words are new. Crossed-out lines are your original.</p>}
        <TiesAdded resume={resume} onRemove={(t) => onTie(t, false)} onAddBack={(t) => onTie(t, true)} />
        {!!rows?.length && <ul className="cc-rows">{rows}</ul>}
      </div>
    </details>
  )
}
