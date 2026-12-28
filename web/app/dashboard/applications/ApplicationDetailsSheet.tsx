'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowSquareOutIcon, DownloadSimpleIcon } from '@phosphor-icons/react/dist/ssr'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Spinner } from '@/components/ui/spinner'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { postingHost, PRO_LINE, type ApplicationDetail, type ApplicationSummary, type Stage } from '@/lib/applications'
import { downloadLetter, downloadResume, GONE, loadDetail } from '@/lib/application-actions'
import { CopyLetterButton } from '../CopyLetterButton'
import { LocalDate } from '../LocalDate'
import { AtsRing } from './AtsRing'
import { PostingPanel } from './PostingPanel'
import { ResumePreview } from './ResumePreview'
import { StageMenu } from './StageMenu'

const DATE = { month: 'short', day: 'numeric', year: 'numeric' } as const
const TILE = 'rounded-[20px] bg-surface p-5 shadow-[0_1px_2px_rgba(30,27,75,0.05),0_10px_28px_-16px_rgba(30,27,75,0.22)]'
const PILL = 'h-8 gap-1.5 rounded-full px-3.5 text-[13px]'
const TAB = 'rounded-full px-3.5 py-1.5 text-[13px] data-[state=active]:bg-surface data-[state=active]:font-semibold data-[state=active]:text-ink'
// The detail leaves out anything that can't be decrypted.
const UNREADABLE = "Some of these couldn't be opened."

