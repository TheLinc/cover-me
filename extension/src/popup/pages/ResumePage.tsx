import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { WEB_URL } from '../../lib/config'
import { DESIGN_CHECK_STALE_MS, DESIGN_UPLOAD_MAX, usesDesign } from '../../lib/design'
import { designUsable } from '../../lib/pdf/docx-design'
import { needsUploadNote } from '../../lib/reread'
import { resumeSource, saveUpload } from '../../lib/resume-file'
import { parseResume } from '../../lib/resume-parser'
import { syncResume } from '../../lib/resume-sync'
import { getResumeLook, saveResumeLook, type ResumeLook } from '../../lib/resume-template'
import { inListOrder, removeResume, renameResume, sameResume, selectResume, sendChanges } from '../../lib/resumes'
import { getCachedTier, getMode, getResumes, getSession, MAX_RESUMES, updateResume, watchResumes, watchSetup } from '../../lib/storage'
import type { AppMode, DesignCheck, ResumeData } from '../../types'
import { ChevronIcon, FileTypeIcon, LockIcon, PlusIcon } from '../components/icons'
import ResumeCard from '../components/ResumeCard'
import { KeepChooser, ReplaceChooser } from '../components/ResumeChoosers'
import { nextTemplate, Reveal, Sketch, TemplateChoices, templateName, useTemplatesUnlocked } from '../components/TemplatePicker'
import { swapScreen } from '../swapScreen'

type Status = 'idle' | 'parsing' | 'saved' | 'error'

