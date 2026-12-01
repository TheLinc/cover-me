import { useEffect, useRef, useState, type ReactNode } from 'react'
import { getResume, getSession, getSettings, resolveMode, setupState, watchSetup } from '../lib/storage'
import AccountPanel from '../popup/components/AccountPanel'
import ResumePage from '../popup/pages/ResumePage'
import logoIcon from '../public/icon/48.png'
import indeedIcon from './indeed.png'
import linkedInIcon from './linkedin.png'

type StepState = 'done' | 'current' | 'waiting'

const JOB_SITES = [
  { name: 'LinkedIn', url: 'https://www.linkedin.com/jobs/', icon: linkedInIcon },
  { name: 'Indeed', url: 'https://www.indeed.com/', icon: indeedIcon },
]

export default function Welcome() {
  // Starts null, not false, or a set-up user sees step 2's lock flash before the first read (#108).
  const [ready, setReady] = useState<boolean | null>(null)
  const [hasResume, setHasResume] = useState(false)
  const [summary, setSummary] = useState('')
  const [editing, setEditing] = useState(false)
  // A new key remounts the panel while step 1 is shut, so the next Change
  // shows what's saved rather than stale or half-typed input (#108).
  const [panelKey, setPanelKey] = useState(0)
  const resumeHeading = useRef<HTMLHeadingElement>(null)
  const wasReady = useRef<boolean | null>(null)

  useEffect(() => {
    const refresh = async () => {
      const [settings, session, resume] = await Promise.all([getSettings(), getSession(), getResume()])
      const state = setupState(settings, session, resume)
      setReady(state.ready)
      setHasResume(state.hasResume)
      setSummary(resolveMode(settings) === 'hosted'
        ? `Signed in as ${session?.user.email ?? 'your account'}`
        : `Using your ${settings?.provider === 'openai' ? 'OpenAI' : 'Claude'} API key`)
    }
    void refresh()
    return watchSetup(() => void refresh())
  }, [])

  useEffect(() => {
    if (ready === false) setEditing(false) // once signed out the whole panel shows, so there's nothing left to edit (#108)
    if (ready && wasReady.current === false) {
      // AccountPanel reads settings only when it mounts, so without a remount a key
      // saved in the popup leaves the sign-up form behind the next Change (#108).
      setPanelKey((k) => k + 1)
      resumeHeading.current?.focus({ preventScroll: true })
      // Scrolling before the steps finish resizing would aim at where the
      // heading was, not where it lands (#108).
      const scroll = () => resumeHeading.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        resumeHeading.current?.scrollIntoView({ block: 'start' })
      } else {
        let done = false
        const once = () => { if (!done) { done = true; scroll() } }
        const onEnd = (e: TransitionEvent) => { if (e.propertyName === 'grid-template-rows') once() }
        document.addEventListener('transitionend', onEnd)
        const timer = setTimeout(once, 600) // an interrupted transition never fires transitionend (#108)
        wasReady.current = ready
        return () => { document.removeEventListener('transitionend', onEnd); clearTimeout(timer) }
      }
    }
    wasReady.current = ready
  }, [ready])

  const accountState: StepState = ready ? 'done' : 'current'
  const resumeState: StepState = !ready ? 'waiting' : hasResume ? 'done' : 'current'
  const postingState: StepState = ready && hasResume ? 'current' : 'waiting'

  return (
    <main className="welcome">
      <div className="logo">
        <img src={logoIcon} width="32" height="32" alt="" className="logo-icon" />
        <span className="logo-text">Cover Me</span>
      </div>
      <h1 className="page-title welcome-title">Your first application is 3 steps away</h1>
      <p className="welcome-sub">Do these in order.</p>

      {ready !== null && <ol className="welcome-steps">
        <Step n={1} state={accountState} title="Create a free account"
          action={ready ? { label: editing ? 'Done' : 'Change', ariaLabel: editing ? undefined : 'Change your account or API key', expanded: editing, onClick: () => { if (editing) setPanelKey((k) => k + 1); setEditing(!editing) } } : undefined}>
          <Reveal open={!!ready && !editing}><p className="welcome-summary">{summary}</p></Reveal>
          <Reveal open={!ready || editing}>
            <Grow className="welcome-card">
              <AccountPanel key={panelKey} initialView="signup" links={false} />
            </Grow>
          </Reveal>
        </Step>

        <Step n={2} state={resumeState} title="Add your resume" headingRef={resumeHeading}>
          <Reveal open={!ready}><p className="hint">Finish step 1 first.</p></Reveal>
          <Reveal open={!!ready}><ResumePage hideHeader /></Reveal>
        </Step>

        <Step n={3} state={postingState} title="Open a job posting">
          <p className="hint">
            Pin Cover Me: click the puzzle icon <PuzzleIcon /> in Chrome&apos;s toolbar, then the pin <PinIcon /> next to Cover Me.
            On any posting (LinkedIn, Indeed, Greenhouse, Lever, Workday and more), click Cover Me, then Generate.
          </p>
          {/* Hidden until set up, as earlier they'd invite skipping steps 1 and 2. Only
              LinkedIn and Indeed: the other sites are each company's own hiring
              system, with no job search to link to (#108). */}
          <Reveal open={postingState === 'current'}>
            <div className="welcome-links">
              {JOB_SITES.map(({ name, url, icon }) => (
                <a key={name} className="btn btn-secondary" href={url} target="_blank" rel="noreferrer">
                  <img src={icon} width="18" height="18" alt="" />
                  Find jobs on {name}<span className="welcome-sr"> (opens in a new tab)</span>
                </a>
              ))}
            </div>
          </Reveal>
        </Step>
      </ol>}
    </main>
  )
}

