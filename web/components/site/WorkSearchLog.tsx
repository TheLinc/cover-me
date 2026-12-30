'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { CaretLeftIcon, CaretRightIcon, DownloadSimpleIcon, PencilSimpleIcon, PlusIcon, PrinterIcon, TrashIcon, WarningIcon } from '@phosphor-icons/react/dist/ssr'
import { DeleteDialog } from '@/app/dashboard/applications/DeleteDialog'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from '@/lib/utils'
import { EMPTY_LOG, LOG_COLUMNS, inWeek, parseLog, shiftDays, toCsv, weekOf, type Entry, type Log, type Week, type WeekStart } from '@/lib/work-search-log'

const KEY = 'cm-work-search-log'
const METHODS = ['Online application', 'Email', 'In person', 'Phone call', 'Job fair or hiring event', 'Career center or workshop', 'Placement agency', 'Interview', 'Other']
const RESULTS = ['No answer yet', 'Interview set', 'Interviewed', 'Attended', 'Not selected', 'Job offer', 'Other']
const DAY = 'h-11 data-[state=on]:border-brand data-[state=on]:bg-brand data-[state=on]:text-white'

const label = Object.fromEntries(LOG_COLUMNS) as Record<keyof Omit<Entry, 'id'>, string>
const today = () => {
  const now = new Date()
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
}
const blank = (date: string): Entry => ({ id: '', date, employer: '', job: '', contact: '', method: '', result: '' })

function read(): Log | null {
  try {
    return parseLog(localStorage.getItem(KEY))
  } catch {
    return null
  }
}

function write(log: Log): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(log))
    return true
  } catch {
    return false
  }
}

function canStore(): boolean {
  try {
    localStorage.setItem(`${KEY}-test`, '1')
    localStorage.removeItem(`${KEY}-test`)
    return true
  } catch {
    return false
  }
}

const short = (iso: string, year = false) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(year && { year: 'numeric' }), timeZone: 'UTC' })
const weekday = (iso: string) => new Date(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })
const range = (week: Week) => `${short(week.start, week.start.slice(0, 4) !== week.end.slice(0, 4))} to ${short(week.end, true)}`

