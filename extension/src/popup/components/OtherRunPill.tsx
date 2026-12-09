import { useRef } from 'react'
import type { OtherTabRun } from '../useOtherTabRun'
import { Reveal } from './TemplatePicker'

function words(run: OtherTabRun): string {
  const company = run.company && run.company !== 'Unknown Company' ? run.company : ''
  if (run.kind === 'letter') {
    const letter = company ? `${company} letter` : 'letter'
    return run.ready ? `Your ${letter} is ready` : `Writing your ${letter}`
  }
  const resume = company ? `resume for ${company}` : 'resume'
  return run.ready ? `Your ${resume} is ready` : `Tailoring your ${resume}`
}

async function show(tabId: number) {
  const { windowId } = await chrome.tabs.update(tabId, { active: true })
  await chrome.windows.update(windowId, { focused: true })
}

export default function OtherRunPill({ run }: { run: OtherTabRun | null }) {
  const last = useRef(run)
  if (run) last.current = run
  const shown = last.current
  return (
    <Reveal shown={!!run}>
      {shown && (
        <div className="tab-run" role="status">
          {shown.ready
            ? <span className="tab-run-done" aria-hidden="true"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg></span>
            : <span className="step-spinner" aria-hidden="true" />}
          <span className="tab-run-text">{words(shown)}</span>
          <button type="button" className="tab-run-show" onClick={() => void show(shown.tabId).catch(() => {})}>Show</button>
        </div>
      )}
    </Reveal>
  )
}
