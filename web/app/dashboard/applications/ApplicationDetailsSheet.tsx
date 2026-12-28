'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowSquareOutIcon, DotsThreeVerticalIcon, XIcon } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { postingHost, type ApplicationDetail, type ApplicationSummary, type Stage } from '@/lib/applications'
import { GONE, loadDetail } from '@/lib/application-actions'
import { LocalDate } from '../LocalDate'
import { CompanyLogo } from './CompanyLogo'
import { Documents, FreeDocuments } from './Documents'
import { PostingPanel } from './PostingPanel'
import { StageMenu } from './StageMenu'

const DATE = { month: 'short', day: 'numeric', year: 'numeric' } as const
const TILE = 'rounded-[20px] bg-surface p-5 shadow-[0_1px_2px_rgba(30,27,75,0.05),0_10px_28px_-16px_rgba(30,27,75,0.22)]'

export function ApplicationDetailsSheet({ app, pro, open, onOpenChange, onClosed, onGone, busy, onStageChange, onDelete }: {
  app: ApplicationSummary
  pro: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
  onClosed: () => void
  onGone: () => void
  busy: string | null
  onStageChange: (stage: Stage) => void
  onDelete: (from: HTMLButtonElement | null) => void
}) {
  const [detail, setDetail] = useState<ApplicationDetail | null>(null)
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle')
  const host = postingHost(app.url)
  const title = app.title || 'Untitled role'
  const menu = useRef<HTMLButtonElement>(null)
  const documents = Math.max(app.coverLetters.length + app.tailoredResumes.length, detail ? detail.coverLetters.length + detail.tailoredResumes.length : 0)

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

  useEffect(() => { current.current++; setDetail(null); setState('idle') }, [app.coverLetters, app.tailoredResumes])

  useEffect(() => {
    if (pro && open && !detail && state === 'idle') load()
  }, [pro, open, detail, state, load])

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="flex w-full flex-col gap-0 overflow-y-auto p-0 focus:outline-none sm:max-w-[760px] [@media(min-height:500px)]:scroll-pt-72 sm:[@media(min-height:500px)]:scroll-pt-52"
        onCloseAutoFocus={onClosed}
        // Focus starts on the drawer itself, not its first button, so a stray
        // Enter on opening changes nothing (#82).
        onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus() }}
      >
        {/* The negative scroll margin cancels the sheet's scroll padding for the header's own
            buttons. Without it, focusing one scrolls the posting back up (#546). */}
        <SheetHeader className="relative z-10 shrink-0 flex-row items-start gap-3 space-y-0 border-b border-line bg-background px-6 pb-5 pr-20 pt-6 text-left max-sm:pb-4 max-sm:pl-4 max-sm:pt-4 [@media(min-height:500px)]:sticky [@media(min-height:500px)]:top-0 [&_:is(a,button)]:-scroll-mt-72">
          <CompanyLogo app={app} />
          <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
            <SheetTitle className="line-clamp-2 max-w-full break-words text-[20px] leading-snug tracking-[-0.02em] text-ink max-sm:line-clamp-4 max-sm:text-[17px]">{title}</SheetTitle>
            <SheetDescription className="text-[13.5px] text-ink-2">
              {app.company || 'Unknown company'} · Applied <LocalDate iso={app.createdAt} options={DATE} />
              {host && (
                <> · <a href={app.url} target="_blank" rel="noreferrer" className="break-all font-medium text-brand-strong underline-offset-4 hover:underline">{host}<ArrowSquareOutIcon size={12} className="ml-1 inline" aria-hidden /></a></>
              )}
            </SheetDescription>
            <div className="mt-2">
              <StageMenu title={title} stage={app.stage} onChange={onStageChange} busy={busy !== null} saving={busy === 'stage'} align="start" />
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
          <SheetClose asChild>
            <Button variant="ghost" size="icon" className="absolute right-2 top-2 h-8 w-8 text-ink-2" aria-label="Close"><XIcon size={16} aria-hidden /></Button>
          </SheetClose>
        </SheetHeader>

        <div className="flex flex-1 flex-col gap-6 px-6 pb-8 pt-5 max-sm:px-4">
          {(documents > 0 || !pro) && (
            <Part id={`documents-${app.id}`} title="Letters and resumes">
              {pro ? <Documents app={app} detail={detail} failed={state === 'error'} onRetry={load} onGone={onGone} /> : <FreeDocuments app={app} />}
            </Part>
          )}
          {app.postingSavedAt && (
            <Part id={`posting-${app.id}`} title="Job posting">
              <PostingPanel id={app.id} savedAt={app.postingSavedAt} url={host && app.url} className={TILE} onGone={onGone} />
            </Part>
          )}
        </div>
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
