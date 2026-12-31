import { useEffect, useRef, useState, type AnimationEvent, type ReactNode } from 'react'
import { ensureValidSession, recordUse, saveResumeEditToBackend } from '../../lib/auth'
import { GOOGLE_SIGNIN } from '../../lib/config'
import { letterChanged } from '../../lib/edit-share'
import { downloadCoverLetterPdf } from '../../lib/pdf/cover-letter'
import { downloadTailoredResumePdf } from '../../lib/pdf/resume'
import { letterSteps, tailorSteps } from '../../lib/progress-steps'
import { addSkill, addTie, changeSavedResume, openResumeEditor, postingTitleInSummary, restoreBullet, takeOffSkill, undoTie } from '../../lib/resume-edit'
import { saveResumeLook, type ResumeLook } from '../../lib/resume-template'
import { downloadResumeWord, usesDesign } from '../../lib/design'
import { getJobPicks, jobResume, pickedFor, pickForJob, selectResume, sendChanges, sourceResume } from '../../lib/resumes'
import { getCandidateContext, getResumes, getTailoredHistory, MAX_RESUMES, resolveMode, saveCandidateContext, setTieDeclined } from '../../lib/storage'
import { madeForPosting, newestSource } from '../../lib/history'
import { tabAccess, type TabAccess } from '../../lib/tab-access'
import { leftPage, pageKey, runKey } from '../../lib/tab-state'
import AccessCard from '../components/AccessCard'
import OtherTabRuns from '../components/OtherTabRuns'
import RecentJobs, { MadeBefore, useLocalJobs } from '../components/RecentJobs'
import { runStatus, type OtherTabRun } from '../useTabRuns'
import { tailorSummary } from '../../lib/tailor-options'
import DownloadMenu from '../components/DownloadMenu'
import { requirementText, splitGaps, usedNote } from '../components/GapChips'
import LetterGapNotice, { unaddedGaps } from '../components/LetterGapNotice'
import { ChevronIcon, EditIcon, ListCheckIcon, RegenerateIcon } from '../components/icons'
import PageReadNotice from '../components/PageReadNotice'
import PostingCard, { PostingMain, ResultJob } from '../components/PostingCard'
import AppliedRow from '../components/AppliedRow'
import NewsStack from '../components/NewsStack'
import ProgressSteps from '../components/ProgressSteps'
import ReviewAsk from '../components/ReviewAsk'
import ScrapeFailurePanel, { type ShownFailure } from '../components/ScrapeFailure'
import ScoreRing, { matchLabel, scoreRose } from '../components/ScoreRing'
import ChangesCard from '../components/ChangesCard'
import TemplatePicker, { Reveal, useCachedPro, useTemplatesUnlocked } from '../components/TemplatePicker'
import UpgradePrompt from '../components/UpgradePrompt'
import UsingMenu from '../components/UsingMenu'
import { GenerateOffer } from '../components/FirstMonthOffer'
import type { AuthSession, CoverJob, GenerateResponse, JobData, ResumeData, ResumeSource, Settings, ScrapeFailure, ScrapeResponse, TailorJob, TailorResponse, TailoredResume } from '../../types'
import type { Navigate } from '../App'
import { swapScreen } from '../swapScreen'
import { useCheckIn } from '../useCheckIn'
import { LAYOUT_OPEN_KEY } from './ResumePage'

type State = 'idle' | 'loading' | 'done' | 'error'
type InputMode = 'auto' | 'manual'

interface Props {
  tabId: number
  slide: '' | 'left' | 'right'
  pageLoads: number
  moves: number
  otherRuns: OtherTabRun[]
  onNavigate: Navigate
  onStatus: (status: string | null) => void
}

const pasteKeys = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘V' : 'Ctrl+V'

interface ContextExpanderProps {
  contextExpanded: boolean
  setContextExpanded: (fn: (v: boolean) => boolean) => void
  initialContext: string
  setInitialContext: (v: string) => void
}

// An item added from the gap notice but not regenerated yet keeps the note
// open, or its chip is gone and its line hidden. (#397)
const noteAwaitsRegenerate = (gaps: string[] | undefined, note: string) => !!gaps && unaddedGaps(gaps, note).length < gaps.length

function useFocusWhenOpened<T extends HTMLElement>(open: boolean) {
  const ref = useRef<T>(null)
  const mounted = useRef(false)
  useEffect(() => {
    const el = mounted.current && open ? ref.current : null
    mounted.current = true
    if (!el) return
    el.focus({ preventScroll: true })
    // Scrolled once it has grown, or it stops at its closed height, under the sticky actions (#342).
    const t = setTimeout(() => scrollToComposer(el), 240)
    return () => clearTimeout(t)
  }, [open])
  return ref
}

const scrollToComposer = (el: HTMLElement) =>
  el.parentElement?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })

// The account server cuts this plus a result-screen note at 10,000 characters (MAX_SUPPLEMENTAL),
// so a long paste stops here instead of losing its end there (#342).
const ABOUT_YOU_MAX = 8000

function ContextExpander({ contextExpanded, setContextExpanded, initialContext, setInitialContext }: ContextExpanderProps) {
  const inputRef = useFocusWhenOpened<HTMLTextAreaElement>(contextExpanded)
  const preview = initialContext.trim().split('\n')[0]
  return (
    <div className="context-expander">
      <button className="context-toggle" aria-expanded={contextExpanded} aria-controls="about-you" onClick={() => setContextExpanded(v => !v)}>
        <ChevronIcon />
        About you
        {!contextExpanded && preview && <><span className="context-preview">“{preview}”</span><span className="context-edit">Edit</span></>}
      </button>
      <div id="about-you" className={`context-panel${contextExpanded ? ' open' : ''}`} {...(!contextExpanded && { inert: '' })}>
        <div className="context-panel-inner">
          <textarea
            ref={inputRef}
            className="form-input supplemental-input"
            aria-label="About you"
            placeholder={'Facts to use in every letter and resume…\ne.g. "4 years total experience, resume only shows 3" · "Referred by Jane Chen" · "2yr GraphQL from freelance"'}
            maxLength={ABOUT_YOU_MAX}
            value={initialContext}
            onChange={e => setInitialContext(e.target.value)}
          />
          <p className="context-hint">
            Saved automatically. Used in every cover letter and resume you make.
            {initialContext.length > ABOUT_YOU_MAX - 500 && <> {initialContext.length.toLocaleString('en-US')} of {ABOUT_YOU_MAX.toLocaleString('en-US')} characters.</>}
          </p>
        </div>
      </div>
    </div>
  )
}

interface TailorOptionsProps {
  inputMode: InputMode
  manualReady: boolean
  onTailor: () => void
  compact: boolean
  setCompact: (v: boolean) => void
  includeSummary: boolean
  setIncludeSummary: (v: boolean) => void
  design: { yours: boolean; summary: boolean } | null
  onChangeLayout: () => void
  label?: string
}

function TailorOptions({ inputMode, manualReady, onTailor, compact, setCompact, includeSummary, setIncludeSummary, design, onChangeLayout, label = 'Tailor Resume to Job' }: TailorOptionsProps) {
  const yours = !!design?.yours
  return (
    <div className="tailor-section">
      <button className="btn btn-secondary" onClick={onTailor} disabled={inputMode === 'manual' ? !manualReady : false}>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
          <polyline points="10 9 9 9 8 9" />
        </svg>
        {label}
      </button>
      <details className="tailor-details">
      <summary className="tailor-summary">
        Options: {tailorSummary({ compact, includeSummary, yours, designSummary: !!design?.summary })}
        <ChevronIcon />
      </summary>
      <div className="tailor-options">
        {design && (
          <p className="layout-line">
            Layout: {yours ? 'Your design' : 'Cover Me layout'} · <button type="button" className="upload-link" onClick={onChangeLayout}>Change</button>
          </p>
        )}
        {!yours && (
          <label className="compact-toggle">
            <input type="checkbox" checked={compact} onChange={e => setCompact(e.target.checked)} />
            Compact to one page
          </label>
        )}
        {(!yours || design?.summary) && <div className="toggle-row">
          <label className="compact-toggle">
            <input type="checkbox" checked={includeSummary} onChange={e => setIncludeSummary(e.target.checked)} />
            Include summary
          </label>
          <button
            type="button"
            className="tooltip-icon"
            aria-label="Adds a 2-3 sentence professional summary tailored to the role. Turn off if your resume already has one or the role prefers none."
            data-tooltip="Adds a 2-3 sentence professional summary tailored to the role. Turn off if your resume already has one or the role prefers none."
          >?</button>
        </div>}
      </div>
      </details>
    </div>
  )
}

