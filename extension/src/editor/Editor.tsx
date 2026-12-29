import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ensureValidSession, fetchApplicationsFromBackend, recordUse, saveResumeEditToBackend, saveSectionOrderToBackend } from '../lib/auth'
import { skillGroups, splitSkills } from '../lib/ai/resume-grounding'
import { hasSectionOrder, withChosenOrder } from '../lib/ai/resume-parse'
import { bulletParts, joinParts, tidyParts } from '../lib/pdf/groups'
import { downloadTailoredResumePdf, tailoredResumePdf, templateOf } from '../lib/pdf/resume'
import type { PlacedSection } from '../lib/pdf/sections'
import type { DeletedSection, ResumeTemplate } from '../lib/pdf/types'
import { chosenOrder, postingTitleInSummary, openPanelOn, restoreSection, returnToTab, saveResumeEdit, savedResume, scoredGaps, shownSections, withResumeEdit, withSections } from '../lib/resume-edit'
import { isCachedPro, saveResumeLook } from '../lib/resume-template'
import { sourceResume } from '../lib/resumes'
import { getMode, getResumes, getTailoredHistory, saveParsedResume } from '../lib/storage'
import DownloadMenu from '../popup/components/DownloadMenu'
import GapChips from '../popup/components/GapChips'
import { PlusIcon } from '../popup/components/icons'
import PdfPreview from './PdfPreview'
import PostingTitleTip from '../popup/components/PostingTitleTip'
import ReviewAsk from '../popup/components/ReviewAsk'
import ScoreRing from '../popup/components/ScoreRing'
import TemplatePicker, { isLocked, templateName, useTemplatesUnlocked } from '../popup/components/TemplatePicker'
import type { AuthSession, TailoredHistoryEntry, TailoredResume } from '../types'

// Edits are the user's own, so the grounding checks that guard the model's output don't run on them (#118).

interface Opened { scored: TailoredResume; jobTitle: string; company: string }

// Read from this browser's cache first, so BYOK and Free make no network call here (#118).
async function proSession(): Promise<AuthSession | null> {
  return (await isCachedPro()) ? ensureValidSession() : null
}

// A Pro resume this browser no longer keeps (made on another device, or past the
// 20 kept here) comes from the account (#118).
async function openResume(id: string): Promise<Opened | null> {
  const entry = (await getTailoredHistory()).find((e) => e.id === id)
  if (entry) return { scored: entry.resume, jobTitle: entry.job.title, company: entry.job.company }
  const session = await proSession()
  if (!session) return null
  for (const app of (await fetchApplicationsFromBackend(session.access_token)).applications) {
    const tr = app.tailoredResumes.find((t) => t.id === id)
    if (tr) return { scored: tr.resume, jobTitle: app.title, company: app.company }
  }
  return null
}

// The skills as the form edits them: a group per line when the resume groups
// them ("Languages: Python, SQL"), else one skill per line (#190).
function skillLines(skills: string | undefined): string[] {
  if (!skills) return []
  return skillGroups(skills).length ? skills.split(/\n+/).filter((l) => l.trim()) : splitSkills(skills)
}

// Lines left empty are dropped, but a section emptied out stays, empty, so it
// can be filled again (#118).
function resumeFromForm(draft: TailoredResume, skills: string[]): TailoredResume {
  const lines = (l: string[] | undefined) => l?.filter((s) => s.trim())
  return {
    ...draft,
    experience: draft.experience.map((e) => ({ ...e, ...joinParts(tidyParts(bulletParts(e))) })),
    projects: draft.projects?.map((p) => ({ ...p, bullets: lines(p.bullets) ?? [] })),
    education: draft.education.map((e) => ({ ...e, bullets: lines(e.bullets) ?? [] })),
    certifications: lines(draft.certifications),
    otherSections: draft.otherSections?.map((s) => ({
      ...s,
      lines: lines(s.lines) ?? [],
      ...(s.entries ? { entries: s.entries.map((e) => ({ ...e, bullets: lines(e.bullets) ?? [] })) } : {}),
    })),
    // Grouped skills ("Languages: Python, SQL") are edited a group per line
    // and kept that way; a plain list goes back to one comma-separated line (#190).
    skills: draft.skills === undefined ? undefined : lines(skills)!.map((s) => s.trim()).join(skillGroups(draft.skills).length ? '\n' : ', '),
  }
}

