'use client'

import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { CaretDownIcon, DownloadSimpleIcon, FileTextIcon } from '@phosphor-icons/react/dist/ssr'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Spinner } from '@/components/ui/spinner'
import type { ApplicationDetail, ApplicationSummary } from '@/lib/applications'
import { downloadLetter, downloadResume, loadDetail } from '@/lib/application-actions'
import { CopyLetterButton } from '../CopyLetterButton'
import { LocalDate } from '../LocalDate'
import { AtsRing } from './AtsRing'
import { ResumePreview } from './ResumePreview'

const DATE = { month: 'short', day: 'numeric', year: 'numeric' } as const
const PILL = 'h-8 gap-1.5 rounded-full px-3.5 text-[13px]'
const LIST = 'overflow-hidden rounded-[20px] bg-surface shadow-[0_1px_2px_rgba(30,27,75,0.05),0_10px_28px_-16px_rgba(30,27,75,0.22)]'

type Resume = ApplicationDetail['tailoredResumes'][number]
type Letter = ApplicationDetail['coverLetters'][number]

async function attempt(run: () => Promise<void>) {
  try { await run() } catch { toast.error("Couldn't download it. Try again.") }
}

export function Documents({ app, detail, failed, openFirst }: { app: ApplicationSummary; detail: ApplicationDetail | null; failed: boolean; openFirst: boolean }) {
  const [all, setAll] = useState(false)
  const { tailoredResumes: resumes, coverLetters: letters } = app
  const hidden = Math.max(resumes.length - 1, 0) + Math.max(letters.length - 1, 0)
  const count = all ? undefined : 1

  return (
    <ul className={`${LIST} divide-y divide-line`}>
      {resumes.slice(0, count).map((r, i) => {
        const saved = detail?.tailoredResumes.find((d) => d.id === r.id)
        return (
          <Row
            key={r.id} name="Tailored resume" createdAt={r.createdAt} score={r.atsScore}
            openAtFirst={openFirst && i === 0} loading={!detail && !failed} unreadable={!!detail && !saved}
            onDownload={async () => {
              const full = await loadDetail(app)
              const found = full.tailoredResumes.find((d) => d.id === r.id)
              if (found) await downloadResume(full.title, found.resume, found.design ? 'design' : 'pdf')
            }}
          >
            {saved && detail && <ResumePanel title={detail.title} saved={saved} summary={r} />}
          </Row>
        )
      })}
      {letters.slice(0, count).map((l, i) => {
        const saved = detail?.coverLetters.find((d) => d.id === l.id)
        return (
          <Row
            key={l.id} name="Cover letter" createdAt={l.createdAt}
            openAtFirst={openFirst && resumes.length === 0 && i === 0} loading={!detail && !failed} unreadable={!!detail && !saved}
            onDownload={async () => {
              const full = await loadDetail(app)
              const found = full.coverLetters.find((d) => d.id === l.id)
              if (found) await downloadLetter(full, found)
            }}
          >
            {saved && <LetterPanel saved={saved} />}
          </Row>
        )
      })}
      {hidden > 0 && !all && (
        <li>
          <button type="button" onClick={() => setAll(true)} className="w-full px-4 py-3 text-left text-[13px] font-medium text-brand-strong hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand">
            Show {hidden} older
          </button>
        </li>
      )}
    </ul>
  )
}