export default function ResumePage({ hideHeader = false }: { hideHeader?: boolean }) {
  const [resumes, setResumes] = useState<ResumeData[]>([])
  const resume: ResumeData | undefined = resumes[0]
  const [status, setStatus] = useState<Status>('idle')
  const [reading, setReading] = useState('')
  const [error, setError] = useState('')
  const [already, setAlready] = useState(false)
  const [replacing, setReplacing] = useState<ResumeData>()
  const [waitingUpload, setWaitingUpload] = useState<{ file: File; text: string } | null>(null)
  const [dragging, setDragging] = useState(false)
  // dragenter and dragleave fire for every child the file passes over (#342).
  const dragDepth = useRef(0)
  const inputRef = useRef<HTMLInputElement>(null)
  // Signed in to the account: a copy added while signed out isn't in it yet (#16).
  const [accountMode, setAccountMode] = useState(false)
  const [mode, setMode] = useState<AppMode | null>(null)
  const [pro, setPro] = useState(false)
  const [noteSeen, setNoteSeen] = useState(true)
  const [layoutOpen, setLayoutOpen] = useState(false)
  const unlocked = useTemplatesUnlocked()
  const [lastLook, setLastLook] = useState<ResumeLook>({})
  useEffect(() => { void getResumeLook().then(setLastLook) }, [resumes])

  useEffect(() => {
    // The welcome tab mounts this before step 1 is done, and a sign-in with no resume on
    // either side doesn't write one, so the session and settings are watched too (#460).
    const readAccount = () => Promise.all([getMode(), getSession(), getCachedTier()]).then(([m, s, t]) => {
      setMode(m)
      setAccountMode(m === 'hosted' && !!s)
      setPro(t === 'hosted_pro')
    })
    void readAccount()
    void Promise.all([getResumes(), chrome.storage.local.get(['readerNote', LAYOUT_OPEN_KEY])]).then(([all, r]) => {
      setResumes(all)
      setNoteSeen(r.readerNote === 'seen')
      const asked = r[LAYOUT_OPEN_KEY] === 'once'
      setLayoutOpen(asked || (r[LAYOUT_OPEN_KEY] === true && all.length === 1))
      if (asked) void chrome.storage.local.set({ [LAYOUT_OPEN_KEY]: all.length === 1 })
    })
    const unwatchResume = watchResumes(setResumes)
    const unwatchSetup = watchSetup(() => void readAccount())
    return () => { unwatchResume(); unwatchSetup() }
  }, [])

  function dismissReaderNote() {
    setNoteSeen(true)
    void chrome.storage.local.set({ readerNote: 'seen' })
  }

  async function pickLayout(layout: 'yours' | 'cover-me') {
    if (resume) await updateResume((r) => sameResume(r, resume), (r) => ({ ...r, layout }))
  }

  function toggleLayout(open: boolean) {
    setLayoutOpen(open)
    if (!multiple) void chrome.storage.local.set({ [LAYOUT_OPEN_KEY]: open })
  }

  function chooseFile(replace?: ResumeData) {
    setReplacing(replace)
    inputRef.current?.click()
  }

  // The service worker runs the check, so it finishes if the popup closes (lib/design.ts) (#131).
  function checkDesign(hash: string) {
    void chrome.runtime.sendMessage({ type: 'CHECK_DESIGN', hash }).catch(() => {})
  }

  async function handleFile(file: File, replace?: ResumeData) {
    void swapScreen(() => {
      setStatus('parsing')
      setReading(file.name)
      setReplacing(replace)
      setError('')
      setAlready(false)
      setWaitingUpload(null)
    })
    try {
      await save(file, await parseResume(file), { replace })
    } catch (err) {
      showFailure(err)
    }
  }

  function showFailure(err: unknown) {
    void swapScreen(() => {
      setError(err instanceof Error ? err.message : 'Failed to parse resume')
      setStatus('error')
    })
  }

  async function save(file: File, text: string, where: { replace?: ResumeData; select?: boolean }) {
    const out = await saveUpload(file, text, where)
    const list = await getResumes()
    if ('full' in out) {
      void swapScreen(() => {
        setResumes(list)
        setStatus('idle')
        setWaitingUpload({ file, text })
      })
      return
    }
    const { word, hosted } = out
    if (word) checkDesign(word)
    void swapScreen(() => {
      setResumes(list)
      setAlready(!!out.already)
      setWaitingUpload(null)
      setStatus('saved')
    })
    setTimeout(() => setStatus('idle'), 2500)

    // Best-effort cloud sync for hosted users. A Word file's check uploads
    // the text itself and waits for the server's parse of it: a second
    // upload here would start a second parse that can come out different.
    // Its failures show on the card (#131).
    if (hosted && !word) {
      syncResume(hosted).catch((err) => {
        setError(`Saved locally, but cloud sync failed: ${err instanceof Error ? err.message : 'unknown error'}`)
      })
    }
  }

  async function select(r: ResumeData) {
    setAlready(false)
    await selectResume(r)
    void sendChanges()
  }

  async function remove(list: ResumeData[]) {
    setError('')
    setAlready(false)
    try {
      for (const r of list) await removeResume(r)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't remove this resume.")
    }
    void sendChanges()
  }

  const hasFiles = (e: React.DragEvent) => e.dataTransfer.types.includes('Files')

  function onDrop(e: React.DragEvent) {
    e.preventDefault()
    dragDepth.current = 0
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) void handleFile(file)
  }

  const readerNote = needsUploadNote(resume, noteSeen)
  const tooMany = resumes.length > MAX_RESUMES
  // The reading card stands in for the one being replaced, or above the list for a new one (#650).
  const list = inListOrder(resumes).filter((r) => status !== 'parsing' || !replacing || !sameResume(r, replacing))
  // One card at a time may resize into another (#522).
  const slot = list.length + (status === 'parsing' ? 1 : 0) <= 1 ? ' resume-slot' : ''
  const multiple = resumes.length > 1

  const layoutOptions = (r: ResumeData) => {
    const wordUpload = r.filename.toLowerCase().endsWith('.docx')
    return (
      <>
        <LayoutAlert
          design={r.design}
          wordUpload={wordUpload}
          yours={usesDesign(r)}
          onRetry={() => r.design && checkDesign(r.design.hash)}
          onUpload={() => chooseFile(r)}
        />
        <LayoutDrawer
          resume={r}
          look={r.look ?? lastLook}
          unlocked={unlocked}
          open={layoutOpen && r === resume}
          onToggle={toggleLayout}
          onPick={(l) => void pickLayout(l)}
          onUpload={() => chooseFile(r)}
          dashboardFallback={accountMode && pro && !!r.design && r.design.size > DESIGN_UPLOAD_MAX}
        />
      </>
    )
  }

  return (
    <div
      className={`page resume-page${dragging ? ' dropping' : ''}`}
      onDragEnter={(e) => { if (hasFiles(e)) { dragDepth.current++; setDragging(true) } }}
      onDragOver={(e) => { if (hasFiles(e)) e.preventDefault() }}
      onDragLeave={(e) => { if (hasFiles(e) && --dragDepth.current === 0) setDragging(false) }}
      onDrop={onDrop}
    >
      <input
        ref={inputRef}
        type="file"
        hidden
        accept=".pdf,.docx,.txt"
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void handleFile(f, replacing) }}
      />
      {dragging && (
        <div className="drop-overlay" aria-hidden="true">
          {resume ? 'Drop to add another resume' : 'Drop to upload your resume'}
        </div>
      )}
      {!hideHeader && (
        <div className="page-header">
          <h1 className="page-title">Resume</h1>
          <p className="page-subtitle">{multiple ? `Keep up to ${MAX_RESUMES}. New letters and tailored resumes use the selected one.` : 'Upload once. Used for every letter and tailored resume.'}</p>
        </div>
      )}

      {readerNote && (
        <section className="page-read-notice" aria-labelledby="reader-note-title">
          <p id="reader-note-title" className="page-read-notice-title">Re-upload your resume</p>
          <p>Cover Me reads resumes better now. It keeps the links behind clickable text and the order of your sections. Upload yours again, and future improvements will apply on their own.</p>
          <div className="page-read-notice-actions">
            <button className="btn btn-primary btn-sm" onClick={() => chooseFile(resume)}>Upload again</button>
            <button className="btn btn-secondary btn-sm" onClick={dismissReaderNote}>Not now</button>
          </div>
        </section>
      )}

      {status === 'parsing' ? (
        <div className={`resume-card${slot}`}>
          <div className="resume-row">
            <FileTypeIcon filename={reading} />
            <div className="resume-info">
              <div className="resume-name">{reading}</div>
              <div className="resume-meta resume-reading" role="status"><span className="spinner design-spinner" aria-hidden />Reading your resume…</div>
            </div>
          </div>
        </div>
      ) : !resume && (
        <div className="upload-area resume-slot" onClick={() => chooseFile()}>
          <div className="upload-icon">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
          </div>
          <p className="upload-title">Upload your resume</p>
          <button type="button" className="btn btn-primary btn-sm upload-choose">Choose a file</button>
          <p className="upload-hint">PDF, Word or text. A Word file (.docx) lets tailored resumes keep your own design. From Google Docs, use File, Download, Microsoft Word.</p>
          {/* Each wording matches the privacy policy's section for that mode (web/app/privacy/page.tsx) (#460). */}
          {mode && <p className="upload-hint upload-privacy">
            {accountMode
              ? <><LockIcon />Stored encrypted in your account and used to write your letters and resumes.</>
              : mode === 'byok'
                ? 'Stays on this device and goes only to the AI company whose key you use.'
                : "Stays on this device while you're signed out."}{' '}
            <a className="text-link" href={`${WEB_URL}/privacy`} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>Privacy policy</a>
          </p>}
        </div>
      )}

      {already && <p className="resume-already" role="status">You already have this one. It&apos;s selected now.</p>}

      {tooMany ? <KeepChooser resumes={resumes} onKeep={remove} />
        : waitingUpload ? (
          <ReplaceChooser
            filename={waitingUpload.file.name}
            resumes={resumes}
            onReplace={(r) => void save(waitingUpload.file, waitingUpload.text, { replace: r, select: true }).catch(showFailure)}
            onCancel={() => setWaitingUpload(null)}
          />
        ) : list.map((r) => (
          <ResumeCard
            key={r.id ?? 'only'}
            resume={r}
            selected={r === resume}
            only={!multiple}
            saved={status === 'saved' && r === resume}
            accountMode={accountMode}
            slot={slot}
            onSelect={() => void select(r)}
            onReplace={() => chooseFile(r)}
            onRename={(name) => void renameResume(r, name).then(sendChanges)}
            onRemove={() => remove([r])}
          >
            {multiple ? <Reveal shown={r === resume}>{layoutOptions(r)}</Reveal> : layoutOptions(r)}
          </ResumeCard>
        ))}

      {resume && status !== 'parsing' && !tooMany && !waitingUpload && (
        <button type="button" className="btn btn-secondary btn-sm resume-add" onClick={() => chooseFile()}>
          <PlusIcon />Add another resume
        </button>
      )}

      {error && (
        <div className="error-box resume-error">{error}</div>
      )}
    </div>
  )
}