// Everything for one application: the ATS result, then the newest tailored
// resume drawn like its PDF and every letter, in tabs when there are both.
// Its detail is fetched on first open. A free account's drawer has the job,
// its stage and its posting, and no documents to fetch (#546).
export function ApplicationDetailsSheet({ app, pro, open, onOpenChange, onClosed, onGone, busy, onStageChange, onDelete }: {
  app: ApplicationSummary
  pro: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
  onClosed: () => void // after the close animation
  onGone: () => void // the application was deleted elsewhere
  busy: string | null
  onStageChange: (stage: Stage) => void
  onDelete: () => void
}) {
  const [detail, setDetail] = useState<ApplicationDetail | null>(null)
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle')
  const host = postingHost(app.url)
  const result = app.tailoredResumes[0] // newest first, from the summary
  const letters = app.coverLetters.length
  const resumes = app.tailoredResumes.length

  // Only the latest fetch may fill the drawer; one for an older summary is ignored.
  const current = useRef(0)
  const load = useCallback(() => {
    const call = ++current.current
    setState('loading')
    loadDetail(app).then(
      (d) => { if (call === current.current) { setDetail(d); setState('idle') } },
      (e) => {
        if (call !== current.current) return
        if (e instanceof Error && e.message === GONE) onGone()
        else setState('error')
      },
    )
  }, [app, onGone])

  // A newer summary (more letters or resumes) drops what was shown, so the next open fetches again.
  useEffect(() => { current.current++; setDetail(null); setState('idle') }, [app.coverLetters, app.tailoredResumes])

  useEffect(() => {
    if (pro && open && !detail && state === 'idle') load()
  }, [pro, open, detail, state, load])

  async function download(run: () => Promise<void>) {
    try { await run() } catch { toast.error("Couldn't download it. Try again.") }
  }

  // The newest readable resume (the detail comes newest first) gets the
  // preview; older ones stay a dated download.
  const [latest, ...older] = detail?.tailoredResumes ?? []
  // The score is the newest resume's. Once the detail shows that the newest
  // couldn't be opened, it would sit above a different resume's text: hide it.
  const ats = !detail || latest?.id === result?.id ? result : undefined

  const resumePanel = (
    <div className="flex flex-col gap-3">
      {detail && detail.tailoredResumes.length < resumes && <p className="text-[13px] text-ink-2">{UNREADABLE}</p>}
      {latest && (
        <>
          {/* On a phone the date gets its own line, with the buttons under it. */}
          <div className="flex items-center justify-between gap-3 max-sm:flex-col max-sm:items-start">
            <p className="text-[13px] text-ink-2">Tailored <LocalDate iso={latest.createdAt} options={DATE} /></p>
            {/* Tailored in the user's own Word file (#131): that file leads. */}
            {latest.design ? (
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" size="sm" className={PILL} onClick={() => download(() => downloadResume(detail!.title, latest.resume, 'design'))}>
                  <DownloadSimpleIcon size={14} aria-hidden />Download Word (your design)
                </Button>
                <Button variant="outline" size="sm" className={PILL} onClick={() => download(() => downloadResume(detail!.title, latest.resume))}>
                  <DownloadSimpleIcon size={14} aria-hidden />Download PDF (Cover Me layout)
                </Button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" size="sm" className={PILL} onClick={() => download(() => downloadResume(detail!.title, latest.resume))}>
                  <DownloadSimpleIcon size={14} aria-hidden />Download PDF
                </Button>
                <Button variant="outline" size="sm" className={PILL} onClick={() => download(() => downloadResume(detail!.title, latest.resume, 'docx'))}>
                  <DownloadSimpleIcon size={14} aria-hidden />Download Word
                </Button>
              </div>
            )}
          </div>
          {latest.design && <p className="text-[13px] text-ink-2">Text preview. Download Word to see your design.</p>}
          <ResumePreview resume={latest.resume} />
        </>
      )}
      {older.length > 0 && (
        <div className="mt-3 flex flex-col gap-2">
          <h4 className="text-[13px] font-semibold text-ink-2">Earlier versions</h4>
          {older.map((r) => (
            <article key={r.id} className={`${TILE} flex items-center justify-between gap-3 py-4`}>
              <p className="text-[13.5px] text-ink">Tailored <LocalDate iso={r.createdAt} options={DATE} /></p>
              <Button variant="outline" size="sm" className={PILL} onClick={() => download(() => downloadResume(detail!.title, r.resume, r.design ? 'design' : 'pdf'))}>
                <DownloadSimpleIcon size={14} aria-hidden />Download
              </Button>
            </article>
          ))}
        </div>
      )}
    </div>
  )

  const letterPanel = (
    <div className="flex flex-col gap-3">
      {detail && detail.coverLetters.length < letters && <p className="text-[13px] text-ink-2">{UNREADABLE}</p>}
      {detail?.coverLetters.map((l) => (
        <article key={l.id} className={TILE}>
          <p className="text-[12.5px] text-subtle"><LocalDate iso={l.createdAt} options={DATE} /></p>
          <pre className="mt-2 whitespace-pre-wrap break-words font-sans text-[13.5px] leading-[1.65] text-ink">{l.letter}</pre>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <CopyLetterButton letter={l.letter} className={PILL} />
            <Button variant="outline" size="sm" className={PILL} onClick={() => download(() => downloadLetter(detail, l))}>
              <DownloadSimpleIcon size={14} aria-hidden />Download
            </Button>
          </div>
        </article>
      ))}
    </div>
  )

  const resumeLabel = resumes === 1 ? 'Tailored resume' : `Tailored resumes (${resumes})`
  const letterLabel = letters === 1 ? 'Cover letter' : `Cover letters (${letters})`

  const parts = [
    ...(pro && resumes > 0 ? [{ id: 'resume', label: resumeLabel, panel: resumePanel }] : []),
    ...(pro && letters > 0 ? [{ id: 'letter', label: letterLabel, panel: letterPanel }] : []),
    ...(app.postingSavedAt ? [{ id: 'posting', label: 'Posting', panel: <PostingPanel id={app.id} savedAt={app.postingSavedAt} url={host && app.url} className={TILE} onGone={onGone} /> }] : []),
  ]

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 overflow-y-auto p-0 focus:outline-none sm:max-w-[760px]"
        onCloseAutoFocus={onClosed}
        // Focus starts on the drawer itself, not its first button, so a stray
        // Enter on opening changes nothing (#82).
        onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus() }}
      >
        <SheetHeader className="space-y-1.5 px-6 pb-6 pr-12 pt-6 text-left max-sm:px-4 max-sm:pr-12">
          <SheetTitle className="text-[20px] leading-snug tracking-[-0.02em] text-ink">{app.title || 'Untitled role'}</SheetTitle>
          <SheetDescription className="text-[13.5px] text-ink-2">
            {app.company || 'Unknown company'} · Applied <LocalDate iso={app.createdAt} options={DATE} />
            {host && (
              <> · <a href={app.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-brand-strong underline-offset-4 hover:underline">{host}<ArrowSquareOutIcon size={12} aria-hidden /></a></>
            )}
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-1 flex-col gap-6 px-6 pb-8 max-sm:px-4">
          {ats?.atsScore != null && (
            <section aria-label="ATS result" className={`${TILE} flex items-center gap-4 py-4`}>
              <AtsRing score={ats.atsScore} size={60} />
              <div className="flex min-w-0 flex-col gap-1.5">
                <p className="text-[13px] text-ink-2">
                  ATS match for the {resumes > 1 ? 'newest ' : ''}tailored resume{ats.editedAt ? ', scored before your edits' : ''}
                </p>
                {ats.atsGaps && ats.atsGaps.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-0.5 text-[12.5px] text-subtle">Missing</span>
                    {ats.atsGaps.map((gap) => (
                      <span key={gap} className="rounded-full bg-gap-tint px-2.5 py-0.5 text-[12px] font-medium text-gap-ink">{gap}</span>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          <div aria-live="polite" className="empty:hidden">
            {state === 'loading' && <p className="flex items-center gap-2 text-[13px] text-ink-2"><Spinner className="size-3.5" />Loading</p>}
            {state === 'error' && (
              <p className="text-[13px] text-ink-2">
                Couldn&apos;t load this application.{' '}
                <Button variant="link" size="sm" className="h-auto p-0 text-[13px]" onClick={load}>Try again</Button>
              </p>
            )}
          </div>

          {!pro && <p className="text-[13.5px] text-ink-2">{PRO_LINE}</p>}
          {parts.length > 1 ? (
            <Tabs defaultValue={parts[0].id} className="flex flex-col gap-4">
              <TabsList aria-label="Documents" className="h-auto w-fit max-w-full flex-wrap justify-start rounded-[20px] bg-panel p-1">
                {parts.map((p) => <TabsTrigger key={p.id} value={p.id} className={TAB}>{p.label}</TabsTrigger>)}
              </TabsList>
              {/* Hidden headings keep the outline whole: the preview's section titles are h4s (#52). */}
              {parts.map((p) => <TabsContent key={p.id} value={p.id} className="mt-0"><h3 className="sr-only">{p.label}</h3>{p.panel}</TabsContent>)}
            </Tabs>
          ) : parts.map((p) => <Part key={p.id} id={`${p.id}-${app.id}`} title={p.label}>{p.panel}</Part>)}
        </div>

        <footer className="sticky bottom-0 flex items-center gap-2 border-t border-line bg-background px-6 py-4 max-sm:px-4">
          <StageMenu title={app.title || 'Untitled role'} stage={app.stage} onChange={onStageChange} busy={busy !== null} saving={busy === 'stage'} align="start" />
          <Button variant="ghost" size="sm" className={`${PILL} ml-auto text-destructive hover:text-destructive`} onClick={onDelete} disabled={busy !== null}>Delete</Button>
        </footer>
      </SheetContent>
    </Sheet>
  )
}

function Part({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3" aria-labelledby={id}>
      <h3 id={id} className="text-[13px] font-semibold text-ink-2">{title}</h3>
      {children}
    </section>
  )
}