const SHOWN_GAPS = 12

function MissingSkills({ gaps, added, canAdd, onToggle, value, onChange, onUpdate, ownKey, keepsOff, using }: {
  gaps: string[]
  added: string[]
  canAdd: boolean
  onToggle: (skill: string, on: boolean) => void
  value: string
  onChange: (v: string) => void
  onUpdate: (note: string) => void
  ownKey: boolean
  keepsOff: boolean
  using: ReactNode
}) {
  const [picked, setPicked] = useState<string[]>([])
  const [all, setAll] = useState(false)
  const [open, setOpen] = useState(() => value.trim() !== '')
  const inputRef = useFocusWhenOpened<HTMLTextAreaElement>(open)
  // Kept in first-seen order, so a chip doesn't jump when it's added or taken off (#455).
  const order = useRef<string[]>([])
  for (const g of [...gaps, ...added]) if (!order.current.includes(g)) order.current.push(g)
  const chips = order.current.filter((g) => gaps.includes(g) || added.includes(g))
  const on = (g: string) => (canAdd ? added.includes(g) : picked.includes(g))
  const tap = (g: string) => (canAdd ? onToggle(g, !added.includes(g)) : setPicked((p) => (p.includes(g) ? p.filter((x) => x !== g) : [...p, g])))
  const these = picked.length === 1 ? picked[0] : `these ${picked.length}`
  const cost = ownKey ? 'Runs on your own API key.' : 'Uses 1 of your tailors.'
  return (
    <section className={chips.length ? 'result-card missing-skills' : 'missing-skills missing-bare'} id="missing-skills" aria-labelledby={chips.length ? 'missing-head' : undefined}>
      {chips.length > 0 && <>
        <div className="card-head">
          <span className="card-icon card-icon-add" aria-hidden="true"><ListCheckIcon /></span>
          <span className="card-title">
            <h3 id="missing-head">Have you used any of these?</h3>
            <span className="card-sub">The posting asks for them and your resume doesn&apos;t show them.</span>
          </span>
        </div>
        <p className="cc-muted">
          {canAdd
            ? "Tap the ones you've really used. Each goes in your Skills section right away, in the posting's words, and your match updates."
            : "Pick the ones you've really used. Nothing changes until you update your resume."}
        </p>
        <ul className="chips">
          {(all ? chips : chips.slice(0, SHOWN_GAPS)).map((g) => (
            <li key={g}>
              <button type="button" className={on(g) ? 'chip chip-pick chip-picked' : 'chip chip-pick'} aria-pressed={on(g)} onClick={() => tap(g)}>
                <span aria-hidden="true">{on(g) ? '✓' : '+'}</span> {g}
              </button>
            </li>
          ))}
          {!all && chips.length > SHOWN_GAPS && <li><button type="button" className="chip chip-more" onClick={() => setAll(true)}>+{chips.length - SHOWN_GAPS} more</button></li>}
        </ul>
        {canAdd && added.length > 0 && (
          <p className="cc-faint" aria-live="polite">Added to your Skills section. Tap one again to take it off.</p>
        )}
        {!canAdd && <>
          {using}
          <button className="btn btn-primary missing-update" disabled={!picked.length} onClick={() => onUpdate(usedNote(picked, value))}>
            <RegenerateIcon />
            {picked.length ? `Update my resume with ${these}` : 'Pick a skill to add'}
          </button>
          {picked.length > 0 && (
            <p className="cc-faint" aria-live="polite">
              Rewrites your resume with {these} added, in about a minute. Other lines may change{keepsOff ? '; skills you took off stay off' : ''}. {cost}
            </p>
          )}
        </>}
      </>}
      <button className="cc-link" aria-expanded={open} aria-controls="tailor-supplemental" onClick={() => setOpen(v => !v)}>
        {chips.length ? 'Something else? Type it' : 'Missing something? Add it'}
      </button>
      <Reveal shown={open}>
        <div className="composer">
          <textarea
            ref={inputRef}
            id="tailor-supplemental"
            className="composer-input"
            aria-label="Experience to add"
            placeholder={'Add real experience not on your resume\ne.g. "2yr GraphQL from freelance, AWS cert in progress"'}
            value={value}
            onChange={e => onChange(e.target.value)}
          />
          {(canAdd || !chips.length) && using}
          <div className="composer-foot">
            <span className="composer-hint">Rewrites your resume. {cost}</span>
            <button className="btn btn-secondary btn-sm" onClick={() => onUpdate(usedNote(canAdd ? [] : picked, value))}>
              <RegenerateIcon />
              Regenerate
            </button>
          </div>
        </div>
      </Reveal>
    </section>
  )
}

function scrollToGaps() {
  const card = document.getElementById('missing-skills')
  if (!card) return
  card.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  card.querySelector<HTMLButtonElement>('.chip-pick')?.focus({ preventScroll: true })
  card.classList.remove('card-arrived')
  void card.offsetWidth
  card.classList.add('card-arrived')
  card.addEventListener('animationend', () => card.classList.remove('card-arrived'), { once: true })
}

// A run that used the note box's text has adopted it, so the box clears to
// show that. Text typed while it ran is kept. (#171)
function noteAfterRun(current: string, used: string | undefined): string {
  return used && current.trim() === used ? '' : current
}