function Row({ name, createdAt, score, openAtFirst, loading, unreadable, onDownload, children }: {
  name: string
  createdAt: string
  score?: number | null
  openAtFirst: boolean
  loading: boolean
  unreadable: boolean
  onDownload: () => Promise<void>
  children: ReactNode
}) {
  return (
    <li>
      <Collapsible defaultOpen={openAtFirst} disabled={unreadable}>
        <div className="flex items-center gap-2 pr-4">
          <CollapsibleTrigger className="group flex min-w-0 flex-1 items-center gap-3 py-3 pl-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand">
            <FileIcon />
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-semibold leading-snug text-ink underline-offset-4 group-enabled:group-hover:underline">{name}</span>
              <span className="block text-[12.5px] leading-snug text-ink-2">
                <LocalDate iso={createdAt} options={DATE} />
                {unreadable ? " · Can't open this file" : score != null && ` · ATS score ${score}`}
              </span>
            </span>
            {!unreadable && <CaretDownIcon size={14} aria-hidden className="shrink-0 text-ink-2 transition-transform group-data-[state=open]:rotate-180" />}
          </CollapsibleTrigger>
          {!unreadable && (
            <Button variant="outline" size="sm" className={PILL} aria-label={`Download ${name.toLowerCase()}`} onClick={() => attempt(onDownload)}>
              <DownloadSimpleIcon size={14} aria-hidden /><span className="max-sm:sr-only">Download</span>
            </Button>
          )}
        </div>
        <CollapsibleContent className="border-t border-line bg-background p-4">
          {loading ? <p className="flex items-center gap-2 text-[13px] text-ink-2"><Spinner className="size-3.5" />Loading</p> : children}
        </CollapsibleContent>
      </Collapsible>
    </li>
  )
}

function FileIcon({ muted = false }: { muted?: boolean }) {
  return (
    <span aria-hidden className={`grid size-9 shrink-0 place-items-center rounded-[10px] ${muted ? 'bg-panel text-ink-2' : 'bg-brand-tint text-brand-ink'}`}>
      <FileTextIcon size={18} />
    </span>
  )
}

function ResumePanel({ title, saved, summary }: { title: string; saved: Resume; summary: ApplicationSummary['tailoredResumes'][number] }) {
  const formats = saved.design
    ? [['design', 'Word (your design)'], ['pdf', 'PDF (Cover Me layout)']] as const
    : [['pdf', 'PDF'], ['docx', 'Word']] as const
  return (
    <div className="flex flex-col gap-4">
      {summary.atsScore != null && (
        <div className="flex items-center gap-4">
          <AtsRing score={summary.atsScore} size={56} />
          <div className="flex min-w-0 flex-col gap-1.5">
            <p className="text-[13px] text-ink-2">ATS score{summary.editedAt ? ', scored before your edits' : ''}</p>
            {!!summary.atsGaps?.length && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-0.5 text-[12.5px] text-subtle">Missing</span>
                {summary.atsGaps.map((gap) => (
                  <span key={gap} className="rounded-full bg-gap-tint px-2.5 py-0.5 text-[12px] font-medium text-gap-ink">{gap}</span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {formats.map(([format, label]) => (
          <Button key={format} variant="outline" size="sm" className={PILL} onClick={() => attempt(() => downloadResume(title, saved.resume, format))}>
            <DownloadSimpleIcon size={14} aria-hidden />Download {label}
          </Button>
        ))}
      </div>
      {saved.design && <p className="text-[13px] text-ink-2">Text preview. Download Word to see your design.</p>}
      <ResumePreview resume={saved.resume} />
    </div>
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
    ? { title: `${kept} ${kept === 1 ? 'file' : 'files'} saved while you had Pro`, text: 'Anything newer is in the extension, and these open here again if you renew Pro.', link: 'Renew Pro' }
    : { title: 'Saved in the extension on your computer', text: 'The extension keeps the last 50 letters and 20 resumes in the browser you made them in, and Pro saves new ones here.', link: 'About Pro' }
  return (
    <div className="flex items-start gap-3 rounded-[20px] border border-dashed border-[color-mix(in_srgb,var(--subtle)_65%,transparent)] px-4 py-3">
      <FileIcon muted />
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-semibold leading-snug text-ink">{copy.title}</p>
        <p className="mt-0.5 text-[13px] leading-snug text-ink-2">
          {copy.text}{' '}
          <Link href="/dashboard?upgrade=1#upgrade" className="whitespace-nowrap font-medium text-brand-strong underline-offset-4 hover:underline">{copy.link}</Link>
        </p>
      </div>
    </div>
  )
}
