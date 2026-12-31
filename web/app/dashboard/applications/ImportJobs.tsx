'use client'

import { memo, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { FileCsvIcon, UploadSimpleIcon } from '@phosphor-icons/react/dist/ssr'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { importJobs } from '@/lib/application-actions'
import { appliedAt, fromDay, postingHost, STAGE_LABEL } from '@/lib/applications'
import { decodeList, FIELDS, guessColumns, hasHeader, MAX_IMPORT, parseTable, readDates, readJobs, toTable, type Columns, type DayOrder, type Field, type ImportRow } from '@/lib/import-jobs'

const LABEL = 'text-[13px] font-medium normal-case tracking-normal text-ink'
const BOX = 'rounded-xl border-line bg-surface px-3.5 placeholder:text-subtle [@media(pointer:coarse)]:text-base'
const TICK = 'rounded-[4px]'
const MAX_FILE_BYTES = 5_000_000
const MAX_ROWS = 2_000
const PREVIEWED = 10
const FIELD_LABEL: Record<Field, string> = { title: 'Job title', company: 'Company', link: 'Link', date: 'Date applied', stage: 'Stage' }
const NOT_TEXT = "That isn't a CSV file. If it's an Excel or Numbers file, open it, select the rows with your jobs, copy them, and paste them below."

type Listed = ImportRow & { id: number }
type Outcome = { added: number; skipped: Listed[]; failed: Listed[]; unticked: number }

const REFUSED: Record<string, string> = {
  existing: 'Already in your list',
  repeat: 'The same job as another row in this import',
  limit: "Over today's limit of 500 imported jobs. Import it tomorrow",
  'Invalid link': "The link isn't a web address",
  'Invalid date': "We can't use this date",
  'Invalid title or company': "We can't save this job title or company",
}

const jobs = (n: number) => `${n.toLocaleString('en-US')} ${n === 1 ? 'job' : 'jobs'}`
const shownDay = (day: string, month: 'short' | 'long' = 'short') => fromDay(day)!.toLocaleDateString('en-US', { month, day: 'numeric', year: 'numeric' })

function localOrder(): DayOrder {
  const parts = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'numeric' }).formatToParts().map((p) => p.type)
  return parts.indexOf('day') < parts.indexOf('month') ? 'day' : 'month'
}