// Returns a message only when the user can act on it; anything else throws (#197).
async function saveOrderForLater(r: TailoredResume): Promise<string | undefined> {
  const { sectionOrder, headings } = chosenOrder(r)
  const all = await getResumes()
  const madeFrom = sourceResume(all, r.source)
  if ((await getMode()) === 'hosted') {
    const session = await ensureValidSession()
    if (!session) return 'Sign in again first.'
    return saveSectionOrderToBackend(session.access_token, sectionOrder, headings, madeFrom?.id ?? r.source?.resumeId)
  }
  if (r.source?.resumeId && !madeFrom) return 'The resume this was made from was removed.'
  const resume = madeFrom ?? all[0]
  // A new upload isn't read until its first tailor. One from before the link
  // fix (#238) takes the order, and the tailor that parses it again keeps it.
  if (!resume || !hasSectionOrder(resume.parsed)) return 'Tailor once with your current resume first.'
  await saveParsedResume(withChosenOrder(resume.parsed, sectionOrder, headings), resume.text)
}

type Status = '' | 'saving' | 'saved' | 'local'
type OrderAsk = '' | 'ask' | 'saving' | 'saved' | 'failed'

interface Form { draft: TailoredResume; skills: string[] }

const STEP_PAUSE_MS = 1000
const UNDO_LIMIT = 200
const MOD = /Mac/.test(navigator.platform) ? '⌘' : 'Ctrl+'

const SECTION_TITLES: Record<Exclude<PlacedSection['key'], 'other'>, string> = {
  summary: 'Summary', experience: 'Experience', projects: 'Projects', education: 'Education', certifications: 'Certifications', skills: 'Skills',
}
const deletedTitle = (d: DeletedSection, certs?: string[]) => (d.key === 'certifications' && certs ? d.certifications?.join(', ') ?? '' : d.key === 'other' ? d.section.heading || 'Other' : SECTION_TITLES[d.key])

