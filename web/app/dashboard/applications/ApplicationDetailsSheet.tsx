'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowSquareOutIcon, DotsThreeVerticalIcon, PencilSimpleIcon } from '@phosphor-icons/react/dist/ssr'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { postingHost, type ApplicationDetail, type ApplicationSummary, type FileKind, type Stage } from '@/lib/applications'
import { deleteFile, GONE, loadDetail, withoutDeleted } from '@/lib/application-actions'
import { LocalDate } from '../LocalDate'
import { CompanyLogo } from './CompanyLogo'
import { DeleteDialog } from './DeleteDialog'
import { Documents, FreeDocuments } from './Documents'
import { PostingPanel } from './PostingPanel'
import { StageMenu } from './StageMenu'

const DATE = { month: 'short', day: 'numeric', year: 'numeric' } as const
const TILE = 'rounded-[20px] bg-surface p-5 shadow-[0_1px_2px_rgba(30,27,75,0.05),0_10px_28px_-16px_rgba(30,27,75,0.22)]'

export function ApplicationDetailsSheet({ app, pro, open, onOpenChange, onClosed, onGone, busy, onStageChange, onDelete, onEdit, onFileDeleted }: {
  app: ApplicationSummary
  pro: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
  onClosed: () => void
  onGone: () => void
  busy: string | null
  onStageChange: (stage: Stage) => void
  onDelete: (from: HTMLButtonElement | null) => void
  onEdit: (from: HTMLButtonElement) => void
  onFileDeleted: () => void
}) {
  const [detail, setDetail] = useState<ApplicationDetail | null>(null)
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle')
  const host = postingHost(app.url)
  const title = app.title || 'Untitled role'
  const menu = useRef<HTMLButtonElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const [deleting, setDeleting] = useState<{ id: string; kind: FileKind; from: HTMLButtonElement } | null>(null)
  const [confirming, setConfirming] = useState(false)
  const documents = Math.max(app.coverLetters.length + app.tailoredResumes.length, detail ? detail.coverLetters.length + detail.tailoredResumes.length : 0)

  const current = useRef(0)
  const loadedFor = useRef(new Set<string>())
  const load = useCallback(() => {
    const call = ++current.current
    setState('loading')
    loadDetail(app).then(
      (d) => {
        if (call !== current.current) return
        loadedFor.current = new Set([app, d].flatMap((a) => [...a.coverLetters, ...a.tailoredResumes]).map((f) => f.id))
        setDetail(withoutDeleted(d))
        setState('idle')
      },
      (e) => {
        if (call !== current.current) return
        if (e instanceof Error && e.message === GONE) onGone()
        else setState('error')
      },
    )
  }, [app, onGone])

  // Kept unless a new file is listed, so deleting one doesn't reload the others while they're open (#546).
  useEffect(() => {
    current.current++
    if (![...app.coverLetters, ...app.tailoredResumes].every((f) => loadedFor.current.has(f.id))) setDetail(null)
    setState('idle')
  }, [app.coverLetters, app.tailoredResumes])

  useEffect(() => {
    if (pro && open && !detail && state === 'idle') load()
  }, [pro, open, detail, state, load])

  async function removeFile() {
    if (!deleting) return
    const { id, kind } = deleting
    const found = await deleteFile(app.id, kind, id)
    setConfirming(false)
    setDetail((d) => d && withoutDeleted(d))
    onFileDeleted()
    toast.success(!found ? 'This file was already deleted.' : kind === 'resume' ? 'Tailored resume deleted' : 'Cover letter deleted')
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 overflow-y-auto p-0 focus:outline-none sm:max-w-[760px] [@media(min-height:500px)]:overflow-hidden"
        onCloseAutoFocus={onClosed}
        // Focus starts on the part that scrolls, not the first button, so a stray Enter
        // changes nothing (#82) and Page Down and End move the posting (#546).
        onOpenAutoFocus={(e) => { e.preventDefault(); body.current?.focus({ preventScroll: true }) }}
      >
        <SheetHeader className="shrink-0 flex-row items-start gap-3 space-y-0 border-b border-line px-6 pb-5 pr-20 pt-6 text-left max-sm:pb-4 max-sm:pl-4 max-sm:pt-4">
          <CompanyLogo app={app} />
          <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
            <SheetTitle className="line-clamp-2 max-w-full break-words text-[20px] leading-snug tracking-[-0.02em] text-ink max-sm:line-clamp-4 max-sm:text-[17px]">{title}</SheetTitle>
            <SheetDescription className="text-[13.5px] text-ink-2">
              {app.company || 'Unknown company'} · Applied <LocalDate iso={app.createdAt} options={DATE} />
              {host && (
                <> · <a href={app.url} target="_blank" rel="noreferrer" className="font-medium text-brand-strong [overflow-wrap:anywhere] underline-offset-4 hover:underline">{host}<ArrowSquareOutIcon size={12} className="ml-1 inline" aria-hidden /></a></>
              )}
            </SheetDescription>
            <div className="mt-2 flex items-center gap-2">
              <StageMenu title={title} stage={app.stage} onChange={onStageChange} busy={busy !== null} saving={busy === 'stage'} align="start" />
              <Button variant="outline" size="sm" className="h-8 gap-1.5 rounded-full px-3 font-medium max-sm:w-8 max-sm:px-0" disabled={busy !== null} onClick={(e) => onEdit(e.currentTarget)}>
                <PencilSimpleIcon size={14} aria-hidden /><span className="max-sm:sr-only">Edit</span>
              </Button>
            </div>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button ref={menu} variant="ghost" size="icon" className="absolute right-10 top-2 h-8 w-8 text-ink-2" aria-label={`Actions for ${title}`}>
                <DotsThreeVerticalIcon size={18} weight="bold" aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem className="text-destructive focus:text-destructive" disabled={busy !== null} onSelect={() => onDelete(menu.current)}>Delete</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SheetHeader>

        <div
          ref={body}
          tabIndex={0}
          role="region"
          aria-label="Files and posting"
          className="flex flex-1 flex-col gap-6 px-6 pb-8 pt-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand max-sm:px-4 [@media(min-height:500px)]:min-h-0 [@media(min-height:500px)]:overflow-y-auto"
        >
          {(documents > 0 || !pro) && (
            <Part id={`documents-${app.id}`} title="Letters and resumes">
              {pro ? <Documents app={app} detail={detail} failed={state === 'error'} onRetry={load} onGone={onGone} onDelete={(file) => { setDeleting(file); setConfirming(true) }} /> : <FreeDocuments app={app} />}
            </Part>
          )}
          {app.postingSavedAt && (
            <Part id={`posting-${app.id}`} title="Job posting">
              <PostingPanel key={app.postingSavedAt} id={app.id} savedAt={app.postingSavedAt} className={TILE} onGone={onGone} />
            </Part>
          )}
          {pro && documents === 0 && !app.postingSavedAt && (
            <p className="text-[13.5px] text-ink-2">No letters or resumes for this job. Open the job posting and use the extension to make one.</p>
          )}
        </div>
        <DeleteDialog
          open={confirming}
          onOpenChange={setConfirming}
          title={deleting?.kind === 'resume' ? 'Delete this tailored resume?' : 'Delete this cover letter?'}
          description={`The job ${app.postingSavedAt ? 'and its saved posting stay' : 'stays'}. The extension may still have a copy in the browser you made it in.`}
          onDelete={removeFile}
          onClosed={() => (deleting?.from.isConnected ? deleting.from : body.current)?.focus({ preventScroll: true })}
        />
      </SheetContent>
    </Sheet>
  )
}

function Part({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3" aria-labelledby={id}>
      <h3 id={id} className="text-[15px] font-semibold tracking-[-0.01em] text-ink">{title}</h3>
      {children}
    </section>
  )
}
