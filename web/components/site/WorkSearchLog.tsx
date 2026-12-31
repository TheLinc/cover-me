'use client'

import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import Image from 'next/image'
import { CaretLeftIcon, CaretRightIcon, DownloadSimpleIcon, PencilSimpleIcon, PlusIcon, PrinterIcon, TrashIcon, WarningIcon } from '@phosphor-icons/react/dist/ssr'
import { DeleteDialog } from '@/app/dashboard/applications/DeleteDialog'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { EMPTY_LOG, blank, field, fieldLabel, inWeek, missing, parseLog, printedFields, shiftDays, shownFields, stateRule, toCsv, weekOf, type Entry, type FieldKey, type Log, type Week } from '@/lib/work-search-log'
import { STATES, type StateRule } from '@/lib/work-search-states'

const KEY = 'cm-work-search-log'
const SUMMARY: FieldKey[] = ['job', 'activity', 'method', 'result']

const today = () => {
  const now = new Date()
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
}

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

function download(entries: Entry[], state: string, name: string) {
  const url = URL.createObjectURL(new Blob([toCsv(entries, state)], { type: 'text/csv;charset=utf-8' }))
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
  const [message, setMessage] = useState('')
  const [deleting, setDeleting] = useState<Entry | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [editing, setEditing] = useState<Entry | null>(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    setLog(read() ?? EMPTY_LOG)
    setSaves(canStore())
    setDay(today())
  }, [])

  useEffect(() => {
    if (!saves) return
    const sync = (e: StorageEvent) => {
      if (e.key === KEY || e.key === null) setLog(read() ?? EMPTY_LOG)
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [saves])

  function change(edit: (log: Log) => Log) {
    // Read again first, so an entry added in another tab isn't overwritten (#542).
    const next = edit((saves && read()) || log || EMPTY_LOG)
    setLog(next)
    setSaves(write(next))
    return next
  }

  function save(entry: Entry) {
    const next = change((l) => ({
      ...l,
      entries: l.entries.some((x) => x.id === entry.id) ? l.entries.map((x) => (x.id === entry.id ? entry : x)) : [...l.entries, { ...entry, id: entry.id || `${Date.now()}-${Math.random()}` }],
    }))
    setDay(entry.date)
    return next
  }

  function add(entry: Entry) {
    const next = save(entry)
    const added = weekOf(entry.date, next.state)
    setMessage(`Added. ${count(inWeek(next.entries, added).length)} in the week of ${short(added.start)}.`)
  }

  function edit(entry: Entry) {
    setEditing(entry)
    setEditorOpen(true)
    setMessage('')
  }

  async function remove() {
    change((l) => ({ ...l, entries: l.entries.filter((x) => x.id !== deleting?.id) }))
    setMessage('')
    setConfirming(false)
  }

  const state = log?.state ?? ''
  const rule = stateRule(state)
  const week = log && day ? weekOf(day, state) : null
  const entries = log && week ? inWeek(log.entries, week) : []
  const tip = `Fill in what you know now and add the rest later.${rule?.asks ? ` We’ll list anything ${rule.name} asks for that is still blank.` : ''}`
  const thisWeek = week && today() >= week.start && today() <= week.end

  return (
    <div className="text-[15px] leading-[1.5]">
      {!saves && (
        <p role="alert" className="mb-4 flex gap-2.5 rounded-[12px] border border-destructive/25 bg-destructive/10 px-4 py-3 text-[14px] text-ink">
          <WarningIcon size={18} weight="bold" className="mt-0.5 shrink-0 text-destructive" aria-hidden />
          This browser won&apos;t let the page save. The log works until you close the page, but your entries won&apos;t be kept. Download them before you leave.
        </p>
      )}

      <Card className="mb-4 rounded-[16px] p-6 max-sm:p-4">
        <Field id="log-state" text="Which state pays your unemployment?">
          <Choice id="log-state" value={state} onChange={(v) => { change((l) => ({ ...l, state: v })); setMessage('') }} options={STATES.map((s) => s.name)} placeholder="Choose your state" disabled={!log} />
        </Field>
        {rule ? <Rule rule={rule} /> : <p className="mt-3 text-[14px] text-ink-2">Choose your state first. Then the log shows the details it asks for.</p>}
      </Card>

      <Card className="rounded-[16px] p-6 max-sm:p-4">
        <h3 className="text-[18px] font-semibold text-ink">Add a work search activity</h3>
        <p className="mb-4 mt-1 text-[14px] text-ink-2">{tip}</p>
        <fieldset disabled={!log} className="min-w-0">
          <EntryForm key={log ? 'ready' : 'loading'} start={blank(day)} state={state} onChange={() => setMessage('')} onSave={add}>
            <Button type="submit" className="h-11 max-sm:w-full"><PlusIcon size={16} weight="bold" aria-hidden />Add</Button>
            <p role="status" className="text-[14px] text-ink-2">{message}</p>
          </EntryForm>
        </fieldset>
      </Card>

      <Card className="mt-4 min-h-[320px] rounded-[16px] p-6 max-sm:p-4">
        {log && week && (
          <>
            <div className="flex items-center justify-between gap-2">
              <Button variant="outline" size="icon" className="h-11 w-11" aria-label="Previous week" onClick={() => setDay(shiftDays(day, -7))}><CaretLeftIcon size={16} weight="bold" aria-hidden /></Button>
              <div className="text-center" aria-live="polite">
                <h3 ref={heading} tabIndex={-1} className="text-balance text-[17px] font-semibold text-ink outline-none">{range(week)}</h3>
                <p className="text-[14px] text-ink-2">{count(entries.length)}{thisWeek ? ' this week' : ''}</p>
                {rule && <p className="text-[14px] text-ink-2">{state} rule: {lower(rule.week)}</p>}
              </div>
              <Button variant="outline" size="icon" className="h-11 w-11" aria-label="Next week" onClick={() => setDay(shiftDays(day, 7))}><CaretRightIcon size={16} weight="bold" aria-hidden /></Button>
            </div>

            {entries.length === 0 ? (
              <p className="my-6 rounded-[12px] bg-panel px-4 py-8 text-center text-ink-2">Nothing logged for this week yet.</p>
            ) : (
              <ul className="my-5 divide-y divide-line border-y border-line">
                {entries.map((entry) => {
                  const blanks = missing(entry, state)
                  return (
                  <li key={entry.id} className="flex items-start gap-2 py-3">
                    <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                      <p id={`${entry.id}-name`} className="font-semibold text-ink">{entry.employer}</p>
                      <p className="text-[14px] text-ink-2">{[weekday(entry.date), ...SUMMARY.map((k) => entry[k])].filter(Boolean).join(' · ')}</p>
                      {blanks.length > 0 && (
                        <>
                          <p className="mt-1 text-[14px] text-destructive">Still blank: {blanks.join(', ')}. {state} asks for {blanks.length > 1 ? 'these' : 'this'}.</p>
                          <Button variant="link" id={`${entry.id}-fill`} aria-labelledby={`${entry.id}-fill ${entry.id}-name`} className="h-auto p-0 text-[14px] underline max-sm:min-h-11" onClick={() => edit(entry)}>Add missing details</Button>
                        </>
                      )}
                    </div>
                    <Button variant="ghost" size="icon" className="h-11 w-11" id={`${entry.id}-edit`} aria-label="Edit" aria-labelledby={`${entry.id}-edit ${entry.id}-name`} onClick={() => edit(entry)}><PencilSimpleIcon size={18} aria-hidden /></Button>
                    <Button variant="ghost" size="icon" className="h-11 w-11" id={`${entry.id}-delete`} aria-label="Delete" aria-labelledby={`${entry.id}-delete ${entry.id}-name`} onClick={() => { setDeleting(entry); setConfirming(true) }}><TrashIcon size={18} aria-hidden /></Button>
                  </li>
                  )
                })}
              </ul>
            )}

            <p className="mb-4 text-[14px] text-ink-2">
              {saves
                ? <><strong className="font-semibold text-ink">Download your log every week.</strong> It&apos;s saved only in this browser, and nothing is sent to Cover Me or anyone else. Clearing your browser or closing a private window deletes it. Safari may delete it if you don&apos;t open this page for a week. Keep the file as your record, and use it when you report to your state. It opens in Excel, Google Sheets or Numbers.</>
                : <><strong className="font-semibold text-ink">Download your log before you leave.</strong> This browser won&apos;t keep it. Keep the file as your record, and use it when you report to your state. It opens in Excel, Google Sheets or Numbers.</>}
            </p>
            <div className="flex flex-wrap gap-3">
              <Button className="h-11 max-sm:w-full" disabled={!entries.length} onClick={() => download(entries, state, `work-search-log-${week.start}`)}><DownloadSimpleIcon size={16} weight="bold" aria-hidden />Download this week</Button>
              <Button variant="outline" className="h-11 max-sm:w-full" disabled={!entries.length} onClick={printSheet}><PrinterIcon size={16} weight="bold" aria-hidden />Print this week</Button>
              {log.entries.length > entries.length && <Button variant="outline" className="h-11 max-sm:w-full" onClick={() => download(log.entries, state, 'work-search-log-all-weeks')}><DownloadSimpleIcon size={16} weight="bold" aria-hidden />Download all weeks</Button>}
            </div>
          </>
        )}
      </Card>

      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent
          className="flex max-h-[calc(100dvh-2rem)] max-w-2xl flex-col gap-0 overflow-hidden p-0 focus:outline-none max-sm:w-[calc(100vw-2rem)]"
          onInteractOutside={(e) => e.preventDefault()}
          onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus() }}
          onCloseAutoFocus={(e) => { e.preventDefault(); document.getElementById(`${editing?.id}-edit`)?.focus() }}
        >
          <div className="border-b border-line py-5 pl-6 pr-12 max-sm:py-4 max-sm:pl-4">
            <DialogTitle className="text-[18px] text-ink">Edit this activity</DialogTitle>
            <DialogDescription className="mt-1 text-[14px] text-ink-2">{tip}</DialogDescription>
          </div>
          {editing && (
            <EntryForm key={editing.id} scrolls start={editing} state={state} onSave={(entry) => { save(entry); setEditorOpen(false) }}>
              <Button type="submit" className="h-11 max-sm:flex-1">Save changes</Button>
              <Button type="button" variant="ghost" className="h-11 max-sm:flex-1" onClick={() => setEditorOpen(false)}>Cancel</Button>
            </EntryForm>
          )}
        </DialogContent>
      </Dialog>
      <DeleteDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Delete this activity?"
        description={deleting ? `${deleting.employer}, ${weekday(deleting.date)}. You can't undo this.` : ''}
        onDelete={remove}
        onClosed={() => heading.current?.focus()}
      />
      {week && createPortal(<PrintSheet week={week} entries={entries} state={state} />, document.body)}
    </div>
  )
}