export default function Editor() {
  const { id, from } = useMemo(() => {
    const q = new URLSearchParams(location.search)
    return { id: q.get('id') ?? '', from: Number(q.get('from')) } // from: the job tab (#223); 0 when none, as no tab has id 0
  }, [])
  const [opened, setOpened] = useState<Opened | null | 'loading' | 'error'>('loading')
  const [form, setForm] = useState<Form | null>(null)
  const [steps, setSteps] = useState<{ past: Form[]; future: Form[] }>({ past: [], future: [] })
  const lastStep = useRef<{ field: Element | null; at: number }>({ field: null, at: 0 })
  const [note, setNote] = useState('')
  const [reviewOpen, setReviewOpen] = useState(false)
  const focusNext = useRef<string | null>(null)
  const [orderAsk, setOrderAsk] = useState<{ state: OrderAsk; at: number; error?: string }>({ state: '', at: 0 })
  const [dirty, setDirty] = useState(false)
  const [status, setStatus] = useState<Status>('')
  const [preview, setPreview] = useState<ArrayBuffer | null>(null)
  const [template, setTemplate] = useState<ResumeTemplate | undefined>()
  const [accent, setAccent] = useState<string | undefined>()
  const unlocked = useTemplatesUnlocked()
  const [chosenPreview, setPreviewing] = useState<ResumeTemplate | null>(null)
  // Ends by itself once the account is Pro: upgraded in another tab, or the cached tier loaded after the click (#119).
  const previewing = chosenPreview && isLocked(chosenPreview, unlocked) ? chosenPreview : null
  const [picked, setPicked] = useState(false)

  const localSaves = useRef<Promise<void>>(Promise.resolve())
  const accountSaves = useRef<Promise<void>>(Promise.resolve())
  const forAccount = useRef<TailoredResume | null>(null)
  const accountOk = useRef(true)
  const session = useRef<AuthSession | null>(null)

  function show(scored: TailoredResume) {
    setForm({ draft: structuredClone(scored), skills: skillLines(scored.skills) })
    setTemplate(scored.template)
    setAccent(scored.accent)
  }

  useEffect(() => {
    openResume(id).then((o) => {
      setOpened(o)
      if (!o) return
      show(o.scored)
      document.title = `Edit resume · ${o.jobTitle || 'Cover Me'}`
      void recordUse('resume', 'edit')
      // Ready for a save as the tab closes, which can't wait for a refresh. (#118)
      void proSession().then((s) => { session.current = s }).catch(() => {})
    }).catch(() => setOpened('error'))
  }, [id])

  const scored = typeof opened === 'object' && opened ? opened.scored : null
  const current = useMemo(() => (form ? { ...resumeFromForm(form.draft, form.skills), template, accent } : null), [form, template, accent])
  const saved = useMemo(() => (current && scored ? savedResume(scored, current, dirty || !!scored.editedAt) : null), [current, scored, dirty])
  const changed = dirty || picked

  useEffect(() => {
    if (!current) return
    const t = setTimeout(() => {
      setPreview(tailoredResumePdf(previewing ? { ...current, template: previewing } : current).output('arraybuffer'))
    }, 300)
    return () => clearTimeout(t)
  }, [current, previewing])

  // Free users can see a Pro template but not download it or keep it. The resume's
  // own template stays theirs, even after Pro lapses (#119).
  function endPreview() {
    setPreviewing(null)
    setTimeout(() => document.querySelector<HTMLElement>('.ed-preview .template-picker input:checked')?.focus())
  }

  function pickTemplate(t: ResumeTemplate) {
    if (t === templateOf(template)) return setPreviewing(null)
    if (isLocked(t, unlocked)) return setPreviewing(t)
    setPreviewing(null)
    setTemplate(t)
    setPicked(true)
    void saveResumeLook({ template: t }, scored?.source)
  }

  function pickAccent(hex: string) {
    setAccent(hex)
    setPicked(true)
    void saveResumeLook({ accent: hex }, scored?.source)
  }

  function saveToAccount(): Promise<void> {
    accountSaves.current = accountSaves.current.then(async () => {
      const edit = forAccount.current
      if (!edit) return
      forAccount.current = null
      try {
        await localSaves.current
        session.current = await proSession()
        if (session.current) await saveResumeEditToBackend(session.current.access_token, id, edit)
        accountOk.current = true
        setStatus('saved')
      } catch {
        accountOk.current = false
        setStatus('local')
      }
    })
    return accountSaves.current
  }

  // ponytail: History is read then written whole, as the background does when a tailor
  // finishes, so the two can still collide; the pause keeps it rare. A per-entry key would end it (#118).
  useEffect(() => {
    if (!changed || !saved) return
    setStatus('saving')
    forAccount.current = saved
    const local = setTimeout(() => {
      localSaves.current = localSaves.current.then(() => saveResumeEdit(id, saved)).catch(() => {})
    }, 300)
    const account = setTimeout(saveToAccount, 800)
    return () => { clearTimeout(local); clearTimeout(account) }
  }, [saved, changed])

  // No time to read History as the tab closes, so a current copy is kept here. The account's
  // copy goes with keepalive (saveResumeEditToBackend), so it lands after the page is gone (#118).
  const history = useRef<TailoredHistoryEntry[] | null>(null)

  // Removing an added tool tie in the panel changes the resume while it's open here,
  // and saving this copy over it would put the tie back (#455).
  useEffect(() => {
    if (!scored) return
    const listener = (changes: Record<string, chrome.storage.StorageChange>) => {
      const now = (changes.tailoredHistory?.newValue as TailoredHistoryEntry[] | undefined)?.find((e) => e.id === id)?.resume
      if (!now || scoredGaps(now) === scoredGaps(scored)) return
      forAccount.current = null
      setOpened((o) => (typeof o === 'object' && o ? { ...o, scored: now } : o))
      show(now)
      setSteps({ past: [], future: [] })
      setDirty(false)
      setPicked(false)
    }
    chrome.storage.local.onChanged.addListener(listener)
    return () => chrome.storage.local.onChanged.removeListener(listener)
  }, [id, scored])

  useEffect(() => {
    const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'local' && 'tailoredHistory' in changes) history.current = (changes.tailoredHistory.newValue as TailoredHistoryEntry[]) ?? []
    }
    chrome.storage.onChanged.addListener(listener)
    void getTailoredHistory().then((list) => { history.current ??= list })
    function flush() {
      const edit = forAccount.current
      forAccount.current = null
      if (!edit) return
      const next = history.current && withResumeEdit(history.current, id, edit)
      if (next) void chrome.storage.local.set({ tailoredHistory: next })
      if (session.current) void saveResumeEditToBackend(session.current.access_token, id, edit).catch(() => {})
    }
    window.addEventListener('pagehide', flush)
    return () => {
      chrome.storage.onChanged.removeListener(listener)
      window.removeEventListener('pagehide', flush)
    }
  }, [id])

  function change(update: (f: Form) => Form) {
    if (!form) return
    const active = document.activeElement
    const field = active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement ? active : null
    const now = Date.now()
    const joins = field !== null && field === lastStep.current.field && now - lastStep.current.at < STEP_PAUSE_MS
    lastStep.current = { field, at: now }
    setSteps((s) => ({ past: joins ? s.past : [...s.past, form].slice(-UNDO_LIMIT), future: [] }))
    setForm(update(form))
    setNote('')
    setDirty(true)
  }

  function edit(fn: (r: TailoredResume) => void) {
    change((f) => {
      const draft = structuredClone(f.draft)
      fn(draft)
      return { ...f, draft }
    })
  }

  function undo() {
    if (!form || !steps.past.length) return
    setSteps({ past: steps.past.slice(0, -1), future: [form, ...steps.future] })
    setForm(steps.past[steps.past.length - 1])
    lastStep.current = { field: null, at: 0 }
    setNote('')
    setDirty(true)
  }

  function redo() {
    if (!form || !steps.future.length) return
    setSteps({ past: [...steps.past, form], future: steps.future.slice(1) })
    setForm(steps.future[0])
    lastStep.current = { field: null, at: 0 }
    setNote('')
    setDirty(true)
  }

  // Ctrl+Z, Ctrl+Shift+Z and Ctrl+Y (⌘ on a Mac) work in a field too: one
  // history for the whole resume instead of each field's own. (#118)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return
      const key = e.key.toLowerCase()
      if (key === 'z' && !e.shiftKey) { e.preventDefault(); undo() }
      else if ((key === 'z' && e.shiftKey) || key === 'y') { e.preventDefault(); redo() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  useEffect(() => {
    if (!focusNext.current) return
    document.querySelector<HTMLElement>(focusNext.current)?.focus()
    focusNext.current = null
  }, [form])

  function moveSection(list: PlacedSection[], i: number, by: number, title: string) {
    const next = [...list]
    ;[next[i], next[i + by]] = [next[i + by], next[i]]
    change((f) => ({ ...f, draft: withSections(f.draft, next) }))
    // Moved to the top or bottom, its button is disabled: focus the other one. (#118)
    const end = by < 0 ? i + by === 0 : i + by === list.length - 1
    const dir = (by < 0) !== end ? 'up' : 'down'
    focusNext.current = `[aria-label="Move ${CSS.escape(title)} section ${dir}"]`
    setOrderAsk({ state: 'ask', at: i + by })
  }

  function deleteSection(list: PlacedSection[], i: number, title: string) {
    // Skills synced first, so a restored Skills section has what was typed (#197).
    change((f) => ({ ...f, draft: withSections({ ...f.draft, skills: resumeFromForm(f.draft, f.skills).skills }, list.filter((_, j) => j !== i)) }))
    setNote(`${title} deleted.`)
    focusNext.current = '.ed-note button'
  }

  function restore(i: number, title: string) {
    change((f) => {
      const draft = restoreSection(f.draft, i)
      return { draft, skills: f.draft.deletedSections![i].key === 'skills' ? skillLines(draft.skills) : f.skills }
    })
    setNote(`${title} restored.`)
    focusNext.current = '.ed-note button'
  }

  async function saveOrder() {
    if (!current) return
    setOrderAsk((a) => ({ ...a, state: 'saving' }))
    // A move while it saves asks again; the answer doesn't cover that one. (#197)
    const settle = (state: OrderAsk, error?: string) => setOrderAsk((a) => (a.state === 'saving' ? { ...a, state, error } : a))
    try {
      const why = await saveOrderForLater(current)
      settle(why ? 'failed' : 'saved', why)
    } catch {
      settle('failed')
    }
  }

  async function done() {
    if (from) openPanelOn(from)
    if (changed && saved) {
      forAccount.current = saved
      localSaves.current = localSaves.current.then(() => saveResumeEdit(id, saved)).catch(() => {})
    }
    await saveToAccount()
    if (!accountOk.current) return
    if (from) await returnToTab(from)
    window.close()
  }

  if (opened === 'loading') return <main className="ed-message">Opening your resume…</main>
  if (opened === 'error') return <main className="ed-message">Couldn't open this resume. Check your connection and reload the tab.</main>
  if (!opened || !form || !current || !scored || !saved) {
    return <main className="ed-message">This resume isn't in your History anymore.</main>
  }

  const edited = dirty || !!scored.editedAt
  const { draft, skills } = form
  const postingTitle = postingTitleInSummary(draft, opened.jobTitle)
  const sections = shownSections(draft)
  const askAt = Math.min(orderAsk.at, sections.length - 1)
  const ask = orderAsk.state && (
    <p className="ed-order-ask" role="status">
      {orderAsk.state === 'ask' && <>Use this order for future resumes?{' '}
        <button type="button" className="text-link" onClick={saveOrder}>Yes</button>{' '}
        <button type="button" className="text-link" onClick={() => setOrderAsk({ state: '', at: 0 })}>No</button></>}
      {orderAsk.state === 'saving' && 'Saving the order…'}
      {orderAsk.state === 'saved' && 'Your next tailored resumes will use this order.'}
      {orderAsk.state === 'failed' && <>Couldn't save the order. {orderAsk.error} <button type="button" className="text-link" onClick={saveOrder}>Try again</button></>}
    </p>
  )

  function sectionFields(placed: PlacedSection): ReactNode {
    switch (placed.key) {
      case 'summary':
        return (
          <>
            <Field label="Summary" hideLabel long value={draft.summary ?? ''} onChange={(v) => edit((r) => { r.summary = v })} />
            {postingTitle && <PostingTitleTip {...postingTitle} />}
          </>
        )
      case 'experience':
        return draft.experience.map((e, i) => e.hidden ? <LeftOff key={i} name={[e.title, e.company].filter(Boolean).join(', ')} onPutBack={() => edit((r) => { delete r.experience[i].hidden })} /> : (
          <div key={i} className="ed-item">
            <div className="ed-grid">
              <Field label="Title" value={e.title} onChange={(v) => edit((r) => { r.experience[i].title = v })} />
              <Field label="Dates" value={e.dates} onChange={(v) => edit((r) => { r.experience[i].dates = v })} />
              <Field label="Company" value={e.company} onChange={(v) => edit((r) => { r.experience[i].company = v })} />
              <Field label="Location" value={e.location} onChange={(v) => edit((r) => { r.experience[i].location = v })} />
            </div>
            {bulletParts(e).map((part, k, parts) => {
              const change = (now: Partial<typeof part>) => edit((r) => {
                const joined = joinParts(parts.map((p, j) => (j === k ? { ...p, ...now } : p)))
                // An emptied heading keeps its field, so it can be typed again (#653).
                Object.assign(r.experience[i], joined, e.groups?.length && !joined.groups && { groups: [{ heading: '', at: 0 }] })
              })
              return (
                <Fragment key={k}>
                  {!!e.groups?.length && <Field label="Heading" value={part.heading} onChange={(heading) => change({ heading })} />}
                  <Lines label={`Bullets for ${part.heading || e.title || `job ${i + 1}`}`} noun="bullet" items={part.bullets} onChange={(bullets) => change({ bullets })} />
                </Fragment>
              )
            })}
          </div>
        ))
      case 'projects':
        return (draft.projects ?? []).map((p, i) => p.hidden ? <LeftOff key={i} name={p.name} onPutBack={() => edit((r) => { delete r.projects![i].hidden })} /> : (
          <div key={i} className="ed-item">
            <div className="ed-grid">
              <Field label="Project" value={p.name} onChange={(v) => edit((r) => { r.projects![i].name = v })} />
              <Field label="Link" value={p.link ?? ''} onChange={(v) => edit((r) => { r.projects![i].link = v })} />
            </div>
            <Field label="Tools or tech" value={p.tech ?? ''} onChange={(v) => edit((r) => { r.projects![i].tech = v })} />
            <Lines label={`Bullets for ${p.name || `project ${i + 1}`}`} noun="bullet" items={p.bullets ?? []}
              onChange={(l) => edit((r) => { r.projects![i].bullets = l })} />
          </div>
        ))
      case 'education':
        return draft.education.map((e, i) => (
          <div key={i} className="ed-item">
            <div className="ed-grid">
              <Field label="School" value={e.institution} onChange={(v) => edit((r) => { r.education[i].institution = v })} />
              <Field label="Dates" value={e.dates} onChange={(v) => edit((r) => { r.education[i].dates = v })} />
              <Field label="Degree" value={e.degree} onChange={(v) => edit((r) => { r.education[i].degree = v })} />
              <Field label="Location" value={e.location} onChange={(v) => edit((r) => { r.education[i].location = v })} />
            </div>
            <Lines label={`Bullets for ${e.institution || `school ${i + 1}`}`} noun="bullet" items={e.bullets ?? []}
              onChange={(l) => edit((r) => { r.education[i].bullets = l })} />
          </div>
        ))
      case 'certifications':
        return <Lines label="Certifications" hideLabel noun="certification" items={draft.certifications ?? []}
          onChange={(l) => edit((r) => { r.certifications = l })} />
      case 'skills':
        return <Lines label="Skills" hideLabel noun="skill" items={skills} short
          onChange={(l) => change((f) => ({ ...f, skills: l }))} />
      case 'other': {
        const s = draft.otherSections![placed.index]
        return (
          <>
            <Field label="Heading" value={s.heading} onChange={(v) => edit((r) => { r.otherSections![placed.index].heading = v })} />
            {(s.entries ?? []).map((e, j) => (
              <div key={j} className="ed-item">
                <div className="ed-grid">
                  <Field label="Name" value={e.name} onChange={(v) => edit((r) => { r.otherSections![placed.index].entries![j].name = v })} />
                  <Field label="Dates" value={e.dates ?? ''} onChange={(v) => edit((r) => { r.otherSections![placed.index].entries![j].dates = v })} />
                  <Field label="Role or placing" value={e.subtitle ?? ''} onChange={(v) => edit((r) => { r.otherSections![placed.index].entries![j].subtitle = v })} />
                  <Field label="Link" value={e.link ?? ''} onChange={(v) => edit((r) => { r.otherSections![placed.index].entries![j].link = v })} />
                </div>
                <Lines label={`Bullets for ${e.name || `entry ${j + 1}`}`} noun="bullet" items={e.bullets ?? []}
                  onChange={(l) => edit((r) => { r.otherSections![placed.index].entries![j].bullets = l })} />
              </div>
            ))}
            {(!s.entries?.length || !!s.lines?.length) && (
              <Lines label={`Lines under ${s.heading || 'this section'}`} noun="line" items={s.lines ?? []}
                onChange={(l) => edit((r) => { r.otherSections![placed.index].lines = l })} />
            )}
          </>
        )
      }
    }
  }

  return (
    <div className="ed">
      <header className="ed-bar">
        <div className="ed-bar-title">
          <h1>Edit resume</h1>
          <p>{[opened.jobTitle, opened.company].filter(Boolean).join(' · ')}</p>
        </div>
        <p className="ed-note" aria-live="polite">
          {note && <>{note} <button type="button" className="text-link" onClick={undo}>Undo</button></>}
        </p>
        <div className="ed-history">
          <button type="button" className="ed-icon" aria-label="Undo" title={`Undo (${MOD}Z)`} aria-keyshortcuts="Control+Z Meta+Z" disabled={!steps.past.length} onClick={undo}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 010 11H11" /></svg>
          </button>
          <button type="button" className="ed-icon" aria-label="Redo" title={`Redo (${MOD}Shift+Z)`} aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z Control+Y" disabled={!steps.future.length} onClick={redo}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 14 5-5-5-5" /><path d="M20 9H9.5a5.5 5.5 0 000 11H13" /></svg>
          </button>
        </div>
        <p className="ed-status" aria-live="polite">
          {status === 'saving' ? 'Saving…'
            : status === 'saved' ? 'Saved'
            : status === 'local' ? "Couldn't reach your account, so it still has the version from before this edit. Press Done to try again."
            : ''}
        </p>
        {/* Only Cover Me layout resumes open here (no Edit on "Your design"), so Word is the Cover Me layout too. (#118) */}
        {previewing ? (
          <button type="button" className="btn btn-secondary btn-compact" disabled title={`${templateName(previewing)} downloads with Pro`}>Download</button>
        ) : <DownloadMenu className="btn btn-secondary btn-compact" options={[
          { label: 'PDF', onSelect: () => { downloadTailoredResumePdf(current, opened.jobTitle); void recordUse('resume', 'pdf'); setReviewOpen(true) } },
          // docx is big, so it loads only when someone asks for the Word file. (#118)
          { label: 'Word', onSelect: () => void import('../lib/pdf/resume-docx').then((m) => m.downloadTailoredResumeDocx(current, opened.jobTitle)).then(() => { void recordUse('resume', 'word'); setReviewOpen(true) }) },
        ]} />}
        <button className="btn btn-primary btn-compact" onClick={done}>Done</button>
      </header>

      <main className="ed-form">
        {reviewOpen && <ReviewAsk onClose={() => setReviewOpen(false)} />}
        {(typeof scored.atsScore === 'number' || (saved.atsGaps?.length ?? 0) > 0) && (
          <section className="ats-result" aria-label="ATS result">
            {typeof scored.atsScore === 'number' && <ScoreRing score={scored.atsScore} size={88} />}
            <div className="ats-detail">
              {edited && <p className="ats-edited">Scored before your edits</p>}
              <GapChips gaps={saved.atsGaps ?? []} requirements={saved.atsRequirements} />
            </div>
          </section>
        )}

        <Section title="Contact">
          <div className="ed-grid">
            <Field label="Name" value={draft.name} onChange={(v) => edit((r) => { r.name = v })} />
            <Field label="Phone" value={draft.phone} onChange={(v) => edit((r) => { r.phone = v })} />
            <Field label="Email" value={draft.email} onChange={(v) => edit((r) => { r.email = v })} />
            <Field label="Location" value={draft.location ?? ''} onChange={(v) => edit((r) => { r.location = v })} />
          </div>
          <Field label="Headline" value={draft.headline ?? ''} onChange={(v) => edit((r) => { r.headline = v })} />
          {/* links (#129) prints instead of website; a resume parsed before it has only website. website stays
              set to the first link for builds that print only that. */}
          <Lines label="Links" noun="link" short items={draft.links ?? (draft.website ? [draft.website] : [])}
            onChange={(l) => edit((r) => { r.links = l; r.website = l.find((x) => x.trim())?.trim() ?? '' })} />
        </Section>

        {sections.map((placed, i) => {
          const title = placed.key === 'other' ? draft.otherSections![placed.index].heading || 'Other' : SECTION_TITLES[placed.key]
          const controls: SectionControls = {
            first: i === 0,
            last: i === sections.length - 1,
            move: (by) => moveSection(sections, i, by, title),
            remove: () => deleteSection(sections, i, title),
          }
          return (
            <Section key={placed.key === 'other' ? `other-${placed.index}` : placed.key} title={title} controls={controls} ask={i === askAt && ask}>
              {sectionFields(placed)}
            </Section>
          )
        })}

        {!!draft.deletedSections?.length && (
          <section className="ed-deleted" aria-label="Deleted sections">
            <h2>Deleted sections</h2>
            <ul>
              {draft.deletedSections.map((d, i) => {
                const title = deletedTitle(d, draft.certifications)
                return (
                  <li key={i}>
                    {title}{' '}
                    <button type="button" className="text-link" aria-label={d.key === 'certifications' && draft.certifications ? `Restore ${title}` : `Restore ${title} section`} onClick={() => restore(i, title)}>Restore</button>
                  </li>
                )
              })}
            </ul>
          </section>
        )}
      </main>

      <aside className="ed-preview" aria-label="PDF preview">
        <TemplatePicker value={previewing ?? template} unlocked={unlocked} previewLocked onChange={pickTemplate} accent={accent} onAccent={pickAccent} />
        <p className="ed-preview-note" role="status">{previewing && (
          <>
            Previewing {templateName(previewing)}, a Pro template. Upgrade to download in it, or{' '}
            <button type="button" className="text-link" onClick={endPreview}>go back to {templateName(templateOf(template))}</button>.
          </>
        )}</p>
        <PdfPreview pdf={preview} />
      </aside>
    </div>
  )
}

interface SectionControls { first: boolean; last: boolean; move: (by: number) => void; remove: () => void }

function Section({ title, children, controls, ask }: { title: string; children: ReactNode; controls?: SectionControls; ask?: ReactNode }) {
  return (
    <section className="ed-section">
      <div className="ed-section-head">
        <h2>{title}</h2>
        {controls && (
          <div className="ed-line-tools">
            <button type="button" className="ed-icon" aria-label={`Move ${title} section up`} title="Move section up" disabled={controls.first} onClick={() => controls.move(-1)}>↑</button>
            <button type="button" className="ed-icon" aria-label={`Move ${title} section down`} title="Move section down" disabled={controls.last} onClick={() => controls.move(1)}>↓</button>
            <button type="button" className="ed-icon ed-icon-delete" aria-label={`Delete ${title} section`} title="Delete section" onClick={controls.remove}>×</button>
          </div>
        )}
      </div>
      {ask}
      {children}
    </section>
  )
}

function LeftOff({ name, onPutBack }: { name: string; onPutBack: () => void }) {
  return (
    <div className="ed-item ed-left-off">
      <span>{name}<small>Left off this resume. It has nothing for this job.</small></span>
      <button type="button" className="btn btn-secondary btn-compact" aria-label={`Put back: ${name}`} onClick={onPutBack}>Put back</button>
    </div>
  )
}

function Field({ label, value, onChange, long, hideLabel }: { label: string; value: string; onChange: (v: string) => void; long?: boolean; hideLabel?: boolean }) {
  return (
    <label className="ed-field">
      <span className={hideLabel ? 'ed-sr' : 'form-label'}>{label}</span>
      {long
        ? <textarea className="form-input ed-text" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
        : <input className="form-input" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />}
    </label>
  )
}

function Lines({ label, noun, items, onChange, hideLabel, short }: {
  label: string; noun: string; items: string[]; onChange: (items: string[]) => void; hideLabel?: boolean; short?: boolean
}) {
  const listRef = useRef<HTMLOListElement>(null)
  const [focusLast, setFocusLast] = useState(false)
  useEffect(() => {
    if (!focusLast) return
    setFocusLast(false)
    listRef.current?.querySelector<HTMLElement>('li:last-child textarea, li:last-child input')?.focus()
  }, [focusLast])

  const move = (i: number, by: number) => {
    const next = [...items]
    ;[next[i], next[i + by]] = [next[i + by], next[i]]
    onChange(next)
  }
  return (
    <fieldset className={`ed-lines${short ? ' ed-lines-short' : ''}`}>
      <legend className={hideLabel ? 'ed-sr' : 'form-label'}>{label}</legend>
      <ol ref={listRef}>
        {items.map((text, i) => (
          <li key={i} className="ed-line">
            {short
              ? <input className="form-input" aria-label={`${noun} ${i + 1}`} value={text} onChange={(e) => onChange(items.map((t, j) => (j === i ? e.target.value : t)))} />
              : <textarea className="form-input ed-text" aria-label={`${noun} ${i + 1}`} value={text} onChange={(e) => onChange(items.map((t, j) => (j === i ? e.target.value : t)))} />}
            <div className="ed-line-tools">
              <button type="button" className="ed-icon" aria-label={`Move ${noun} ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
              <button type="button" className="ed-icon" aria-label={`Move ${noun} ${i + 1} down`} disabled={i === items.length - 1} onClick={() => move(i, 1)}>↓</button>
              <button type="button" className="ed-icon ed-icon-delete" aria-label={`Delete ${noun} ${i + 1}`} onClick={() => onChange(items.filter((_, j) => j !== i))}>×</button>
            </div>
          </li>
        ))}
      </ol>
      <button type="button" className="btn btn-sm ed-add" onClick={() => { onChange([...items, '']); setFocusLast(true) }}>
        <PlusIcon />
        Add {noun}
      </button>
    </fieldset>
  )
}