export function ImportJobs({ onAdded }: { onAdded: () => void }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [rows, setRows] = useState<string[][] | null>(null)
  const [header, setHeader] = useState(true)
  const [columns, setColumns] = useState<Columns>({ title: null, company: null, link: null, date: null, stage: null })
  const [prefer, setPrefer] = useState<DayOrder>('month')
  const [choices, setChoices] = useState<ReadonlyMap<number, boolean>>(new Map())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const id = useId()

  const step = outcome ? 'done' : rows ? 'check' : 'add'
  const shownStep = useRef(step)
  useEffect(() => {
    if (shownStep.current === step) return
    shownStep.current = step
    title.current?.focus()
    title.current?.closest('[role="dialog"]')?.scrollTo(0, 0)
  }, [step])

  const read = useMemo(() => {
    const { jobs, unsure } = readJobs((rows ?? []).slice(header ? 1 : 0), columns, prefer)
    return { unsure, list: jobs.map((job, id): Listed => ({ ...job, id })) }
  }, [rows, header, columns, prefer])
  const groups = useMemo(() => {
    const kind = (k: ImportRow['kind']) => read.list.filter((job) => job.kind === k)
    return { ready: kind('ready'), saved: kind('saved'), problem: kind('problem') }
  }, [read])
  const ticked = useMemo(() => {
    const first = new Set(groups.ready.slice(0, MAX_IMPORT).map((job) => job.id))
    return new Set(read.list.filter((job) => job.kind !== 'problem' && (choices.get(job.id) ?? first.has(job.id))).map((job) => job.id))
  }, [read, groups, choices])

  const named = columns.title !== null && columns.company !== null
  const counts = [
    `${jobs(groups.ready.length)} ready to add`,
    groups.saved.length > 0 && `${groups.saved.length} not applied to yet`,
    groups.problem.length > 0 && `${groups.problem.length} can't be added`,
  ].filter(Boolean).join(', ')
  const noDate = read.list.filter((job) => ticked.has(job.id) && !job.day).length

  function start(list: string) {
    const parsed = parseTable(list)
    const found = hasHeader(parsed)
    const problem = parsed.length === 0
      ? 'Paste your rows or choose a CSV file first.'
      : parsed[0].length < 2
        ? 'We found only one column. Put the job title and the company in separate columns, then copy the rows again.'
        : found && parsed.length === 1
          ? 'We found the column names but no jobs under them. Copy the rows with your jobs too.'
          : parsed.length > MAX_ROWS + 1
            ? `This list has ${parsed.length.toLocaleString('en-US')} rows. Import up to ${MAX_ROWS.toLocaleString('en-US')} at a time.`
            : ''
    setError(problem)
    if (problem) return
    setHeader(found)
    setColumns(guessColumns(parsed, found))
    setPrefer(localOrder())
    setChoices(new Map())
    setRows(parsed)
  }

  async function choose(chosen: File | undefined) {
    if (file.current) file.current.value = ''
    if (!chosen) return
    if (chosen.size > MAX_FILE_BYTES) return setError('That file is over 5 MB. Keep only the columns with your jobs, or paste the rows below.')
    let list: string | null
    try {
      list = decodeList(await chosen.arrayBuffer())
    } catch {
      return setError("We couldn't open that file. Try again, or paste the rows below.")
    }
    if (list === null) return setError(NOT_TEXT)
    setText(list)
    start(list)
  }

  function rename(on: boolean) {
    setHeader(on)
    setColumns(guessColumns(rows!, on))
    setChoices(new Map())
  }

  const tick = useMemo(() => (ids: number[], on: boolean) => {
    setError('')
    setChoices((was) => new Map([...was, ...ids.map((n) => [n, on] as const)]))
  }, [])

  async function submit() {
    if (saving || !named) return
    const chosen = read.list.filter((job) => ticked.has(job.id))
    if (chosen.length === 0) return setError('Tick at least one job to add.')
    if (chosen.length > MAX_IMPORT) return setError(`You can import ${MAX_IMPORT} jobs a day. Untick ${jobs(chosen.length - MAX_IMPORT)}.`)
    setError('')
    setSaving(true)
    try {
      const now = Date.now()
      const results = await importJobs(chosen.map(({ title, company, url, day, stage }, i) => ({ title, company, url, appliedAt: appliedAt(day, new Date(now - i)), stage })))
      const refused = chosen.flatMap((job, i) => {
        if (results[i] === 'added') return []
        const skip = results[i] === 'existing' || results[i] === 'repeat'
        return [{ skip, job: { ...job, kind: skip ? job.kind : 'problem' as const, notes: [REFUSED[results[i]] ?? "We couldn't save this row"] } }]
      })
      setOutcome({
        added: chosen.length - refused.length,
        skipped: refused.filter((r) => r.skip).map((r) => r.job),
        failed: [...refused.filter((r) => !r.skip).map((r) => r.job), ...groups.problem],
        unticked: read.list.length - chosen.length - groups.problem.length,
      })
    } catch {
      setError("We couldn't confirm the jobs were saved. Try again. Any that did save are skipped, so you won't get doubles.")
    } finally {
      setSaving(false)
      onAdded()
    }
  }

  function backToList(list: string) {
    setText(list)
    setRows(null)
    setOutcome(null)
    setError('')
  }

  const columnName = (i: number) => (header ? rows![0][i] : rows!.find((r) => r[i])?.[i].slice(0, 30)) || `Column ${i + 1}`
  const unused = rows ? rows[0].map((_, i) => i).filter((i) => !Object.values(columns).includes(i)) : []

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (saving) return
        setOpen(next)
        setError('')
        if (next && outcome) backToList('')
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" className="h-12 shrink-0 px-6 text-[15px] md:h-14"><UploadSimpleIcon size={16} weight="bold" aria-hidden />Import jobs</Button>
      </DialogTrigger>
      <DialogContent onInteractOutside={(e) => e.preventDefault()} className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl scroll-pb-24 grid-cols-[minmax(0,1fr)] overflow-y-auto max-sm:p-5">
        <DialogHeader className="pr-6 text-left">
          <DialogTitle ref={title} tabIndex={-1} className="focus:outline-none">
            {step === 'add' ? 'Import jobs' : step === 'check' ? 'Check your jobs' : outcome!.added > 0 ? `Added ${jobs(outcome!.added)}` : 'No new jobs added'}
          </DialogTitle>
          <DialogDescription>
            {step === 'add'
              ? `Add up to ${MAX_IMPORT} jobs a day from a spreadsheet, or from another tracker that lets you export or download your list. It uses none of your generations.`
              : step === 'check'
                ? `${named ? `${counts}. ` : ''}Nothing is saved until you press Add.`
                : [
                    outcome!.skipped.length > 0 && `${jobs(outcome!.skipped.length)} skipped.`,
                    outcome!.failed.length > 0 && `${jobs(outcome!.failed.length)} couldn't be added.`,
                    outcome!.unticked > 0 && `${jobs(outcome!.unticked)} left unticked.`,
                  ].filter(Boolean).join(' ') || "They're on your board and in your list."}
          </DialogDescription>
        </DialogHeader>

        {step === 'add' && (
          <div className="flex min-w-0 flex-col gap-4">
            <input ref={file} type="file" aria-label="CSV file" tabIndex={-1} className="hidden" accept=".csv,.tsv,.txt,.xlsx,.xls,.ods,.numbers,text/csv,text/plain" onChange={(e) => choose(e.target.files?.[0])} />
            <Button type="button" variant="outline" className="h-11" onClick={() => file.current?.click()}><FileCsvIcon size={18} aria-hidden />Choose a CSV file</Button>
            {error && <Problem>{error}</Problem>}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${id}-rows`} className={LABEL}>Or paste rows from Excel or Google Sheets</Label>
              <Textarea
                id={`${id}-rows`}
                rows={6}
                wrap="off"
                value={text}
                onChange={(e) => { setText(e.target.value); setError('') }}
                spellCheck={false}
                autoComplete="off"
                placeholder={'Job title\tCompany\nOffice Manager\tHarbor & Pine\nSales Assistant\tFernhill'}
                aria-describedby={`${id}-rows-note`}
                className={`max-h-60 [tab-size:36] ${BOX}`}
              />
              <p id={`${id}-rows-note`} className="text-[13px] text-ink-2">Each row needs a job title and a company. A link, a date and a stage are optional. Your list is read on this device, and only the jobs you tick are saved.</p>
            </div>
            <Footer>
              <DialogClose asChild><Button type="button" variant="outline">Cancel</Button></DialogClose>
              <Button type="button" onClick={() => start(text)}>Continue</Button>
            </Footer>
          </div>
        )}

        {step === 'check' && (
          <div className="flex min-w-0 flex-col gap-5">
            <fieldset className="flex min-w-0 flex-col gap-3">
              <legend className="mb-2 text-[13px] text-ink-2">{named ? 'Here is how we read your columns. Change any that are wrong.' : "We couldn't tell which column is which. Choose the ones with the job title and the company to see your jobs."}</legend>
              <div className="grid gap-x-3 gap-y-3 min-[360px]:grid-cols-2">
                {FIELDS.map((field) => {
                  const required = field === 'title' || field === 'company'
                  return (
                    <div key={field} className="flex min-w-0 flex-col gap-1.5">
                      <Label htmlFor={`${id}-${field}`} className={LABEL}>{FIELD_LABEL[field]}</Label>
                      <Select value={columns[field] === null ? (required ? '' : 'none') : String(columns[field])} onValueChange={(v) => { setError(''); setColumns({ ...columns, [field]: v === 'none' ? null : Number(v) }) }}>
                        <SelectTrigger id={`${id}-${field}`} aria-invalid={(required && columns[field] === null) || undefined} className={`h-11 min-w-0 text-left aria-[invalid=true]:border-destructive [&>span]:min-w-0 [&>span]:break-all ${BOX}`}><SelectValue placeholder="Choose one" /></SelectTrigger>
                        <SelectContent className="max-w-[calc(100vw-2rem)]">
                          {!required && <SelectItem value="none">Not in my list</SelectItem>}
                          {rows![0].map((_, i) => <SelectItem key={i} value={String(i)}>{columnName(i)}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  )
                })}
              </div>
              <div className="flex min-h-6 items-center gap-2.5">
                <Checkbox id={`${id}-header`} className={TICK} checked={header} onCheckedChange={(on) => rename(on === true)} />
                <Label htmlFor={`${id}-header`} className="text-[13px] font-normal normal-case tracking-normal text-ink">The first row is column names, not a job</Label>
              </div>
              {named && unused.length > 0 && <p className="text-[13px] text-ink-2 [overflow-wrap:anywhere]">Not imported: {unused.map(columnName).join(', ')}. Keep your own copy if you need {unused.length === 1 ? 'it' : 'them'}.</p>}
            </fieldset>

            {read.unsure && (
              <div className="flex flex-col gap-2.5 rounded-xl bg-brand-tint px-4 py-3">
                <p id={`${id}-order`} className="text-[13px] font-medium text-ink">Which date is {read.unsure} in your list?</p>
                <p className="text-[13px] text-ink-2">All the dates in your list are read the same way.</p>
                <RadioGroup aria-labelledby={`${id}-order`} value={prefer} onValueChange={(v) => setPrefer(v as DayOrder)} className="flex flex-wrap gap-x-5 gap-y-2">
                  {(['month', 'day'] as const).map((order) => {
                    const [date] = readDates([read.unsure!], order).dates
                    return (
                      <div key={order} className="flex min-h-6 items-center gap-2">
                        <RadioGroupItem id={`${id}-${order}`} value={order} />
                        <Label htmlFor={`${id}-${order}`} className="text-[13px] font-normal normal-case tracking-normal text-ink">{'day' in date ? shownDay(date.day, 'long') : order === 'month' ? 'Month first' : 'Day first'}</Label>
                      </div>
                    )
                  })}
                </RadioGroup>
              </div>
            )}

            {named && (
              <>
                <div aria-live="polite" className="flex flex-col gap-1 text-[13px] text-ink-2 empty:hidden">
                  {noDate > 0 && <p>{noDate === 1 ? '1 ticked job has no date, so it' : `${noDate.toLocaleString('en-US')} ticked jobs have no date, so they`} will say applied today.</p>}
                  {groups.ready.length > MAX_IMPORT && <p>You can import {MAX_IMPORT} jobs a day, so only the first {MAX_IMPORT} are ticked. Import the rest tomorrow.</p>}
                </div>
                <Group list={groups.problem} title={`${jobs(groups.problem.length)} can't be added`} note={`${!header && groups.problem[0]?.id === 0 ? 'If the first one is your column names, tick the box above. ' : ''}${ticked.size > 0 ? 'Add the others first, then you can fix these here.' : 'Press Back to fix these, or change a column above.'}`} />
                <Group list={groups.saved} title={`${jobs(groups.saved.length)} not applied to yet`} note="Cover Me tracks jobs you've applied to, so these are left out. Tick one to add it under Applied." ticked={ticked} onTick={tick} />
                <Group list={groups.ready} title={`${jobs(groups.ready.length)} ready to add`} note="Any that are already in your list are skipped." ticked={ticked} onTick={tick} />
              </>
            )}
            {error && <Problem>{error}</Problem>}
            <Footer>
              <Button type="button" variant="outline" disabled={saving} onClick={() => backToList(text)}>Back</Button>
              <Button type="button" onClick={submit} aria-disabled={saving || !named} className="aria-disabled:opacity-50">
                {saving ? <><Spinner className="size-3.5" />Adding</> : `Add ${jobs(named ? ticked.size : 0)}`}
              </Button>
            </Footer>
          </div>
        )}

        {step === 'done' && (
          <div className="flex min-w-0 flex-col gap-5">
            <Group list={outcome!.failed} title="Couldn't be added" note="You can edit them here and try again." />
            <Group list={outcome!.skipped} title="Skipped" />
            <Footer>
              <DialogClose asChild><Button type="button" variant={outcome!.failed.length > 0 ? 'outline' : 'default'}>Done</Button></DialogClose>
              {outcome!.failed.length > 0 && (
                <Button type="button" onClick={() => backToList(toTable([...(header ? [rows![0]] : []), ...outcome!.failed.map((job) => job.row)]))}>Fix these rows</Button>
              )}
            </Footer>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

function Problem({ children }: { children: ReactNode }) {
  return <p ref={(el) => el?.scrollIntoView({ block: 'nearest' })} role="alert" className="text-[13px] text-destructive [overflow-wrap:anywhere]">{children}</p>
}

function Footer({ children }: { children: ReactNode }) {
  return <DialogFooter className="sticky -bottom-6 z-10 -mx-6 -mb-6 flex-row justify-end gap-2 border-t border-line bg-background px-6 pb-6 pt-4 max-sm:-bottom-5 max-sm:-mx-5 max-sm:-mb-5 max-sm:px-5 max-sm:pb-5 sm:space-x-0">{children}</DialogFooter>
}

function Group({ list, title, note, ticked, onTick }: { list: Listed[]; title: string; note?: string; ticked?: ReadonlySet<number>; onTick?: (ids: number[], on: boolean) => void }) {
  const [all, setAll] = useState(false)
  const id = useId()
  if (list.length === 0) return null
  const on = list.filter((job) => ticked?.has(job.id)).length
  const shown = all || list.length <= PREVIEWED + 2 ? list : list.slice(0, PREVIEWED)
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <h3 id={id} className="text-[14px] font-semibold tracking-normal text-ink">{title}</h3>
        {onTick && list.length > 1 && (
          <Button type="button" variant="link" size="sm" className="h-auto shrink-0 p-0" onClick={() => onTick(list.map((job) => job.id), on < list.length)}>
            {on < list.length ? 'Tick all' : 'Untick all'}<span className="sr-only">, {title}</span>
          </Button>
        )}
      </div>
      {note && <p className="text-[13px] text-ink-2">{note}</p>}
      <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
        {shown.map((job) => <Row key={job.id} job={job} ticked={ticked && ticked.has(job.id)} onTick={onTick} />)}
      </ul>
      {shown.length < list.length && <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => setAll(true)}>Show all {list.length.toLocaleString('en-US')}</Button>}
    </section>
  )
}