const lower = (text: string) => text[0].toLowerCase() + text.slice(1)
const count = (n: number) => (n === 1 ? '1 activity' : `${n} activities`)

function Rule({ rule }: { rule: StateRule }) {
  return (
    <div className="mt-4 text-[14px] text-ink-2">
      <p className="text-[16px] font-semibold text-ink">Each week: {lower(rule.week)}</p>
      <p className="mt-1">{rule.more} {rule.keep}</p>
      {rule.note && <p className="mt-2">{rule.note}</p>}
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
        {rule.links.map(([text, href]) => <a key={href} href={href} target="_blank" rel="noopener noreferrer" className="text-brand-strong underline underline-offset-[3px] hover:text-brand-deep max-sm:py-1.5">{text}</a>)}
      </p>
    </div>
  )
}

function EntryForm({ start, state, scrolls, onChange, onSave, children }: { start: Entry; state: string; scrolls?: boolean; onChange?: () => void; onSave: (entry: Entry) => void; children: React.ReactNode }) {
  const [draft, setDraft] = useState(start)
  const [used, setUsed] = useState<FieldKey[]>([])
  const form = useId()

  const set = (key: FieldKey) => (value: string) => {
    setDraft((d) => ({ ...d, [key]: value }))
    setUsed((keys) => [...keys, key])
    onChange?.()
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    const entry = Object.fromEntries(Object.entries(draft).map(([k, v]) => [k, v.trim()])) as Entry
    onSave(entry)
    if (entry.id) return
    setDraft(blank(entry.date))
    setUsed([])
  }

  return (
    <form onSubmit={submit} className={cn('flex flex-col', scrolls ? 'min-h-0' : 'gap-4')}>
      <div className={cn('grid items-end gap-4 sm:grid-cols-2', scrolls && 'relative overflow-y-auto [scrollbar-color:rgb(0_0_0/0.45)_transparent] [scrollbar-width:thin] px-6 py-5 max-sm:px-4')}>
        {shownFields(draft, state, used).map(({ key, note }) => {
          const { hint, options, type, inputMode } = field(key)
          const id = `${form}-${key}`
          return (
            <Field key={key} id={id} text={fieldLabel(key, draft)} note={note}>
              {options ? (
                <Choice id={id} value={draft[key]} onChange={set(key)} options={options} clearable={key !== 'activity'} />
              ) : (
                <Input
                  id={id}
                  type={type ?? 'text'}
                  inputMode={inputMode}
                  value={draft[key]}
                  onChange={(e) => set(key)(e.target.value)}
                  placeholder={hint}
                  autoComplete="off"
                  className="block h-11 min-w-0 appearance-none"
                  {...(key === 'date' && { required: true, min: '2000-01-01', max: '2099-12-31' })}
                  {...(key === 'employer' && { required: true, pattern: '.*\\S.*', title: 'Enter a name' })}
                />
              )}
            </Field>
          )
        })}
      </div>
      <div className={cn('flex flex-wrap items-center gap-3', scrolls && 'border-t border-line px-6 py-4 max-sm:px-4 max-sm:py-3')}>{children}</div>
    </form>
  )
}