function download(entries: Entry[], name: string) {
  const url = URL.createObjectURL(new Blob([toCsv(entries)], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `${name}.csv`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

function printSheet() {
  const root = document.documentElement
  root.classList.add('print-log')
  window.addEventListener('afterprint', () => root.classList.remove('print-log'), { once: true })
  window.print()
}

export function WorkSearchLog() {
  const [log, setLog] = useState<Log | null>(null)
  const [saves, setSaves] = useState(true)
  const [day, setDay] = useState('')
  const [draft, setDraft] = useState<Entry>(blank(''))
  const [message, setMessage] = useState('')
  const [deleting, setDeleting] = useState<Entry | null>(null)
  const [confirming, setConfirming] = useState(false)
  const employer = useRef<HTMLInputElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    setLog(read() ?? EMPTY_LOG)
    setSaves(canStore())
    setDay(today())
    setDraft(blank(today()))
    const sync = (e: StorageEvent) => {
      if (e.key === KEY || e.key === null) setLog(read() ?? EMPTY_LOG)
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  function change(edit: (log: Log) => Log) {
    // Read again first, so an entry added in another tab isn't overwritten (#542).
    const next = edit((saves && read()) || log || EMPTY_LOG)
    setLog(next)
    setSaves(write(next))
    return next
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    const entry = { ...draft, employer: draft.employer.trim(), job: draft.job.trim(), contact: draft.contact.trim() }
    const next = change((l) => ({
      ...l,
      entries: l.entries.some((x) => x.id === draft.id) ? l.entries.map((x) => (x.id === draft.id ? entry : x)) : [...l.entries, { ...entry, id: draft.id || `${Date.now()}-${Math.random()}` }],
    }))
    const n = inWeek(next.entries, weekOf(entry.date, next.weekStart)).length
    setDay(entry.date)
    setDraft(blank(entry.date))
    setMessage(`${draft.id ? 'Saved' : 'Added'}. ${count(n)} the week of ${short(weekOf(entry.date, next.weekStart).start)}.`)
  }

  function edit(entry: Entry) {
    setDraft(entry)
    setMessage('')
    employer.current?.focus()
  }

  async function remove() {
    change((l) => ({ ...l, entries: l.entries.filter((x) => x.id !== deleting?.id) }))
    if (draft.id === deleting?.id) setDraft(blank(today()))
    setMessage('')
    setConfirming(false)
  }

  const set = (key: keyof Entry) => (value: string) => setDraft((d) => ({ ...d, [key]: value }))
  const week = log && day ? weekOf(day, log.weekStart) : null
  const entries = log && week ? inWeek(log.entries, week) : []
  const thisWeek = week && today() >= week.start && today() <= week.end

  return (
    <div className="text-[15px] leading-[1.5]">
      {!saves && (
        <p role="alert" className="mb-4 flex gap-2.5 rounded-[12px] border border-destructive/25 bg-destructive/10 px-4 py-3 text-[14px] text-ink">
          <WarningIcon size={18} weight="bold" className="mt-0.5 shrink-0 text-destructive" aria-hidden />
          This browser won&apos;t let the page save. The log works until you close the page, but your entries won&apos;t be kept. Download them before you leave.
        </p>
      )}

      <Card className="rounded-[16px] p-6 max-sm:p-4">
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <h3 className="text-[18px] font-semibold text-ink">{draft.id ? 'Edit this activity' : 'Add a work search activity'}</h3>
            <p className="mt-1 text-[14px] text-ink-2">Only the date and the employer or event are required.</p>
          </div>
          <Field id="log-date" text={label.date}>
            <Input id="log-date" type="date" required min="2000-01-01" max="2099-12-31" value={draft.date} onChange={(e) => set('date')(e.target.value)} className="block h-11 min-w-0 appearance-none" />
          </Field>
          <Field id="log-method" text={label.method}>
            <Choice id="log-method" value={draft.method} onChange={set('method')} options={METHODS} />
          </Field>
          <Field id="log-employer" text={label.employer}>
            <Input id="log-employer" ref={employer} required pattern=".*\S.*" title="Enter the employer or event" value={draft.employer} onChange={(e) => set('employer')(e.target.value)} autoComplete="off" className="h-11" />
          </Field>
          <Field id="log-job" text={label.job}>
            <Input id="log-job" value={draft.job} onChange={(e) => set('job')(e.target.value)} autoComplete="off" className="h-11" />
          </Field>
          <Field id="log-contact" text={label.contact}>
            <Input id="log-contact" value={draft.contact} onChange={(e) => set('contact')(e.target.value)} placeholder="Name, phone, email or web link" autoComplete="off" className="h-11" />
          </Field>
          <Field id="log-result" text={label.result}>
            <Choice id="log-result" value={draft.result} onChange={set('result')} options={RESULTS} />
          </Field>
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
            <Button type="submit" disabled={!log} className="h-11 max-sm:w-full">
              {!draft.id && <PlusIcon size={16} weight="bold" aria-hidden />}
              {draft.id ? 'Save changes' : 'Add'}
            </Button>
            {draft.id && <Button type="button" variant="ghost" className="h-11 max-sm:w-full" onClick={() => setDraft(blank(today()))}>Cancel</Button>}
            <p role="status" className="text-[14px] text-ink-2">{message}</p>
          </div>
        </form>
      </Card>

      <Card className="mt-4 min-h-[320px] rounded-[16px] p-6 max-sm:p-4">
        {log && week && (
          <>
            <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line pb-4">
              <span id="log-week-start" className="text-[14px] font-medium text-ink">My week starts on</span>
              <ToggleGroup type="single" variant="outline" aria-labelledby="log-week-start" value={String(log.weekStart)} onValueChange={(v) => v && change((l) => ({ ...l, weekStart: Number(v) as WeekStart }))}>
                <ToggleGroupItem value="0" className={DAY}>Sunday</ToggleGroupItem>
                <ToggleGroupItem value="1" className={DAY}>Monday</ToggleGroupItem>
              </ToggleGroup>
              <p className="text-[14px] text-ink-2">Match your state&apos;s week. New York&apos;s starts on Monday.</p>
            </div>
            <div className="flex items-center justify-between gap-2">
              <Button variant="outline" size="icon" className="h-11 w-11" aria-label="Previous week" onClick={() => setDay(shiftDays(day, -7))}><CaretLeftIcon size={16} weight="bold" aria-hidden /></Button>
              <div className="text-center">
                <h3 ref={heading} tabIndex={-1} className="text-[17px] font-semibold text-ink outline-none">{range(week)}</h3>
                <p className="text-[14px] text-ink-2">{count(entries.length)}{thisWeek ? ' this week' : ''}</p>
              </div>
              <Button variant="outline" size="icon" className="h-11 w-11" aria-label="Next week" onClick={() => setDay(shiftDays(day, 7))}><CaretRightIcon size={16} weight="bold" aria-hidden /></Button>
            </div>

            {entries.length === 0 ? (
              <p className="my-6 rounded-[12px] bg-panel px-4 py-8 text-center text-ink-2">Nothing logged for this week yet.</p>
            ) : (
              <ul className="my-5 divide-y divide-line border-y border-line">
                {entries.map((entry) => (
                  <li key={entry.id} className={cn('flex items-start gap-2 py-3', entry.id === draft.id && 'bg-brand-tint')}>
                    <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                      <p id={`${entry.id}-name`} className="font-semibold text-ink">{entry.employer}</p>
                      <p className="text-[14px] text-ink-2">{[weekday(entry.date), entry.job, entry.method].filter(Boolean).join(' · ')}</p>
                      {(entry.result || entry.contact) && <p className="text-[14px] text-ink-2">{[entry.result, entry.contact].filter(Boolean).join(' · ')}</p>}
                    </div>
                    <Button variant="ghost" size="icon" className="h-11 w-11" id={`${entry.id}-edit`} aria-label="Edit" aria-labelledby={`${entry.id}-edit ${entry.id}-name`} onClick={() => edit(entry)}><PencilSimpleIcon size={18} aria-hidden /></Button>
                    <Button variant="ghost" size="icon" className="h-11 w-11" id={`${entry.id}-delete`} aria-label="Delete" aria-labelledby={`${entry.id}-delete ${entry.id}-name`} onClick={() => { setDeleting(entry); setConfirming(true) }}><TrashIcon size={18} aria-hidden /></Button>
                  </li>
                ))}
              </ul>
            )}

            <p className="mb-4 text-[14px] text-ink-2">
              {saves
                ? <><strong className="font-semibold text-ink">Download your log every week.</strong> It&apos;s saved only in this browser, and nothing is sent to Cover Me or anyone else. Clearing your browser or closing a private window deletes it. Safari may delete it if you don&apos;t open this page for a week. The file opens in Excel, Google Sheets or Numbers.</>
                : <><strong className="font-semibold text-ink">Download your log before you leave.</strong> This browser won&apos;t keep it. The file opens in Excel, Google Sheets or Numbers.</>}
            </p>
            <div className="flex flex-wrap gap-3">
              <Button className="h-11 max-sm:w-full" disabled={!entries.length} onClick={() => download(entries, `work-search-log-${week.start}`)}><DownloadSimpleIcon size={16} weight="bold" aria-hidden />Download this week</Button>
              <Button variant="outline" className="h-11 max-sm:w-full" disabled={!entries.length} onClick={printSheet}><PrinterIcon size={16} weight="bold" aria-hidden />Print this week</Button>
              {log.entries.length > entries.length && <Button variant="outline" className="h-11 max-sm:w-full" onClick={() => download(log.entries, 'work-search-log-all-weeks')}><DownloadSimpleIcon size={16} weight="bold" aria-hidden />Download all weeks</Button>}
            </div>
          </>
        )}
      </Card>

      <DeleteDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Delete this activity?"
        description={deleting ? `${deleting.employer}, ${weekday(deleting.date)}. You can't undo this.` : ''}
        onDelete={remove}
        onClosed={() => heading.current?.focus()}
      />
      {week && createPortal(<PrintSheet week={week} entries={entries} />, document.body)}
    </div>
  )
}

const count = (n: number) => (n === 1 ? '1 activity' : `${n} activities`)

function Field({ id, text, children }: { id: string; text: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id} className="text-[14px] text-ink">{text}</Label>
      {children}
    </div>
  )
}

function Choice({ id, value, onChange, options }: { id: string; value: string; onChange: (v: string) => void; options: string[] }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id} className="h-11 [@media(pointer:coarse)]:text-base"><SelectValue placeholder="Choose one" /></SelectTrigger>
      <SelectContent>
        {options.map((o) => <SelectItem key={o} value={o} className="[@media(pointer:coarse)]:py-2.5 [@media(pointer:coarse)]:text-base">{o}</SelectItem>)}
      </SelectContent>
    </Select>
  )
}

function PrintSheet({ week, entries }: { week: Week; entries: Entry[] }) {
  return (
    <div className="print-sheet" aria-hidden>
      <p className="text-[20px] font-semibold">Work search log</p>
      <p className="mb-6 mt-1 text-[14px]">Week of {range(week)}</p>
      <p className="mb-6 text-[14px]">Name: ______________________________</p>
      <Table className="text-[12px]">
        <TableHeader>
          <TableRow>{LOG_COLUMNS.map(([key, text]) => <TableHead key={key} className="h-8 px-2 text-black">{text}</TableHead>)}</TableRow>
        </TableHeader>
        <TableBody>
          {entries.map((e) => (
            <TableRow key={e.id} className="break-inside-avoid">
              {LOG_COLUMNS.map(([key]) => <TableCell key={key} className={cn('p-2 align-top', key === 'date' ? 'whitespace-nowrap' : !['method', 'result'].includes(key) && '[overflow-wrap:anywhere]')}>{key === 'date' ? short(e.date, true) : e[key]}</TableCell>)}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