export const LAYOUT_OPEN_KEY = 'layoutOptionsOpen'

// Shut by default so a first upload isn't met with choices. With one resume it stays the way it
// was left (#522). With more it starts shut, so the list stays in view, unless Generate asked for it (#650).
function LayoutDrawer({ resume, look, unlocked, open, onToggle, onPick, onUpload, dashboardFallback }: {
  resume: ResumeData
  look: ResumeLook
  unlocked: boolean | undefined
  open: boolean
  onToggle: (open: boolean) => void
  onPick: (layout: 'yours' | 'cover-me') => void
  onUpload: () => void
  dashboardFallback: boolean
}) {
  const drawer = useRef<HTMLDetailsElement>(null)
  const yours = usesDesign(resume)
  // Showing the upgrade buttons starts the first-month offer's 7 days, so not before they're in view.
  // Stays true after, so they're still there while the drawer shrinks shut (#119, #213).
  const [opened, setOpened] = useState(false)
  if (open && !yours && !opened) setOpened(true)
  useEffect(() => {
    const card = drawer.current?.closest('.resume-card')
    if (!open || !card) return
    const follow = new ResizeObserver(() => card.scrollIntoView({ block: 'nearest' }))
    follow.observe(card)
    return () => follow.disconnect()
  }, [open])

  const template = nextTemplate(look.template, unlocked)
  const pick = (patch: ResumeLook) => void saveResumeLook(patch, resumeSource(resume))
  return (
    <details ref={drawer} className="tailor-details layout-details" open={open} onToggle={(e) => {
      if (e.currentTarget.open !== open) onToggle(e.currentTarget.open)
    }}>
      <summary className="layout-bar">
        <Sketch template={yours ? 'classic' : template} mini accent={look.accent} />
        <span className="layout-bar-label">Template</span>
        <strong>{yours ? 'Your design' : templateName(template)}</strong>
        <span className="template-toggle">Change<ChevronIcon /></span>
      </summary>
      <LayoutChoice
        design={resume.design}
        wordUpload={resume.filename.toLowerCase().endsWith('.docx')}
        yours={yours}
        onPick={onPick}
        onUpload={onUpload}
        dashboardFallback={dashboardFallback}
      >
        <TemplateChoices value={template} unlocked={unlocked} onChange={(t) => pick({ template: t })} accent={look.accent} onAccent={(accent) => pick({ accent })} opened={opened} />
      </LayoutChoice>
    </details>
  )
}