function Field({ id, text, note, children }: { id: string; text: string; note?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id} className="text-[14px] text-ink">{text}{note && <span className="font-normal text-ink-2"> ({note})</span>}</Label>
      {children}
    </div>
  )
}

const CLEAR = 'Leave blank'

function Choice({ id, value, onChange, options, placeholder = 'Choose one', disabled, clearable }: { id: string; value: string; onChange: (v: string) => void; options: string[]; placeholder?: string; disabled?: boolean; clearable?: boolean }) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v === CLEAR ? '' : v)} disabled={disabled}>
      <SelectTrigger id={id} className="h-11 [@media(pointer:coarse)]:text-base"><SelectValue placeholder={placeholder} /></SelectTrigger>
      <SelectContent>
        {[...options, ...(clearable && value ? [CLEAR] : [])].map((o) => <SelectItem key={o} value={o} className="[@media(pointer:coarse)]:py-2.5 [@media(pointer:coarse)]:text-base">{o}</SelectItem>)}
      </SelectContent>
    </Select>
  )
}

const LINE = '____________________'

function PrintSheet({ week, entries, state }: { week: Week; entries: Entry[]; state: string }) {
  const lines = ['Name', ...(stateRule(state)?.lines?.split('|') ?? [])]
  return (
    <div className="print-sheet" aria-hidden>
      <div className="flex items-center justify-between gap-6">
        <p className="text-[20px] font-semibold">Work search log{state && `, ${state}`}</p>
        <p className="flex shrink-0 items-center gap-2 text-[13px]"><Image src="/logo.png" width={28} height={28} alt="" loading="eager" /><span className="font-semibold">Cover Me</span>cover-me.dev</p>
      </div>
      <p className="mb-4 mt-1 text-[14px]">Week of {range(week)}. Week ending {short(week.end, true)}.</p>
      <div className="mb-5 grid grid-cols-2 gap-x-6 gap-y-3 text-[13px]">{lines.map((l) => <p key={l}>{l}: {LINE}</p>)}</div>
      {entries.map((e, i) => (
        <div key={e.id} className="mb-3 break-inside-avoid border border-black p-3">
          <p className="mb-2 text-[13px] font-semibold">{i + 1}. {e.employer}</p>
          <dl className="grid grid-cols-3 gap-x-4 gap-y-1.5 text-[12px] leading-[1.35]">
            {printedFields(e, state).map((key) => (
              <div key={key} className="min-w-0 [overflow-wrap:anywhere]"><dt className="text-[11px]">{fieldLabel(key, e)}</dt><dd className="font-semibold">{value(e, key) || LINE}</dd></div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  )
}

function value(e: Entry, key: FieldKey): string {
  const { type } = field(key)
  if (!e[key]) return ''
  if (type === 'date') return short(e[key], true)
  if (type === 'datetime-local') return e[key].replace('T', ' ')
  return e[key]
}