export default function GeneratePage({ tabId, slide, pageLoads, moves, otherRuns, onNavigate, onStatus }: Props) {
  const pk = pageKey(tabId)
  const ck = runKey('coverJob', tabId)
  const tk = runKey('tailorJob', tabId)
  const [state, setState] = useState<State>('idle')
  const [inputMode, setInputMode] = useState<InputMode>('auto')
  const [paneSlide, setPaneSlide] = useState('')
  const [letter, setLetter] = useState('')
  const [letterGaps, setLetterGaps] = useState<Pick<CoverJob, 'thinResume' | 'gaps' | 'source'>>({})
  const [job, setJob] = useState<JobData | null>(null)
  const [createdAt, setCreatedAt] = useState('')
  const [error, setError] = useState('')
  const [errorCode, setErrorCode] = useState<'RATE_LIMIT' | 'FAIR_USE' | undefined>()
  const [copied, setCopied] = useState(false)
  const [pasteTip, setPasteTip] = useState(false)
  const [access, setAccess] = useState<TabAccess>()
  const [waiting, setWaiting] = useState<'letter' | 'tailor' | null>(null)
  const [nudge, setNudge] = useState(0)
  const jobs = useLocalJobs()

  type TailorState = 'idle' | 'loading' | 'done' | 'error'
  const [tailorState, setTailorState] = useState<TailorState>('idle')
  const [tailorProgress, setTailorProgress] = useState('')
  const [letterProgress, setLetterProgress] = useState('')
  const [tailorError, setTailorError] = useState('')
  const [tailorErrorCode, setTailorErrorCode] = useState<'RATE_LIMIT' | 'FAIR_USE' | undefined>()
  const [tailoredResume, setTailoredResume] = useState<TailoredResume | null>(null)
  const pro = useCachedPro()
  const templatesOpen = useTemplatesUnlocked()
  const [tailoredJob, setTailoredJob] = useState<JobData | null>(null)
  const [tailoredEntryId, setTailoredEntryId] = useState<string | null>(null)
  // The History entry whose ATS ring has filled, so reopening the popup doesn't fill it again (#228).
  const [ringFilledFor, setRingFilledFor] = useState<string | null>(null)
  const [supplemental, setSupplemental] = useState('')
  const [letterSupplemental, setLetterSupplemental] = useState('')
  const [initialContext, setInitialContext] = useState('')
  const [compact, setCompact] = useState(false)
  const [includeSummary, setIncludeSummary] = useState(true)
  const [loadingJob, setLoadingJob] = useState<JobData | null>(null)
  const [scrapeFailure, setScrapeFailure] = useState<ShownFailure | null>(null)
  const [posting, setPosting] = useState<JobData | null | undefined>(undefined)

  const [manualTitle, setManualTitle] = useState('')
  const [manualCompany, setManualCompany] = useState('')
  const [manualDescription, setManualDescription] = useState('')

  const [resumes, setResumes] = useState<ResumeData[] | null>(null)
  const hasResume = resumes && resumes.length > 0
  const [jobPicks, setJobPicks] = useState<Awaited<ReturnType<typeof getJobPicks>>>([])
  const [hasApiKey, setHasApiKey] = useState<boolean | null>(null)
  const [hasSession, setHasSession] = useState<boolean | null>(null)
  const [appMode, setAppMode] = useState<'byok' | 'hosted'>('hosted')

  const [contextExpanded, setContextExpanded] = useState(false)
  const [letterEditing, setLetterEditing] = useState(false)
  const [regenerateExpanded, setRegenerateExpanded] = useState(false)
  // The preview shows the card's job at once, but the steps wait for the page's real read (#342).
  const [reading, setReading] = useState(false)
  // Until the swap lands, the old screen's buttons still take clicks; a second one would start a second run.
  // Starters await it, so a quick failure can't be undone by the update landing late (#342).
  const starting = useRef(false)
  async function startScreen(update: () => void): Promise<boolean> {
    if (starting.current) return false
    starting.current = true
    try { await swapScreen(update) } finally { starting.current = false }
    return true
  }
  const letterNoteRef = useFocusWhenOpened<HTMLTextAreaElement>(regenerateExpanded)
  const [activeResultTab, setActiveResultTab] = useState<'letter' | 'resume'>('letter')
  const [reviewAt, setReviewAt] = useState<'letter' | 'resume' | null>(null)

  const loaded = useRef(false)
  const coverJobId = useRef<string | null>(null)
  const tailorJobId = useRef<string | null>(null)
  const coverDismissedId = useRef<string | null>(null)
  const tailorDismissedId = useRef<string | null>(null)

  useEffect(() => {
    getCandidateContext().then(setInitialContext)
    void getJobPicks().then(setJobPicks)
    Promise.all([chrome.storage.local.get([pk, 'settings', 'session', ck, tk, 'ringFilledFor']), getResumes()]).then(([r, saved]) => {
      setRingFilledFor((r.ringFilledFor as string | undefined) ?? null)
      const storedSettings = r.settings as Settings | undefined
      setResumes(saved)
      setHasApiKey(!!(storedSettings?.apiKey))
      setHasSession(!!(r.session as AuthSession | undefined)?.access_token)
      setAppMode(resolveMode(storedSettings))

      const s = r[pk] as Record<string, unknown> | undefined
      let restoredCoverDone = false
      let restoredTailorDone = false
      if (s) {
        if (s.inputMode) setInputMode(s.inputMode as InputMode)
        // Shown again only while the tab is still on that site or page (a bug report is about one URL) (#150).
        const failure = s.scrapeFailure as ShownFailure | undefined
        if (failure) {
          void chrome.tabs.get(tabId).catch(() => undefined).then((tab) => {
            const same = failure.reason === 'unsupported'
              ? (tab?.url && URL.canParse(tab.url) ? new URL(tab.url).hostname : undefined) === (failure.tabUrl && new URL(failure.tabUrl).hostname)
              : tab?.url === failure.tabUrl
            if (same) setScrapeFailure(failure)
            else if (!s.manualTitle && !s.manualDescription) setInputMode('auto')
          })
        }
        if (s.manualTitle) setManualTitle(s.manualTitle as string)
        if (s.manualCompany) setManualCompany(s.manualCompany as string)
        if (s.manualDescription) setManualDescription(s.manualDescription as string)
        if (typeof s.compact === 'boolean') setCompact(s.compact)
        if (typeof s.includeSummary === 'boolean') setIncludeSummary(s.includeSummary)
        if (s.waiting === 'letter' || s.waiting === 'tailor') setWaiting(s.waiting)
        if (s.activeResultTab) setActiveResultTab(s.activeResultTab as 'letter' | 'resume')
        coverDismissedId.current = (s.coverDismissedId as string) ?? null
        tailorDismissedId.current = (s.tailorDismissedId as string) ?? null
        if (s.state === 'done' && s.letter && s.job && s.createdAt) {
          setLetter(s.letter as string)
          setLetterGaps({ thinResume: s.thinResume as boolean | undefined, gaps: s.gaps as string[] | undefined, source: s.source as ResumeSource | undefined })
          setJob(s.job as JobData)
          setCreatedAt(s.createdAt as string)
          setLetterSupplemental((s.letterSupplemental as string) ?? '')
          setRegenerateExpanded(noteAwaitsRegenerate(s.gaps as string[] | undefined, (s.letterSupplemental as string) ?? ''))
          setState('done')
          restoredCoverDone = true
        }
        if (s.tailorState === 'done' && s.tailoredResume && s.tailoredJob) {
          setTailoredResume(s.tailoredResume as TailoredResume)
          setTailoredJob(s.tailoredJob as JobData)
          setTailoredEntryId((s.tailoredEntryId as string) ?? null)
          setSupplemental((s.supplemental as string) ?? '')
          setTailorState('done')
          restoredTailorDone = true
        }
      }

      const cj = r[ck] as CoverJob | undefined
      if (cj && cj.id !== coverDismissedId.current) {
        coverJobId.current = cj.id
        if (cj.status === 'loading') {
          setLoadingJob(cj.job)
          setLetterProgress(cj.progress ?? '')
          setState('loading')
        } else if (cj.status === 'error') {
          setError(cj.error ?? 'Generation failed.')
          setErrorCode(cj.errorCode)
          setState('error')
        } else if (cj.status === 'done' && !restoredCoverDone) {
          setLetter(cj.letter ?? '')
          setLetterGaps({ thinResume: cj.thinResume, gaps: cj.gaps, source: cj.source })
          setJob(cj.job)
          setCreatedAt(cj.createdAt ?? new Date().toISOString())
          setLetterSupplemental((s?.letterSupplemental as string) ?? '')
          setRegenerateExpanded(noteAwaitsRegenerate(cj.gaps, (s?.letterSupplemental as string) ?? ''))
          setState('done')
          setActiveResultTab('letter')
        }
      }

      const tj = r[tk] as TailorJob | undefined
      if (tj && tj.id !== tailorDismissedId.current) {
        tailorJobId.current = tj.id
        if (tj.status === 'loading') {
          setLoadingJob(tj.job)
          setTailorProgress(tj.progress ?? '')
          setTailorState('loading')
        } else if (tj.status === 'error') {
          setTailorError(tj.error ?? 'Resume tailoring failed.')
          setTailorErrorCode(tj.errorCode)
          setTailorState('error')
        // The page isn't saved while a run is loading, so after closing the popup during Regenerate
        // the saved result is the one before it, under another History entry (#171).
        } else if (tj.status === 'done' && tj.resume && (!restoredTailorDone || (!!tj.entryId && tj.entryId !== s?.tailoredEntryId))) {
          setTailoredResume(tj.resume)
          setTailoredJob(tj.job)
          setTailoredEntryId(tj.entryId ?? null)
          setSupplemental(noteAfterRun((s?.supplemental as string) ?? '', tj.note))
          setTailorState('done')
          setActiveResultTab('resume')
        }
      }

      loaded.current = true
    })
  }, [])

  useEffect(() => {
    function handler(changes: { [key: string]: chrome.storage.StorageChange }, area: string) {
      if (area !== 'local') return
      // The design check finishes in the worker while the popup stays open. (#131)
      if (changes.resume || changes.otherResumes) void getResumes().then(setResumes)
      if (changes[ck]) {
        const cj = changes[ck].newValue as CoverJob | undefined
        if (cj && cj.id !== coverDismissedId.current) {
          coverJobId.current = cj.id
          if (cj.status === 'loading') {
            setLoadingJob(cj.job)
            setLetterProgress(cj.progress ?? '')
            setState('loading')
          } else if (cj.status === 'error') {
            void swapScreen(() => {
              setError(cj.error ?? 'Generation failed.')
              setErrorCode(cj.errorCode)
              setState('error')
            })
          } else if (cj.status === 'done') {
            void swapScreen(() => {
              setLetter(cj.letter ?? '')
              setLetterGaps({ thinResume: cj.thinResume, gaps: cj.gaps, source: cj.source })
              setJob(cj.job)
              setCreatedAt(cj.createdAt ?? new Date().toISOString())
              setState('done')
              setActiveResultTab('letter')
            })
          }
        }
      }
      if (changes[tk]) {
        const tj = changes[tk].newValue as TailorJob | undefined
        if (tj && tj.id !== tailorDismissedId.current) {
          tailorJobId.current = tj.id
          if (tj.status === 'loading') {
            setLoadingJob(tj.job)
            setTailorProgress(tj.progress ?? '')
            setTailorState('loading')
          } else if (tj.status === 'error') {
            void swapScreen(() => {
              setTailorProgress('')
              setTailorError(tj.error ?? 'Resume tailoring failed.')
              setTailorErrorCode(tj.errorCode)
              setTailorState('error')
            })
          } else if (tj.status === 'done' && tj.resume) {
            const resume = tj.resume
            void swapScreen(() => {
              setTailorProgress('')
              setTailoredResume(resume)
              setTailoredJob(tj.job)
              setTailoredEntryId(tj.entryId ?? null)
              setSupplemental((cur) => noteAfterRun(cur, tj.note))
              setTailorState('done')
              setActiveResultTab('resume')
            })
          }
        }
      }
    }
    chrome.storage.onChanged.addListener(handler)
    return () => chrome.storage.onChanged.removeListener(handler)
  }, [])

  useEffect(() => {
    if (!loaded.current) return
    if (state === 'loading' || state === 'error') return
    if (tailorState === 'loading') return
    chrome.storage.local.set({
      [pk]: {
        state, inputMode, scrapeFailure, manualTitle, manualCompany, manualDescription, letter, ...letterGaps, job, createdAt,
        compact, includeSummary,
        tailorState: tailorState === 'done' ? 'done' : 'idle',
        tailoredResume: tailorState === 'done' ? tailoredResume : null,
        tailoredJob: tailorState === 'done' ? tailoredJob : null,
        tailoredEntryId: tailorState === 'done' ? tailoredEntryId : null,
        supplemental,
        letterSupplemental,
        activeResultTab,
        coverDismissedId: coverDismissedId.current,
        tailorDismissedId: tailorDismissedId.current,
        waiting,
      },
    })
  }, [state, inputMode, scrapeFailure, manualTitle, manualCompany, manualDescription, letter, letterGaps, job, createdAt, compact, includeSummary, tailorState, tailoredResume, tailoredJob, tailoredEntryId, supplemental, letterSupplemental, activeResultTab, waiting])

  useEffect(() => setPasteTip(false), [createdAt])

  // History holds what the editor tab saved since this page did: an edit (#118) or a template (#119).
  useEffect(() => {
    if (!tailoredEntryId) return
    getTailoredHistory().then((list) => {
      const entry = list.find((e) => e.id === tailoredEntryId)
      if (entry) setTailoredResume(entry.resume)
    })
  }, [tailoredEntryId])

  // Its own storage key, so it survives "Write another" and applies to every later generation
  // (https://github.com/TheLinc/cover-me/commit/46f809a).
  useEffect(() => {
    if (!loaded.current) return
    saveCandidateContext(initialContext)
  }, [initialContext])

  const markReported = () => setScrapeFailure((f) => f && { ...f, reported: true })

  async function showScrapeFailure(failure: ScrapeFailure, flow: ShownFailure['flow']) {
    const tab = await chrome.tabs.get(tabId).catch(() => undefined)
    setScrapeFailure({ ...failure, flow, tabId: tab?.id, tabUrl: tab?.url })
    setInputMode(failure.reason === 'unsupported' ? 'manual' : 'auto')
  }

  function mayRead(flow: 'letter' | 'tailor'): boolean {
    if (access !== 'ask') return true
    setWaiting(flow)
    setNudge((n) => n + 1)
    return false
  }

  async function generate() {
    if (!mayRead('letter')) return
    if (!await startScreen(() => {
      setScrapeFailure(null)
      setState('loading')
      setLetterProgress('')
      setLoadingJob(posting ?? null)
      setReading(true)
      setError('')
      setErrorCode(undefined)
    })) return
    const jobId = crypto.randomUUID()
    coverJobId.current = jobId
    let scrapedJob: JobData
    try {
      const scrape = (await chrome.runtime.sendMessage({ type: 'SCRAPE_TAB', tabId })) as ScrapeResponse
      if (coverDismissedId.current === jobId) return
      setReading(false)
      if (!scrape.success && scrape.failure) { await showScrapeFailure(scrape.failure, 'letter'); setState('idle'); return }
      if (!scrape.success) { setError(scrape.error); setState('error'); return }
      scrapedJob = scrape.job
      setLoadingJob(scrapedJob)
      setPosting(scrapedJob)
    } catch (err) {
      setReading(false)
      if (coverDismissedId.current === jobId) return
      setError(err instanceof Error ? err.message : 'Could not read this page.')
      setState('error')
      return
    }
    try {
      await chrome.runtime.sendMessage({ type: 'GENERATE_FROM_MANUAL', tabId, jobId, job: scrapedJob, resumeId: startResume?.id }) as GenerateResponse
    } catch (err) {
      if (coverJobId.current === jobId && coverDismissedId.current !== jobId) {
        setError(err instanceof Error ? err.message : 'Something went wrong')
        setState('error')
      }
    }
  }

  async function generateManual() {
    const jobData: JobData = {
      title: manualTitle.trim(),
      company: manualCompany.trim() || 'Unknown Company',
      description: manualDescription.trim(),
      url: '',
    }
    if (!await startScreen(() => {
      setScrapeFailure(null)
      setState('loading')
      setLetterProgress('')
      setLoadingJob(jobData)
      setError('')
      setErrorCode(undefined)
    })) return
    const jobId = crypto.randomUUID()
    coverJobId.current = jobId
    try {
      await chrome.runtime.sendMessage({ type: 'GENERATE_FROM_MANUAL', tabId, jobId, job: jobData, resumeId: startResume?.id }) as GenerateResponse
    } catch (err) {
      if (coverJobId.current === jobId && coverDismissedId.current !== jobId) {
        setError(err instanceof Error ? err.message : 'Something went wrong')
        setState('error')
      }
    }
  }

  useEffect(() => setReviewAt(null), [state, tailorState])

  async function askAfterUse(at: 'letter' | 'resume', used: JobData | null) {
    if (used) await checkIn.ask(used)
    // An error on either side includes having just hit the allowance: no rating card then (#266).
    if (state === 'error' || tailorState === 'error') return
    setReviewAt(at)
  }

  async function recordLetterUse(action: 'copy' | 'pdf') {
    const run = (await chrome.storage.local.get(ck))[ck] as CoverJob | undefined
    await recordUse('letter', action, letterChanged(run, createdAt, letter))
  }

  async function copy() {
    await navigator.clipboard.writeText(letter)
    setCopied(true)
    setPasteTip(true)
    setTimeout(() => setCopied(false), 2000)
    void recordLetterUse('copy')
    void askAfterUse('letter', job)
  }

  function downloadPdf() {
    if (!job) return
    downloadCoverLetterPdf(letter, job, createdAt)
    void recordLetterUse('pdf')
    void askAfterUse('letter', job)
  }

  function downloadResumePdf() {
    if (!tailoredResume || !tailoredJob) return
    downloadTailoredResumePdf(tailoredResume, tailoredJob.title)
    void recordUse('resume', 'pdf')
    void askAfterUse('resume', tailoredJob)
  }

  async function pickLook(look: ResumeLook) {
    if (!tailoredResume || !tailoredEntryId) return
    void saveResumeLook(look, tailoredResume.source)
    await updateResume((r) => ({ ...r, ...look }))
  }

  async function changeTie(tie: NonNullable<TailoredResume['toolTies']>[number], keep: boolean) {
    await setTieDeclined(tie, !keep)
    await updateResume((r) => (keep ? addTie(r, tie) : undoTie(r, tie)))
  }

  async function updateResume(change: (r: TailoredResume) => TailoredResume) {
    if (!tailoredResume) return
    const next = await changeSavedResume(tailoredEntryId, tailoredResume, change)
    setTailoredResume(next)
    const session = tailoredEntryId && pro ? await ensureValidSession() : null
    if (session) await saveResumeEditToBackend(session.access_token, tailoredEntryId!, next).catch(() => {})
  }

  async function downloadResumeDocx() {
    if (!tailoredResume || !tailoredJob) return
    await downloadResumeWord(tailoredResume, tailoredJob.title)
    void recordUse('resume', 'word')
    void askAfterUse('resume', tailoredJob)
  }

  function addToLetterNote(line: string) {
    setLetterSupplemental((cur) => (cur.trim() ? `${cur.trimEnd()}\n${line} ` : `${line} `))
    const wasOpen = regenerateExpanded
    setRegenerateExpanded(true)
    setTimeout(() => {
      const el = letterNoteRef.current
      if (!el) return
      el.focus({ preventScroll: true })
      el.setSelectionRange(el.value.length, el.value.length)
      if (wasOpen) scrollToComposer(el)
    })
  }

  async function regenerateLetter() {
    if (!job) return
    if (!await startScreen(() => {
      setState('loading')
      setLetterProgress('')
      setLoadingJob(job)
      setError('')
      setErrorCode(undefined)
      setRegenerateExpanded(false)
    })) return
    const jobId = crypto.randomUUID()
    coverJobId.current = jobId
    try {
      await chrome.runtime.sendMessage({
        type: 'GENERATE_FROM_MANUAL',
        tabId,
        jobId,
        job,
        supplemental: letterSupplemental.trim() || undefined,
        resumeId: resumeFor(job, letterGaps.source)?.id,
      }) as GenerateResponse
    } catch (err) {
      if (coverJobId.current === jobId && coverDismissedId.current !== jobId) {
        setError(err instanceof Error ? err.message : 'Something went wrong')
        setState('error')
      }
    }
  }

  function cancelLetter() {
    if (coverJobId.current) {
      coverDismissedId.current = coverJobId.current
      void chrome.runtime.sendMessage({ type: 'CANCEL_RUN', jobId: coverJobId.current })
    }
    setReading(false)
    // A cancelled regenerate returns to the letter it would have replaced. (#19)
    void swapScreen(() => {
      setRegenerateExpanded(noteAwaitsRegenerate(letterGaps.gaps, letterSupplemental))
      setState(letter && job ? 'done' : 'idle')
      setLoadingJob(null)
    })
  }

  function pasteJob() {
    setPaneSlide(' slide-right')
    setInputMode('manual')
  }

  function endSlide(e: AnimationEvent<HTMLDivElement>) {
    if (e.target === e.currentTarget) setPaneSlide('')
  }

  async function tailor() {
    if (!mayRead('tailor')) return
    if (!await startScreen(() => {
      setScrapeFailure(null)
      setTailorState('loading')
      setTailorProgress('')
      setLoadingJob(posting ?? null)
      setReading(true)
      setTailorError('')
    })) return
    const jobId = crypto.randomUUID()
    tailorJobId.current = jobId
    let scrapedJob: JobData
    try {
      const scrape = (await chrome.runtime.sendMessage({ type: 'SCRAPE_TAB', tabId })) as ScrapeResponse
      if (tailorDismissedId.current === jobId) return
      setReading(false)
      if (!scrape.success && scrape.failure) { await showScrapeFailure(scrape.failure, 'tailor'); setTailorState('idle'); return }
      if (!scrape.success) { setTailorError(scrape.error); setTailorState('error'); return }
      scrapedJob = scrape.job
      setLoadingJob(scrapedJob)
      setPosting(scrapedJob)
    } catch (err) {
      setReading(false)
      if (tailorDismissedId.current === jobId) return
      setTailorError(err instanceof Error ? err.message : 'Could not read this page.')
      setTailorState('error')
      return
    }
    try {
      await chrome.runtime.sendMessage({ type: 'TAILOR_FROM_MANUAL', tabId, jobId, job: scrapedJob, compact, includeSummary, resumeId: startResume?.id }) as TailorResponse
    } catch (err) {
      if (tailorJobId.current === jobId && tailorDismissedId.current !== jobId) {
        setTailorError(err instanceof Error ? err.message : 'Something went wrong')
        setTailorState('error')
      }
    }
  }

  async function tailorManual() {
    const jobData: JobData = {
      title: manualTitle.trim(),
      company: manualCompany.trim() || 'Unknown Company',
      description: manualDescription.trim(),
      url: '',
    }
    if (!await startScreen(() => {
      setScrapeFailure(null)
      setTailorState('loading')
      setTailorProgress('')
      setLoadingJob(jobData)
      setTailorError('')
    })) return
    const jobId = crypto.randomUUID()
    tailorJobId.current = jobId
    try {
      await chrome.runtime.sendMessage({
        type: 'TAILOR_FROM_MANUAL',
        tabId,
        jobId,
        job: jobData,
        compact,
        includeSummary,
        resumeId: startResume?.id,
      }) as TailorResponse
    } catch (err) {
      if (tailorJobId.current === jobId && tailorDismissedId.current !== jobId) {
        setTailorError(err instanceof Error ? err.message : 'Something went wrong')
        setTailorState('error')
      }
    }
  }

  // The error is stored in coverJob and restored on every open, so leaving it clears that too,
  // or a user who just paid stays on the limit warning (https://github.com/TheLinc/cover-me/commit/4db12bd).
  function dismissLetterError() {
    setState(letter && job ? 'done' : 'idle')
    chrome.storage.local.remove(ck)
  }

  const upgradePrompt = <UpgradePrompt />

  function resetTailor() {
    setTailorState('idle')
    setTailorErrorCode(undefined)
    setTailoredResume(null)
    setTailoredJob(null)
    setSupplemental('')
    tailorJobId.current = null
    chrome.storage.local.remove(tk)
  }

  function cancelTailor() {
    if (tailorJobId.current) {
      tailorDismissedId.current = tailorJobId.current
      void chrome.runtime.sendMessage({ type: 'CANCEL_RUN', jobId: tailorJobId.current })
    }
    setReading(false)
    void swapScreen(() => {
      setTailorState('idle')
      setLoadingJob(null)
    })
  }

  async function regenerate(note = supplemental) {
    if (!tailoredJob) return
    const previous = tailoredResume
    const resumeId = resumeFor(tailoredJob, previous?.source)?.id
    if (!await startScreen(() => {
      setTailorState('loading')
      setTailorProgress('')
      setLoadingJob(tailoredJob)
      setTailoredResume(null)
      setTailorError('')
    })) return
    const jobId = crypto.randomUUID()
    tailorJobId.current = jobId
    try {
      await chrome.runtime.sendMessage({
        type: 'TAILOR_FROM_MANUAL',
        tabId,
        jobId,
        job: tailoredJob,
        compact,
        includeSummary,
        supplemental: note.trim() || undefined,
        previous: previous ?? undefined,
        resumeId,
      }) as TailorResponse
    } catch (err) {
      if (tailorJobId.current === jobId && tailorDismissedId.current !== jobId) {
        setTailorError(err instanceof Error ? err.message : 'Something went wrong')
        setTailorState('error')
      }
    }
  }

  function resetToNew() {
    setState('idle')
    setInputMode('auto')
    setScrapeFailure(null)
    setLetter('')
    setLetterGaps({})
    setJob(null)
    setCreatedAt('')
    setManualTitle('')
    setManualCompany('')
    setManualDescription('')
    setLetterSupplemental('')
    setLetterEditing(false)
    setRegenerateExpanded(false)
    coverJobId.current = null
    chrome.storage.local.remove(ck)
  }

  function resetAll() {
    setState('idle')
    setInputMode('auto')
    setScrapeFailure(null)
    setLetter('')
    setLetterGaps({})
    setJob(null)
    setCreatedAt('')
    setManualTitle('')
    setManualCompany('')
    setManualDescription('')
    setLetterSupplemental('')
    setLetterEditing(false)
    setRegenerateExpanded(false)
    coverJobId.current = null
    chrome.storage.local.remove(ck)
    setTailorState('idle')
    setTailoredResume(null)
    setTailoredJob(null)
    setSupplemental('')
    tailorJobId.current = null
    chrome.storage.local.remove(tk)
  }

  const madeBefore = madeForPosting(jobs, posting)
  const resumeFor = (j: JobData | null, source?: ResumeSource) =>
    jobResume(resumes ?? [], source, pickedFor(jobPicks, j))
  const startResume = inputMode === 'auto' && madeBefore ? resumeFor(posting ?? null, newestSource(madeBefore)) : resumes?.[0]
  const using = (value: ResumeData | undefined, onPick: (r: ResumeData) => void) =>
    resumes && value && <UsingMenu resumes={resumes} value={value} onPick={onPick} onManage={() => onNavigate('resume')} />
  const pickFor = (j: JobData | null) => (r: ResumeData) => { if (j) void pickForJob(j, r).then(setJobPicks) }
  const usingStart = using(startResume, inputMode === 'auto' && madeBefore ? pickFor(posting ?? null) : (r) => void selectResume(r).then(sendChanges))
  // With one resume there's nothing to choose, unless it isn't the one this job was made from (#650).
  const usingRedo = (j: JobData | null, source?: ResumeSource) => {
    const value = resumeFor(j, source)
    return (resumes?.length ?? 0) > 1 || (source?.resumeId && value !== sourceResume(resumes ?? [], source)) ? using(value, pickFor(j)) : null
  }

  const designOption = startResume?.design ? { yours: usesDesign(startResume), summary: !!startResume.design.check?.summary } : null
  // The Resume tab shows the selected resume's template, so a job's own resume is selected first (#650).
  async function changeLayout() {
    if (startResume && startResume !== resumes?.[0]) await selectResume(startResume).then(() => void sendChanges())
    await chrome.storage.local.set({ [LAYOUT_OPEN_KEY]: 'once' })
    onNavigate('resume')
  }
  const manualReady = manualTitle.trim().length > 0 && manualDescription.trim().length > 0
  const isReady = appMode === 'hosted' ? hasSession === true : hasApiKey === true
  const setupComplete = hasResume === true && isReady
  const setupLoaded = hasResume !== null && hasApiKey !== null && hasSession !== null
  const showStart = setupLoaded && setupComplete && state === 'idle' && tailorState === 'idle' && inputMode === 'auto' && !scrapeFailure

  // A page load can start a read while one is still out; only the newest one shows (#522).
  const reads = useRef(0)
  // LinkedIn changes the address before it draws the job picked in its list,
  // so a read after a page change tries again for a few seconds (#522).
  async function readTab(retry = false) {
    const read = ++reads.current
    for (const wait of retry ? [0, 500, 1000, 2000] : [0]) {
      if (wait) await new Promise((r) => setTimeout(r, wait))
      if (read !== reads.current) return
      const now = await tabAccess(tabId)
      if (read !== reads.current) return
      setAccess(now)
      if (now !== 'read') return setPosting(null)
      const found = await chrome.runtime.sendMessage({ type: 'PREVIEW_TAB', tabId }).catch(() => null) as JobData | null
      if (read !== reads.current) return
      if (found) return setPosting(found)
    }
    setPosting(null)
  }

  // An ad iframe reloading counts as a page load but brings no new address, so only
  // a new address clears the card before the re-read (#522).
  const cardMoves = useRef(moves)
  useEffect(() => {
    if (!showStart) return
    if (pageLoads === 0 || moves !== cardMoves.current) setPosting(undefined)
    cardMoves.current = moves
    void readTab(pageLoads > 0)
  }, [showStart, pageLoads, moves])

  // Without access Chrome sends no address, so an iframe navigating looks like a new page and drops it too:
  // pressing Generate again beats a letter for the wrong page (#522).
  useEffect(() => {
    const left = (id: number, change: chrome.tabs.TabChangeInfo) => { if (id === tabId && leftPage(change)) setWaiting(null) }
    chrome.tabs.onUpdated.addListener(left)
    return () => chrome.tabs.onUpdated.removeListener(left)
  }, [tabId])

  // An icon click on this tab makes it readable without a press in the panel (#522).
  useEffect(() => {
    const clicked = (message: { type?: string; tabId?: number }) => { if (message?.type === 'TAB_READABLE' && message.tabId === tabId) void readTab() }
    chrome.runtime.onMessage.addListener(clicked)
    return () => chrome.runtime.onMessage.removeListener(clicked)
  }, [tabId])

  useEffect(() => {
    if (access !== 'read' || !waiting) return
    setWaiting(null)
    void (waiting === 'letter' ? generate() : tailor())
  }, [access, waiting])
  const tryAnyway = posting === null && access === 'read' ? 'Try anyway: ' : ''

  const running = state === 'loading' || tailorState === 'loading'
  const pageJob = showStart ? posting : running ? undefined : (state === 'done' && job) || (tailorState === 'done' && tailoredJob) || undefined
  const bothDone = state === 'done' && tailorState === 'done'
  const checkIn = useCheckIn(pageJob)
  const resultShown = !running && (state === 'done' || tailorState === 'done')
  const askingApplied = checkIn.question?.kind === 'applied'
  useEffect(() => { if (askingApplied && (running || (!resultShown && checkIn.said))) checkIn.close() }, [running, resultShown])
  // A good score is the moment to ask, so the card goes right under it. (#266)
  const reviewUnderScore = !!tailoredResume && (scoreRose(tailoredResume.atsScore, tailoredResume.atsScoreBefore) || (tailoredResume.atsScore ?? 0) >= 80)
  const postingTitle = tailorState === 'done' && tailoredResume && tailoredJob ? postingTitleInSummary(tailoredResume, tailoredJob.title) : undefined
  const gaps = splitGaps(tailoredResume?.atsGaps ?? [], tailoredResume?.atsRequirements)
  const firstYears = gaps.requirements.findIndex((r) => requirementText(r).years)

  const status = !setupComplete ? ''
    : waiting ? 'Waiting for access…'
    : (state === 'loading' || tailorState === 'loading') && !(loadingJob && !reading) ? 'Reading the posting…'
    : runStatus(state, tailorState)

  useEffect(() => {
    onStatus(setupLoaded ? status : null)
    return () => onStatus(null)
  }, [setupLoaded, status])

  return (
    <div className={`page${slide ? ` slide-${slide}` : ''}`}>
      <OtherTabRuns runs={otherRuns} />

      {/* After setup, so a new user's first screen stays the checklist. (#242) */}
      {setupLoaded && setupComplete && <NewsStack hosted={appMode === 'hosted'} resumeCount={resumes?.length ?? 0} checkIn={checkIn} asksHere={!askingApplied || (!resultShown && !running)} onAddResume={() => onNavigate('resume')} />}

      {!setupLoaded && null}

      {setupLoaded && !setupComplete && (
        <div className="setup-checklist">
          <div className="page-header">
            <h1 className="page-title">Quick setup</h1>
            <p className="page-subtitle">Complete these two steps before generating your first letter.</p>
          </div>

          <button
            className={`setup-step${hasResume ? ' done' : ''}`}
            onClick={() => !hasResume && onNavigate('resume')}
          >
            <div className="setup-step-icon">
              {hasResume ? (
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              ) : (
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
                  <polyline points="17 8 12 3 7 8" />
                  <line x1="12" y1="3" x2="12" y2="15" />
                </svg>
              )}
            </div>
            <div className="setup-step-text">
              <div className="setup-step-title">Upload your resume</div>
              <div className="setup-step-hint">PDF or DOCX — used to tailor every letter</div>
            </div>
            {!hasResume && (
              <svg className="setup-step-arrow" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            )}
          </button>

          <button
            className={`setup-step${isReady ? ' done' : ''}`}
            onClick={() => !isReady && onNavigate('settings')}
          >
            <div className="setup-step-icon">
              {isReady ? (
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              ) : (
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  {appMode === 'hosted'
                    ? <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0116 0" /></>
                    : <><circle cx="7.5" cy="15.5" r="4.5" /><path d="M10.7 12.3L21 2M17 6l3 3M14.5 8.5l2.5 2.5" /></>}
                </svg>
              )}
            </div>
            <div className="setup-step-text">
              {appMode === 'hosted' ? (
                <>
                  <div className="setup-step-title">Sign in to Cover Me</div>
                  <div className="setup-step-hint">{GOOGLE_SIGNIN ? 'Continue with Google, free: 10 to start, then 5 a week' : 'Free account — 10 to start, then 5 a week'}</div>
                </>
              ) : (
                <>
                  <div className="setup-step-title">Add your API key</div>
                  <div className="setup-step-hint">Claude or OpenAI — stays on your device</div>
                </>
              )}
            </div>
            {!isReady && (
              <svg className="setup-step-arrow" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            )}
          </button>
        </div>
      )}

      {setupLoaded && setupComplete && (
        <>
          {(state === 'loading' || tailorState === 'loading') && (
            <div className="loading">
              <ProgressSteps
                steps={state === 'loading' ? letterSteps(letterProgress, !!loadingJob && !reading) : tailorSteps(tailorProgress, !!loadingJob && !reading, includeSummary && !(designOption?.yours && !designOption.summary))}
              />
              {loadingJob && (
                <div className="loading-job-preview">
                  <PostingMain job={loadingJob} />
                  <p className="loading-job-snippet">{loadingJob.description.slice(0, 160).trim()}…</p>
                </div>
              )}
              <button className="btn btn-ghost loading-cancel"
                onClick={state === 'loading' ? cancelLetter : cancelTailor}>
                Cancel
              </button>
              <p className="generate-hint">Cancel stops it and nothing is saved, but it still counts as a generation.</p>
            </div>
          )}

          {state !== 'loading' && tailorState !== 'loading' && (
            <>
              {state === 'idle' && tailorState === 'idle' && inputMode === 'auto' && scrapeFailure && (
                <ScrapeFailurePanel
                  failure={scrapeFailure}
                  onReported={markReported}
                  onPaste={pasteJob}
                  onRetry={scrapeFailure.flow === 'letter' ? generate : tailor}
                />
              )}

              {showStart && (
                <div className={`generate-cta${paneSlide}`} onAnimationEnd={endSlide}>
                  {resumes!.length > MAX_RESUMES && (
                    <div className="page-read-notice">
                      <p className="page-read-notice-title">You have {resumes!.length} resumes</p>
                      <p>You can keep {MAX_RESUMES}. Nothing is removed until you choose.</p>
                      <div className="page-read-notice-actions">
                        <button className="btn btn-primary btn-sm" onClick={() => onNavigate('resume')}>Choose which to keep</button>
                      </div>
                    </div>
                  )}
                  {access === 'ask'
                    ? <AccessCard waiting={waiting} nudge={nudge} onPaste={() => { setWaiting(null); pasteJob() }} />
                    : <PostingCard posting={posting} onPaste={pasteJob} />}
                  {madeBefore && <MadeBefore group={madeBefore} onOpen={(key) => onNavigate('history', key)} />}
                  <ContextExpander
                    contextExpanded={contextExpanded}
                    setContextExpanded={setContextExpanded}
                    initialContext={initialContext}
                    setInitialContext={setInitialContext}
                  />
                  {usingStart}
                  <button className="btn btn-primary" onClick={generate}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                    </svg>
                    {tryAnyway}Generate Cover Letter
                  </button>
                  <TailorOptions
                    label={tryAnyway ? 'Try anyway: Tailor Resume' : undefined}
                    inputMode={inputMode}
                    manualReady={manualReady}
                    onTailor={tailor}
                    compact={compact}
                    setCompact={setCompact}
                    includeSummary={includeSummary}
                    setIncludeSummary={setIncludeSummary}
                    design={designOption}
                    onChangeLayout={() => void changeLayout()}
                  />
                  <GenerateOffer hosted={appMode === 'hosted'} />
                  <RecentJobs groups={jobs} onOpen={(key) => onNavigate('history', key)} />
                </div>
              )}

              {state === 'idle' && tailorState === 'idle' && inputMode === 'manual' && (
                <div className={`manual-form${paneSlide}`} onAnimationEnd={endSlide}>
                  <button className="manual-back" onClick={() => { setPaneSlide(' slide-left'); setInputMode('auto'); setScrapeFailure(null) }}>
                    ← Auto-detect
                  </button>
                  {scrapeFailure && scrapeFailure.reason !== 'not_web' && (
                    <ScrapeFailurePanel failure={scrapeFailure} onReported={markReported} />
                  )}
                  <div className="form-group">
                    <label className="form-label">Job Title *</label>
                    <input
                      className="form-input"
                      type="text"
                      placeholder="e.g. Senior Software Engineer"
                      value={manualTitle}
                      onChange={e => setManualTitle(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Company Name</label>
                    <input
                      className="form-input"
                      type="text"
                      placeholder="e.g. Acme Corp (optional)"
                      value={manualCompany}
                      onChange={e => setManualCompany(e.target.value)}
                    />
                  </div>
                  <div className="form-group manual-description-group">
                    <label className="form-label">Job Description *</label>
                    <textarea
                      className="form-input manual-description"
                      placeholder="Paste the full job description here…"
                      value={manualDescription}
                      onChange={e => setManualDescription(e.target.value)}
                    />
                  </div>
                  <ContextExpander
                    contextExpanded={contextExpanded}
                    setContextExpanded={setContextExpanded}
                    initialContext={initialContext}
                    setInitialContext={setInitialContext}
                  />
                  {usingStart}
                  <button className="btn btn-primary manual-submit" onClick={generateManual} disabled={!manualReady}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                    </svg>
                    Generate Cover Letter
                  </button>
                  <div className="manual-tailor">
                    <TailorOptions
                      inputMode={inputMode}
                      manualReady={manualReady}
                      onTailor={tailorManual}
                      compact={compact}
                      setCompact={setCompact}
                      includeSummary={includeSummary}
                      setIncludeSummary={setIncludeSummary}
                      design={designOption}
                      onChangeLayout={() => void changeLayout()}
                    />
                  </div>
                </div>
              )}

              {state === 'error' && (
                <div className="letter-container">
                  <div className={errorCode ? 'warning-box' : 'error-box'}>
                    {error}
                  </div>
                  {errorCode === 'RATE_LIMIT' && upgradePrompt}
                  <button className="btn btn-secondary" onClick={dismissLetterError}>
                    {errorCode || letter || tailorState === 'done' ? 'Back' : 'Try Again'}
                  </button>
                </div>
              )}

              {tailorState === 'error' && (
                <div className="letter-container">
                  <div className={tailorErrorCode ? 'warning-box' : 'error-box'}>{tailorError}</div>
                  {tailorErrorCode === 'RATE_LIMIT' && upgradePrompt}
                  <button className="btn btn-secondary" onClick={resetTailor}>
                    {tailorErrorCode || state === 'done' ? 'Back' : 'Try Again'}
                  </button>
                </div>
              )}

              {bothDone && (
                <div className="result-tabs">
                  <button
                    className={`result-tab${activeResultTab === 'letter' ? ' active' : ''}`}
                    onClick={() => setActiveResultTab('letter')}
                  >
                    Cover Letter
                  </button>
                  <button
                    className={`result-tab${activeResultTab === 'resume' ? ' active' : ''}`}
                    onClick={() => setActiveResultTab('resume')}
                  >
                    Tailored Resume
                  </button>
                </div>
              )}

              {state === 'done' && (!bothDone || activeResultTab === 'letter') && (
                <div className="letter-container">
                  <div className="letter-header-row">
                    {job && <ResultJob job={job} />}
                    <button
                      className={`letter-edit-btn${letterEditing ? ' active' : ''}`}
                      onClick={() => { if (!letterEditing) void recordUse('letter', 'edit'); setLetterEditing(v => !v) }}
                    >
                      {letterEditing ? 'Done' : 'Edit'}
                    </button>
                  </div>
                  <div className="letter-box">
                    {letterEditing ? (
                      <textarea
                        className="letter-textarea"
                        value={letter}
                        onChange={e => setLetter(e.target.value)}
                        spellCheck={false}
                      />
                    ) : (
                      <p className="letter-text">{letter}</p>
                    )}
                  </div>
                  <LetterGapNotice gaps={letterGaps.gaps ?? []} thinResume={!!letterGaps.thinResume} note={letterSupplemental} onAdd={addToLetterNote} onOpenResume={() => onNavigate('resume')} />
                  <div className="regen-expander">
                    <button
                      className="regen-toggle"
                      aria-expanded={regenerateExpanded}
                      onClick={() => setRegenerateExpanded(v => !v)}
                    >
                      <svg
                        width="11" height="11" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
                        className={regenerateExpanded ? 'chevron open' : 'chevron'}
                      >
                        <polyline points="6 9 12 15 18 9" />
                      </svg>
                      Anything to add?
                      {!regenerateExpanded && letterSupplemental.trim() && <><span className="context-preview">“{letterSupplemental.trim().split('\n')[0]}”</span><span className="context-edit">Edit</span></>}
                    </button>
                    <Reveal shown={regenerateExpanded}>
                      <div className="composer">
                        <textarea
                          ref={letterNoteRef}
                          className="composer-input"
                          aria-label="Anything to add"
                          placeholder={'Experience your resume leaves out, or what to change (optional)\ne.g. "Referred by Jane Chen" · "emphasize leadership" · "Open to relocating"'}
                          value={letterSupplemental}
                          onChange={e => setLetterSupplemental(e.target.value)}
                        />
                        {usingRedo(job, letterGaps.source)}
                        <div className="composer-foot">
                          <button className="btn btn-secondary btn-sm" onClick={regenerateLetter}>
                            <RegenerateIcon />
                            Regenerate
                          </button>
                        </div>
                      </div>
                    </Reveal>
                  </div>
                  <Reveal shown={pasteTip}>
                    <p className="paste-tip">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 11l3 3L22 4" /></svg>
                      <span>Click the cover letter box on the page and press <kbd>{pasteKeys}</kbd>. This panel stays open.</span>
                    </p>
                  </Reveal>
                  <div className="result-bar">
                    <AppliedRow checkIn={checkIn} />
                    <div className="letter-actions">
                      <button className="btn btn-primary" onClick={copy}>
                        {copied ? (
                          <>
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                            Copied!
                          </>
                        ) : (
                          <>
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                              <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                              <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
                            </svg>
                            Copy
                          </>
                        )}
                      </button>
                      <button className="btn btn-secondary btn-compact" onClick={downloadPdf}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
                          <polyline points="7 10 12 15 17 10" />
                          <line x1="12" y1="15" x2="12" y2="3" />
                        </svg>
                        PDF
                      </button>
                      <button className="btn btn-ghost" onClick={bothDone ? resetAll : resetToNew}>
                        {bothDone ? 'Next job' : 'Write another'}
                      </button>
                    </div>
                  </div>
                  {/* Under the row, so "Copied!" stays in view on a long letter. (#266) */}
                  {!askingApplied && reviewAt === 'letter' && <ReviewAsk onClose={() => setReviewAt(null)} />}
                </div>
              )}

              {tailorState === 'done' && tailoredResume && (!bothDone || activeResultTab === 'resume') && (
                <div className="letter-container">
                  {tailoredJob && <ResultJob job={tailoredJob} />}
                  {(typeof tailoredResume.atsScore === 'number' || (tailoredResume.atsGaps?.length ?? 0) > 0) && (
                    <div className="result-card ats-result">
                      {typeof tailoredResume.atsScore === 'number' && (
                        <div className="ats-score">
                          <ScoreRing
                            score={tailoredResume.atsScore}
                            from={tailoredResume.atsScoreBefore}
                            grow={!!tailoredEntryId && tailoredEntryId !== ringFilledFor}
                            onGrow={() => {
                              setRingFilledFor(tailoredEntryId)
                              void chrome.storage.local.set({ ringFilledFor: tailoredEntryId })
                            }}
                            size={72}
                            label={false}
                          />
                          <div className="ats-detail">
                            <p className="ats-verdict"><span className={`ats-level ats-level-${matchLabel(tailoredResume.atsScore).split(' ')[0].toLowerCase()}`}>{matchLabel(tailoredResume.atsScore)}</span>: {tailoredResume.atsScore} out of 100</p>
                            {typeof tailoredResume.atsScoreBefore === 'number' && tailoredResume.atsScoreBefore < tailoredResume.atsScore && (
                              <p className="ats-up">Up from {tailoredResume.atsScoreBefore} on your original resume.</p>
                            )}
                            <p className="cc-faint">Based on the skills and terms in the posting.</p>
                            {tailoredResume.editedAt && <p className="ats-edited">Scored before your edits</p>}
                          </div>
                        </div>
                      )}
                      {gaps.requirements.map((r, i) => {
                        const t = requirementText(r)
                        return (
                          <div key={r} className="ats-know">
                            <span className="ats-know-mark" aria-hidden="true">!</span>
                            <div>
                              <p><b>{t.asks}</b>{t.shows && ` ${t.shows}`}</p>
                              {/* Sourced in docs/quality/resumes.md R3 (#455). */}
                              {i === firstYears && <p className="cc-faint">Some employers still interview people short on years. Your cover letter can make the case.</p>}
                            </div>
                          </div>
                        )
                      })}
                      {gaps.keywords.length > 0 && (
                        <button type="button" className="ats-jump" onClick={scrollToGaps}>
                          <span>{gaps.keywords.length === 1 ? 'Used the one missing skill?' : `Used any of the ${gaps.keywords.length} missing skills?`}</span>
                          <span aria-hidden="true">↓</span>
                        </button>
                      )}
                    </div>
                  )}
                  {!askingApplied && reviewAt === 'resume' && reviewUnderScore && <ReviewAsk onClose={() => setReviewAt(null)} />}
                  <ChangesCard
                    resume={tailoredResume}
                    postingTitle={postingTitle}
                    onRestore={(b) => void updateResume((r) => restoreBullet(r, b))}
                    onTie={(t, keep) => void changeTie(t, keep)}
                  />
                  <MissingSkills
                    gaps={gaps.keywords}
                    added={(tailoredResume.addedSkills ?? []).map((a) => a.skill)}
                    canAdd={tailoredResume.skills !== undefined}
                    onToggle={(skill, on) => void updateResume((r) => (on ? addSkill(r, skill) : takeOffSkill(r, skill)))}
                    value={supplemental}
                    onChange={setSupplemental}
                    onUpdate={(note) => { setSupplemental(note); void regenerate(note) }}
                    ownKey={appMode === 'byok'}
                    keepsOff={!!tailoredResume.toolTies?.some((t) => t.removed)}
                    using={usingRedo(tailoredJob, tailoredResume.source)}
                  />
                  {tailoredResume.designFellBack && (
                    <p className="hint">Your file&apos;s layout couldn&apos;t be edited safely, so this one uses the Cover Me layout.</p>
                  )}
                  {!askingApplied && reviewAt === 'resume' && !reviewUnderScore && <ReviewAsk onClose={() => setReviewAt(null)} />}
                  {tailoredEntryId && !tailoredResume.sourceHash && (
                    <TemplatePicker value={tailoredResume.template} unlocked={templatesOpen} onChange={(template) => void pickLook({ template })} accent={tailoredResume.accent} onAccent={(accent) => void pickLook({ accent })} />
                  )}
                  <div className="result-bar">
                    <AppliedRow checkIn={checkIn} />
                    <div className="letter-actions">
                      <DownloadMenu
                        options={tailoredResume.sourceHash
                          ? [{ label: 'Word', note: 'Your design', onSelect: () => void downloadResumeDocx() }, { label: 'PDF', note: 'Cover Me layout', onSelect: downloadResumePdf }]
                          : [{ label: 'PDF', onSelect: downloadResumePdf }, { label: 'Word', onSelect: () => void downloadResumeDocx() }]}
                      />
                      {/* Not for "Your design": its Word file takes only some edits, and the user can edit it in Word. (#118) */}
                      {tailoredEntryId && !tailoredResume.sourceHash && (
                        <button className="btn btn-secondary btn-compact" onClick={() => void openResumeEditor(tailoredEntryId)}>
                          <EditIcon />
                          Edit
                        </button>
                      )}
                      <button className="btn btn-ghost" onClick={bothDone ? resetAll : resetTailor}>
                        {bothDone ? 'Next job' : 'Tailor another'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}
      {setupLoaded && setupComplete && (showStart || (state === 'idle' && tailorState === 'idle' && inputMode === 'auto' && scrapeFailure)) && <PageReadNotice />}
    </div>
  )
}