function useCheckStale(design: ResumeData['design']): boolean {
  const [, setNow] = useState(0)
  const left = DESIGN_CHECK_STALE_MS - (Date.now() - Date.parse(design?.checkedAt ?? ''))
  useEffect(() => {
    if (design?.status !== 'checking' || !(left > 0)) return
    const t = setTimeout(() => setNow(Date.now()), left + 100)
    return () => clearTimeout(t)
  }, [design?.status, left])
  return design?.status === 'checking' && left <= 0
}

// Outside the drawer, so a problem with the Word file shows even while the choices are shut (#522).
function LayoutAlert({ design, wordUpload, yours, onRetry, onUpload }: {
  design: ResumeData['design']
  wordUpload: boolean
  yours: boolean
  onRetry: () => void
  onUpload: () => void
}) {
  const stale = useCheckStale(design)
  let lines: ReactNode[] = []
  if (!design) {
    if (wordUpload) lines = [<>This browser doesn&apos;t have your Word file, so tailored resumes use the Cover Me layout. <button type="button" className="upload-link" onClick={onUpload}>Upload it again</button> to keep its design.</>]
  } else if (stale) {
    lines = [<>Checking your design didn&apos;t finish. <button type="button" className="upload-link" onClick={onRetry}>Try again</button></>]
  } else if (design.status === 'error' || (design.status !== 'checking' && !design.check)) {
    // A check again would upload this browser's text over the account's resume (#174).
    lines = [<>{design.error ?? "Couldn't check your design."} {!design.refused && <button type="button" className="upload-link" onClick={onRetry}>Try again</button>}</>]
  } else if (design.check) {
    const c = design.check
    if (!designUsable(c)) lines = [<>Your design can&apos;t be used yet, so tailored resumes use the Cover Me layout.</>, ...designReasons(c)]
    if (c.layoutWarning && (yours || !designUsable(c))) {
      lines.push(<>Your layout uses {LAYOUT_WORDS[c.layoutWarning]}, which some application systems read out of order. <a className="text-link" href={LAYOUT_GUIDE} target="_blank" rel="noreferrer">Learn more</a></>)
    }
  }
  if (lines.length === 0) return null
  return (
    <div className="warning-box layout-alert">
      <WarnIcon />
      <div>{lines.map((line, i) => <p key={i}>{line}</p>)}</div>
    </div>
  )
}

function WarnIcon() {
  return (
    <svg className="design-warn" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  )
}

const LAYOUT_GUIDE = 'https://www.cover-me.dev/guides/ats-friendly-resume-format?utm_source=extension&utm_content=layout-check'
const LAYOUT_WORDS = { columns: 'two columns', table: 'tables', textbox: 'text boxes' } as const

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
const clip = (s: string) => (s.length > 40 ? `${s.slice(0, 40).trimEnd()}…` : s)

