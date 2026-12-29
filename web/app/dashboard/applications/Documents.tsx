'use client'

import { useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import Link from 'next/link'
import { CaretDownIcon, DotsThreeVerticalIcon, DownloadSimpleIcon, FileTextIcon } from '@phosphor-icons/react/dist/ssr'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { SheetClose } from '@/components/ui/sheet'
import { Spinner } from '@/components/ui/spinner'
import type { ApplicationDetail, ApplicationSummary, FileKind } from '@/lib/applications'
import { downloadLetter, downloadResume, GONE, loadDetail } from '@/lib/application-actions'
import { CopyLetterButton } from '../CopyLetterButton'
import { LocalDate } from '../LocalDate'
import { ResumePreview } from './ResumePreview'

const DATE = { month: 'short', day: 'numeric', year: 'numeric' } as const
const DATE_TIME = { ...DATE, hour: 'numeric', minute: '2-digit' } as const
const day = (d: { createdAt: string }) => new Date(d.createdAt).toDateString()
const PILL = 'h-8 gap-1.5 rounded-full px-3.5 text-[13px]'
const LIST = 'overflow-hidden rounded-[20px] bg-surface shadow-[0_1px_2px_rgba(30,27,75,0.05),0_10px_28px_-16px_rgba(30,27,75,0.22)]'
const ROW_BUTTON = 'after:absolute after:inset-1 after:rounded-[16px] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-brand'

const DOWNLOAD_FAILED = "Couldn't download it. Try again."

type Resume = ApplicationDetail['tailoredResumes'][number]
type Letter = ApplicationDetail['coverLetters'][number]
type Summary = Partial<ApplicationSummary['tailoredResumes'][number]>
interface Doc { id: string; createdAt: string; kind: FileKind; summary: Summary; saved?: Resume | Letter }

// The list can be older than the detail, so a letter written since is only in the detail. One
// that can't be decrypted is only in the list (#546).
function merge(kind: Doc['kind'], listed: ({ id: string; createdAt: string } & Summary)[], saved: (Resume | Letter)[] = []): Doc[] {
  const ids = new Set([...listed, ...saved].map((d) => d.id))
  return [...ids].map((id) => {
    const summary = listed.find((d) => d.id === id)
    const found = saved.find((d) => d.id === id)
    return { id, kind, createdAt: (found ?? summary)!.createdAt, summary: summary ?? {}, saved: found }
  }).sort((x, y) => Date.parse(y.createdAt) - Date.parse(x.createdAt))
}

type Format = 'pdf' | 'docx'

export function Documents({ app, detail, failed, onRetry, onGone, onDelete }: {
  app: ApplicationSummary
  detail: ApplicationDetail | null
  failed: boolean
  onRetry: () => void
  onGone: () => void
  onDelete: (file: { id: string; kind: FileKind; from: HTMLButtonElement | null }) => void
}) {
  const [all, setAll] = useState(false)
  const [downloading, setDownloading] = useState<string[]>([])
  const [toggled, setToggled] = useState<Record<string, boolean>>({})
  const readable = (d: Doc) => !detail || !!d.saved
  const kinds = [merge('resume', app.tailoredResumes, detail?.tailoredResumes), merge('letter', app.coverLetters, detail?.coverLetters)]
  const docs = kinds.flat()
  const inUse = (d: Doc) => d.id in toggled || downloading.includes(d.id)
  const shown = all ? docs : kinds.flatMap((list) => list.filter((d, i) => i <= Math.max(list.findIndex(readable), 0) || inUse(d)))
  const hidden = docs.filter((d) => !shown.includes(d))
  const opensItself = app.postingSavedAt ? undefined : shown.find(readable)?.id

  async function download(doc: Doc, format: Format) {
    if (downloading.includes(doc.id)) return
    setDownloading((ids) => [...ids, doc.id])
    try {
      const full = await loadDetail(app)
      if (failed) onRetry()
      const resume = full.tailoredResumes.find((d) => d.id === doc.id)
      const letter = full.coverLetters.find((d) => d.id === doc.id)
      if (resume) await downloadResume(full.title, resume.resume, resume.design && format === 'docx' ? 'design' : format)
      else if (letter) await downloadLetter(full, letter)
      else toast.error("This file was deleted or is damaged, so it can't be downloaded.")
    } catch (e) {
      if (e instanceof Error && e.message === GONE) onGone()
      else toast.error(DOWNLOAD_FAILED)
    } finally {
      setDownloading((ids) => ids.filter((id) => id !== doc.id))
    }
  }

  function showAll() {
    flushSync(() => setAll(true))
    document.getElementById(`file-${hidden[0].id}`)?.focus()
  }

  return (
    <ul className={`${LIST} divide-y divide-line`}>
      {shown.map((d) => (
        <Row
          key={d.id} doc={d} date={docs.some((o) => o !== d && o.kind === d.kind && day(o) === day(d)) ? DATE_TIME : DATE} busy={downloading.includes(d.id)} unreadable={!readable(d)}
          open={readable(d) && (toggled[d.id] ?? d.id === opensItself)}
          onOpenChange={(open) => setToggled((t) => ({ ...t, [d.id]: open }))}
          onDownload={(format) => download(d, format)}
          onDelete={(from) => onDelete({ id: d.id, kind: d.kind, from })}
        >
          <Gaps gaps={d.summary.atsGaps} />
          <div aria-live="polite" className="empty:hidden">
            {!detail && failed && (
              <p className="text-[13px] text-ink-2">
                Couldn&apos;t load this file.{' '}
                <Button variant="link" size="sm" className="h-auto p-0 text-[13px]" onClick={onRetry}>Try again</Button>
              </p>
            )}
            {!detail && !failed && <p className="flex items-center gap-2 text-[13px] text-ink-2"><Spinner className="size-3.5" />Loading</p>}
          </div>
          {detail && d.saved && ('resume' in d.saved ? <ResumePanel saved={d.saved} /> : <LetterPanel saved={d.saved} />)}
        </Row>
      ))}
      {hidden.length > 0 && (
        <li className="relative">
          <button type="button" onClick={showAll} className={`w-full px-4 py-3 text-left text-[13px] font-medium text-brand-strong hover:bg-background ${ROW_BUTTON}`}>
            Show {hidden.length} older
          </button>
        </li>
      )}
    </ul>
  )
}

function Row({ doc, date, busy, unreadable, open, onOpenChange, onDownload, onDelete, children }: {
  doc: Doc
  date: Intl.DateTimeFormatOptions
  busy: boolean
  unreadable: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
  onDownload: (format: Format) => void
  onDelete: (from: HTMLButtonElement | null) => void
  children: ReactNode
}) {
  const name = doc.kind === 'resume' ? 'Tailored resume' : 'Cover letter'
  const { atsScore, editedAt } = doc.summary
  const menu = useRef<HTMLButtonElement>(null)
  const label = `${name.toLowerCase()}, ${new Date(doc.createdAt).toLocaleDateString('en-US', date)}`
  const formats: [Format, string][] = doc.saved && 'design' in doc.saved && doc.saved.design
    ? [['docx', 'Word, your design'], ['pdf', 'PDF, Cover Me layout']]
    : [['pdf', 'PDF'], ['docx', 'Word']]
  const downloadButton = (
    <Button variant="outline" size="sm" className={PILL} aria-label={`Download ${label}`} aria-busy={busy} onClick={doc.kind === 'letter' ? () => onDownload('pdf') : undefined}>
      {busy ? <Spinner className="size-3.5" /> : <DownloadSimpleIcon size={14} aria-hidden />}<span className="max-sm:sr-only">Download</span>
    </Button>
  )
  return (
    <li>
      <Collapsible open={open} onOpenChange={onOpenChange}>
        <div className="relative flex items-center gap-2 pr-2">
          <CollapsibleTrigger id={`file-${doc.id}`} aria-disabled={unreadable || undefined} className={`group flex min-w-0 flex-1 items-center gap-3 py-3 pl-4 text-left ${ROW_BUTTON}`}>
            <FileIcon />
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-semibold leading-snug text-ink underline-offset-4 group-hover:group-[:not([aria-disabled])]:underline">{name}</span>
              <span className="block text-[12.5px] leading-snug text-ink-2">
                <LocalDate key={String('hour' in date)} iso={doc.createdAt} options={date} />
                {unreadable ? " · Can't open this file" : atsScore != null && ` · ATS score ${atsScore}${editedAt ? ', scored before your edits' : ''}`}
              </span>
            </span>
            {!unreadable && (
              <span aria-hidden className="flex shrink-0 items-center gap-1 text-[13px] text-ink-2">
                <span className="max-[359px]:hidden">{open ? 'Hide' : 'View'}</span><CaretDownIcon size={14} className="transition-transform duration-200 group-data-[state=open]:rotate-180" />
              </span>
            )}
          </CollapsibleTrigger>
          <div className="relative z-10 flex shrink-0 items-center gap-1">
            {!unreadable && (doc.kind === 'letter' ? downloadButton : (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>{downloadButton}</DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {formats.map(([format, text]) => <DropdownMenuItem key={format} onSelect={() => onDownload(format)}>{text}</DropdownMenuItem>)}
                </DropdownMenuContent>
              </DropdownMenu>
            ))}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button ref={menu} variant="ghost" size="icon" className="h-8 w-8 text-ink-2" aria-label={`Actions for ${label}`}>
                  <DotsThreeVerticalIcon size={18} weight="bold" aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => onDelete(menu.current)}>Delete</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down">
          <div className="flex flex-col gap-4 border-t border-line bg-background p-4">{children}</div>
        </CollapsibleContent>
      </Collapsible>
    </li>
  )
}

