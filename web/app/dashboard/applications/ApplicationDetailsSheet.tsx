'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowSquareOutIcon } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { postingHost, type ApplicationDetail, type ApplicationSummary, type Stage } from '@/lib/applications'
import { GONE, loadDetail } from '@/lib/application-actions'
import { LocalDate } from '../LocalDate'
import { Documents, FreeDocuments } from './Documents'
import { PostingPanel } from './PostingPanel'
import { StageMenu } from './StageMenu'

const DATE = { month: 'short', day: 'numeric', year: 'numeric' } as const
const TILE = 'rounded-[20px] bg-surface p-5 shadow-[0_1px_2px_rgba(30,27,75,0.05),0_10px_28px_-16px_rgba(30,27,75,0.22)]'
const PILL = 'h-8 gap-1.5 rounded-full px-3.5 text-[13px]'

export function ApplicationDetailsSheet({ app, pro, open, onOpenChange, onClosed, onGone, busy, onStageChange, onDelete }: {
  app: ApplicationSummary
  pro: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
  onClosed: () => void
  onGone: () => void
  busy: string | null
  onStageChange: (stage: Stage) => void
  onDelete: () => void
}) {
  const [detail, setDetail] = useState<ApplicationDetail | null>(null)
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle')
  const host = postingHost(app.url)
  const documents = app.coverLetters.length + app.tailoredResumes.length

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
    if (pro && documents > 0 && open && !detail && state === 'idle') load()
  }, [pro, documents, open, detail, state, load])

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
          <div aria-live="polite" className="empty:hidden">
            {state === 'error' && (
              <p className="text-[13px] text-ink-2">
                Couldn&apos;t load this application.{' '}
                <Button variant="link" size="sm" className="h-auto p-0 text-[13px]" onClick={load}>Try again</Button>
              </p>
            )}
          </div>

          {documents > 0 || !pro ? (
            <Part id={`documents-${app.id}`} title="Letters and resumes">
              {pro ? <Documents app={app} detail={detail} failed={state === 'error'} openFirst={!app.postingSavedAt} /> : <FreeDocuments app={app} />}
            </Part>
          ) : null}
          {app.postingSavedAt && (
            <Part id={`posting-${app.id}`} title="Job posting">
              <PostingPanel id={app.id} savedAt={app.postingSavedAt} url={host && app.url} className={TILE} onGone={onGone} />
            </Part>
          )}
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
      <h3 id={id} className="text-[15px] font-semibold tracking-[-0.01em] text-ink">{title}</h3>
      {children}
    </section>
  )
}