// What to fix in Word when too few bullets can be edited in place (#131).
function designReasons(c: DesignCheck): string[] {
  if (c.total === 0) return ['No bullets were found under your experience. Check the file has them, then upload it again.']
  const loose = c.unmatched.length - c.textBoxBullets
  const reasons: string[] = []
  if (c.textBoxBullets > 0) reasons.push(`${count(c.textBoxBullets, 'bullet is', 'bullets are')} inside text boxes. Move them into normal paragraphs in Word and upload again.`)
  if (loose > 0) reasons.push(`${count(loose, "bullet isn't in a paragraph of its own", "bullets aren't in paragraphs of their own")}. In Word, press Enter between bullets (not Shift+Enter) and upload again.`)
  return reasons
}

function LayoutChoice({ design, wordUpload, yours, onPick, onUpload, dashboardFallback, children }: {
  design: ResumeData['design']
  wordUpload: boolean
  yours: boolean
  onPick: (layout: 'yours' | 'cover-me') => void
  onUpload: () => void
  dashboardFallback: boolean
  children: ReactNode
}) {
  const group = useId()
  const stale = useCheckStale(design)
  const coverMe = (
    <div className="design-card">
      <label className="design-option">
        <input type="radio" name={group} checked={!yours} onChange={() => onPick('cover-me')} />
        <span>
          <span className="design-option-title">Cover Me layout</span>
          <span className="design-option-desc">Clean ATS layout. Adds a summary, compact to one page, Word or PDF.</span>
        </span>
      </label>
      <Reveal shown={!yours}>{children}</Reveal>
    </div>
  )
  const waiting = (status: ReactNode) => (
    <fieldset className="design-choice">
      <legend className="sr-only">Tailored resumes use</legend>
      {coverMe}
      {status}
    </fieldset>
  )
  if (!design) {
    return (
      <fieldset className="design-choice">
        <legend className="sr-only">Tailored resumes use</legend>
        {coverMe}
        <div className="design-card disabled">
          <div className="design-option">
            <input type="radio" name={group} disabled />
            <span>
              <span className="design-option-title">Your design (Beta)</span>
              {/* A .docx name with no file here (synced from another computer, or uploaded before #131) is explained by LayoutAlert. */}
              <span className="design-option-desc">
                {wordUpload
                  ? 'Tailors your bullets inside your own Word file.'
                  : 'Needs your resume as a Word file (.docx). From Google Docs, use File, Download, Microsoft Word.'}
              </span>
            </span>
          </div>
          {!wordUpload && (
            <div className="design-readout">
              <button type="button" className="upload-link design-retry" onClick={onUpload}>Upload a Word file</button>
            </div>
          )}
        </div>
      </fieldset>
    )
  }
  if (design.status === 'checking' && !stale) {
    return waiting(<p className="design-checking" role="status"><span className="spinner design-spinner" aria-hidden />Checking your design…</p>)
  }
  if (!design.check) return waiting(null)
  const c = design.check
  const usable = designUsable(c)
  return (
    <fieldset className="design-choice">
      <legend className="sr-only">Tailored resumes use</legend>
      <div className={`design-card${usable ? '' : ' disabled'}`}>
        <label className="design-option">
          <input type="radio" name={group} checked={yours} disabled={!usable} onChange={() => onPick('yours')} />
          <span>
            <span className="design-option-title">
              {!usable && <WarnIcon />}
              Your design (Beta)
            </span>
            <span className="design-option-desc">Tailors your bullets inside your own Word file.</span>
          </span>
        </label>
        <Reveal shown={yours && usable}>
        <div className="design-readout">
          <p>{c.matched} of {count(c.total, 'bullet', 'bullets')} can be tailored</p>
          {c.unmatched.length > 0 && (
            <p>{count(c.unmatched.length, 'bullet stays', 'bullets stay')} as written: {c.unmatched.map((b) => `'${clip(b)}'`).join(', ')}</p>
          )}
          <p>Summary: {c.summary ? 'rewritten' : 'none in your file'}</p>
          {c.skills !== 'none' && (
            <p>Skills: {c.skills === 'reordered' ? 'reordered' : c.skills === 'table' ? "kept as written (they're in a table)" : "kept as written (they're on several lines)"}</p>
          )}
          {dashboardFallback && (
            <p>Your file is over 2 MB, so your account&apos;s dashboard uses the Cover Me layout for it.</p>
          )}
        </div>
        </Reveal>
      </div>
      {coverMe}
    </fieldset>
  )
}