function Gaps({ gaps }: { gaps?: string[] | null }) {
  if (!gaps?.length) return null
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="mr-0.5 text-[12.5px] text-subtle">Missing</span>
      {gaps.map((gap) => (
        <span key={gap} className="rounded-full bg-gap-tint px-2.5 py-0.5 text-[12px] font-medium text-gap-ink">{gap}</span>
      ))}
    </div>
  )
}

function FileIcon({ muted = false }: { muted?: boolean }) {
  return (
    <span aria-hidden className={`grid size-9 shrink-0 place-items-center rounded-[10px] ${muted ? 'bg-panel text-ink-2' : 'bg-brand-tint text-brand-ink'}`}>
      <FileTextIcon size={18} />
    </span>
  )
}

function ResumePanel({ saved }: { saved: Resume }) {
  return (
    <>
      {saved.design && <p className="text-[13px] text-ink-2">Text preview. Download Word to see your design.</p>}
      <ResumePreview resume={saved.resume} />
    </>
  )
}

function LetterPanel({ saved }: { saved: Letter }) {
  return (
    <div className="flex flex-col items-start gap-4">
      <CopyLetterButton letter={saved.letter} className={PILL} />
      <pre className="w-full whitespace-pre-wrap rounded-[4px] bg-white p-5 shadow-[0_1px_2px_rgba(42,42,42,0.1),0_18px_40px_-22px_rgba(42,42,42,0.35)] break-words font-sans text-[13.5px] leading-[1.65] text-ink max-sm:p-4">{saved.letter}</pre>
    </div>
  )
}

export function FreeDocuments({ app }: { app: ApplicationSummary }) {
  const kept = app.coverLetters.length + app.tailoredResumes.length
  const copy = kept > 0
    ? { title: `${kept} ${kept === 1 ? 'file' : 'files'} saved to your account with Pro`, text: "These open here again when Pro is back on. Files made on the free plan aren't saved here.", link: 'See your plan' }
    : { title: 'Free plan files stay in your browser', text: 'Your last 50 letters and 20 resumes stay in the browser you made them in, and Pro can save those and new ones here.', link: 'About Pro' }
  return (
    <div className="flex items-start gap-3 rounded-[20px] border border-dashed border-[color-mix(in_srgb,var(--subtle)_65%,transparent)] px-4 py-3">
      <FileIcon muted />
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-semibold leading-snug text-ink">{copy.title}</p>
        <p className="mt-0.5 text-[13px] leading-snug text-ink-2">
          {copy.text}{' '}
          <SheetClose asChild>
            <Link href="/dashboard?upgrade=1#upgrade" className="whitespace-nowrap font-medium text-brand-strong underline-offset-4 hover:underline">{copy.link}</Link>
          </SheetClose>
        </p>
      </div>
    </div>
  )
}