// Shapes of Chrome's own toolbar icons, from Material Icons' "extension" and "push_pin" (https://fonts.google.com/icons) (#460).
function PuzzleIcon() {
  return (
    <svg className="welcome-glyph" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20.5 11H19V7c0-1.1-.9-2-2-2h-4V3.5C13 2.12 11.88 1 10.5 1S8 2.12 8 3.5V5H4c-1.1 0-1.99.9-1.99 2v3.8H3.5c1.49 0 2.7 1.21 2.7 2.7s-1.21 2.7-2.7 2.7H2V20c0 1.1.9 2 2 2h3.8v-1.5c0-1.49 1.21-2.7 2.7-2.7 1.49 0 2.7 1.21 2.7 2.7V22H17c1.1 0 2-.9 2-2v-4h1.5c1.38 0 2.5-1.12 2.5-2.5S21.88 11 20.5 11z" />
    </svg>
  )
}

function PinIcon() {
  return (
    <svg className="welcome-glyph" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M16 9V4h1c.55 0 1-.45 1-1s-.45-1-1-1H7c-.55 0-1 .45-1 1s.45 1 1 1h1v5c0 1.66-1.34 3-3 3v2h5.97v7l1 1 1-1v-7H19v-2c-1.66 0-3-1.34-3-3z" />
    </svg>
  )
}

function Step({ n, state, title, action, headingRef, children }: {
  n: number
  state: StepState
  title: string
  action?: { label: string; ariaLabel?: string; expanded: boolean; onClick: () => void }
  headingRef?: React.Ref<HTMLHeadingElement>
  children: ReactNode
}) {
  return (
    <li className={`welcome-step welcome-step-${state}`} aria-current={state === 'current' ? 'step' : undefined}>
      <span className="welcome-dot" aria-hidden="true">{state === 'done' ? '✓' : n}</span>
      <div className="welcome-step-body">
        <div className="welcome-step-head">
          <h2 ref={headingRef} tabIndex={-1}>
            {title}
            {state === 'done' && <span className="welcome-sr"> (done)</span>}
            {state === 'waiting' && n === 2 && <span className="welcome-sr"> (locked)</span>}
          </h2>
          {action && (
            <button className="auth-link" onClick={action.onClick} aria-label={action.ariaLabel} aria-expanded={action.expanded}>
              {action.label}
            </button>
          )}
        </div>
        {children}
      </div>
    </li>
  )
}

function Grow({ className, children }: { className: string; children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const box = outer.current, content = inner.current
    if (!box || !content) return
    const frame = box.offsetHeight - content.offsetHeight
    let last = box.offsetHeight
    let running: Animation | undefined
    const ro = new ResizeObserver(() => {
      const next = content.offsetHeight + frame
      // A row that animates its own height already moves the card smoothly (#342).
      const selfAnimating = content.getAnimations({ subtree: true }).some((a) => a instanceof CSSTransition && a.transitionProperty === 'grid-template-rows')
      if (next !== last && last > frame && !selfAnimating && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const from = running?.playState === 'running' ? box.getBoundingClientRect().height : last
        running?.cancel()
        running = box.animate([{ height: `${from}px`, overflow: 'clip' }, { height: `${next}px`, overflow: 'clip' }], { duration: 200, easing: 'ease' })
      }
      last = next
    })
    ro.observe(content)
    return () => ro.disconnect()
  }, [])
  return <div ref={outer} className={className}><div ref={inner}>{children}</div></div>
}

// It stays mounted, so a half-filled form keeps its state; shut, it's inert,
// so nothing in it can be clicked, focused or read (#108).
function Reveal({ open, children }: { open: boolean; children: ReactNode }) {
  // React 18's types lack inert, so it's spread in; an empty string turns it on (#108).
  return (
    <div className="welcome-reveal" data-open={open} {...(!open && { inert: '' })}>
      <div>{children}</div>
    </div>
  )
}