const Row = memo(function Row({ job, ticked, onTick }: { job: Listed; ticked?: boolean; onTick?: (ids: number[], on: boolean) => void }) {
  const id = useId()
  const details = [job.company, job.kind !== 'saved' && STAGE_LABEL[job.stage], job.day && shownDay(job.day), postingHost(job.url)].filter(Boolean).join(' · ')
  const notes = job.kind === 'saved' && !ticked ? job.notes.slice(0, 1) : job.notes
  const tone = job.kind === 'problem' ? 'text-destructive' : ticked === undefined ? 'text-ink-2' : 'text-gap-ink'
  return (
    <li className="flex items-start gap-3 px-3.5 py-3">
      {ticked !== undefined && <Checkbox id={id} className={`mt-0.5 ${TICK}`} checked={ticked} onCheckedChange={(on) => onTick?.([job.id], on === true)} />}
      <Label htmlFor={ticked === undefined ? undefined : id} className="flex min-w-0 flex-1 flex-col gap-0.5 font-normal normal-case tracking-normal [overflow-wrap:anywhere]">
        <span className="text-[14px] font-medium leading-snug text-ink">{job.title || 'No job title'}</span>
        <span className="text-[13px] leading-snug text-ink-2">{details}</span>
        {notes.map((n) => <span key={n} className={`text-[13px] leading-snug ${tone}`}>{n}</span>)}
      </Label>
    </li>
  )
})
