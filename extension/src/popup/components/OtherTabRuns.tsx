import { useRef, useState } from 'react'
import type { OtherTabRun } from '../useTabRuns'
import { ChevronIcon } from './icons'
import { Reveal } from './TemplatePicker'

const named = (run: OtherTabRun) => (run.company && run.company !== 'Unknown Company' ? run.company : '')
const keyOf = (run: OtherTabRun) => `${run.kind}:${run.tabId}`

function sentence(run: OtherTabRun): string {
  const company = named(run)
  if (run.kind === 'letter') {
    const letter = company ? `${company} letter` : 'letter'
    return run.ready ? `Your ${letter} is ready` : `Writing your ${letter}`
  }
  const resume = company ? `resume for ${company}` : 'resume'
  return run.ready ? `Your ${resume} is ready` : `Tailoring your ${resume}`
}

function summary(runs: OtherTabRun[]): string {
  const ready = runs.filter((r) => r.ready).length
  const writing = runs.length - ready
  return [writing && `${writing} writing`, ready && `${ready} ready`].filter(Boolean).join(', ')
}

async function show(tabId: number) {
  const { windowId } = await chrome.tabs.update(tabId, { active: true })
  await chrome.windows.update(windowId, { focused: true })
}

const Check = () => (
  <span className="tab-run-done" aria-hidden="true"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg></span>
)
const Mark = ({ ready }: { ready: boolean }) => (ready ? <Check /> : <span className="step-spinner" aria-hidden="true" />)
const ShowButton = ({ run, label }: { run: OtherTabRun; label?: string }) => (
  <button type="button" className="tab-run-show" aria-label={label} onClick={() => void show(run.tabId).catch(() => {})}>Show</button>
)

// GeneratePage remounts on every screen change, so the list remembers being open for as long as the panel is (#522).
let listOpen = false

export default function OtherTabRuns({ runs }: { runs: OtherTabRun[] }) {
  const [open, setOpen] = useState(listOpen)
  const last = useRef(runs)
  if (runs.length) last.current = runs
  const shown = last.current
  const many = shown.length > 1

  const toggle = () => { listOpen = !open; setOpen(listOpen) }

  return (
    <Reveal shown={runs.length > 0}>
      {shown.length > 0 && (
        <div className={`tab-run${many ? ' many' : ''}${many && open ? ' open' : ''}`}>
          {many ? (
            <button type="button" className="tab-run-head" aria-expanded={open} aria-controls="tab-run-list" onClick={toggle}>
              <Mark ready={shown.every((r) => r.ready)} />
              <span className="tab-run-text" aria-live="polite">
                {summary(shown)} <span className="tab-run-where">in other tabs</span>
              </span>
              <ChevronIcon />
            </button>
          ) : (
            <div className="tab-run-head" role="status">
              <Mark ready={shown[0].ready} />
              <span className="tab-run-text">{sentence(shown[0])} <span className="tab-run-where">in another tab</span></span>
              <ShowButton run={shown[0]} />
            </div>
          )}
          <Reveal shown={many && open}>
            <ul className="tab-run-list" id="tab-run-list">
              {shown.map((run) => (
                <li key={keyOf(run)} className={`tab-run-item${run.ready ? ' ready' : ''}`}>
                  <Mark ready={run.ready} />
                  <span className="tab-run-text">{named(run) ? `${named(run)} · ` : ''}{run.kind === 'letter' ? 'Letter' : 'Resume'}</span>
                  <span className="tab-run-state">{run.ready ? 'Ready' : run.kind === 'letter' ? 'Writing' : 'Tailoring'}</span>
                  <ShowButton run={run} label={`Show ${named(run) ? `${named(run)} ` : ''}${run.kind}`} />
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      )}
    </Reveal>
  )
}
