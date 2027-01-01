'use client'

import { Fragment, memo, useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { FileCsvIcon, PencilSimpleIcon, PlusIcon, UploadSimpleIcon, WarningIcon } from '@phosphor-icons/react/dist/ssr'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { importJobs } from '@/lib/application-actions'
import { appliedAt, fromDay, STAGE_LABEL, toDay } from '@/lib/applications'
import { decodeList, FIELDS, guessColumns, hasHeader, MAX_IMPORT, parseTable, readDates, readJobs, REQUIRED, toTable, type Columns, type DayOrder, type Field, type Fix, type ImportRow } from '@/lib/import-jobs'
import { AppliedDate } from './AppliedDate'

const LABEL = 'text-[13px] font-medium normal-case tracking-normal text-ink'
const BOX = 'rounded-xl border-line bg-surface px-3.5 placeholder:text-subtle [@media(pointer:coarse)]:text-base'
const CHECKBOX = 'rounded-[4px]'
const MAX_FILE_BYTES = 5_000_000
const MAX_ROWS = 2_000
const PREVIEWED = 10
const FIELD_LABEL: Record<Field, string> = { title: 'Job title', company: 'Company', link: 'Link', date: 'Date applied', stage: 'Stage' }
const FIELD_NAME: Record<Field, string> = { title: 'job title', company: 'company', link: 'link', date: 'date', stage: 'stage' }
const NOT_TEXT = "That isn't a CSV file. If it's an Excel or Numbers file, open it, select the rows with your jobs, copy them, and paste them below."

type Ask = { field: Field; value: string; fix: Fix; open: boolean }
type Listed = ImportRow & { id: number; was: ImportRow; asks: Ask[] }
type Outcome = { added: number; skipped: Listed[]; failed: Listed[]; rest: Listed[]; next: Listed[]; limited: boolean; left: number }

const REFUSED: Record<string, string> = {
  limit: "Over today's limit of 500 imported jobs. Import it tomorrow",
  'Invalid link': "The link isn't a web address",
  'Invalid date': "We can't use this date",
  'Invalid title or company': "We can't save this job title or company",
}

const SKIPPED: Record<string, [string, string]> = {
  existing: ['Already in Cover Me', 'This link is already in Cover Me'],
  repeat: ['Another row has the same title and company', 'Another row has the same link'],
}

const jobs = (n: number) => `${n.toLocaleString('en-US')} ${n === 1 ? 'job' : 'jobs'}`
const needsDetail = (job: ImportRow) => job.fix.length > 0 && job.kind !== 'saved'
const shownDay = (day: string, month: 'short' | 'long' = 'short') => fromDay(day)!.toLocaleDateString('en-US', { month, day: 'numeric', year: 'numeric' })

function localOrder(): DayOrder {
  const parts = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'numeric' }).formatToParts().map((p) => p.type)
  return parts.indexOf('day') < parts.indexOf('month') ? 'day' : 'month'
}

export function ImportJobs({ onSaved }: { onSaved: (added: number) => void }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [rows, setRows] = useState<string[][] | null>(null)
  const [original, setOriginal] = useState<string[][]>([])
  const [at, setAt] = useState<'add' | 'match' | 'fill' | 'check'>('add')
  const [goTo, setGoTo] = useState<{ job: number; field: Field } | null>(null)
  const [firstRow, setFirstRow] = useState<'names' | 'job' | null>(null)
  const [columns, setColumns] = useState<Columns>({ title: null, company: null, link: null, date: null, stage: null })
  const [picked, setPicked] = useState<ReadonlySet<Field>>(new Set())
  const [usual, setUsual] = useState<DayOrder>('month')
  const [dayOrder, setDayOrder] = useState<DayOrder | null>(null)
  const [choices, setChoices] = useState<ReadonlyMap<number, boolean>>(new Map())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const lastRead = useRef('')
  const title = useRef<HTMLHeadingElement>(null)
  const id = useId()

  const header = firstRow === 'names'
  const step = outcome ? 'done' : rows ? at : 'add'
  const shownStep = useRef(step)
  useEffect(() => {
    if (shownStep.current === step) return
    shownStep.current = step
    title.current?.closest('[role="dialog"]')?.scrollTo(0, 0)
    const field = step === 'fill' && goTo ? document.getElementById(fieldId(id, goTo.job, goTo.field)) : null
    ;(field ?? title.current)?.focus()
  }, [step, goTo, id])

  const before = useMemo(() => readJobs(original.slice(header ? 1 : 0), columns, usual, dayOrder), [original, header, columns, usual, dayOrder])
  const read = useMemo(() => {
    const now = readJobs((rows ?? []).slice(header ? 1 : 0), columns, usual, before.order)
    return {
      order: before.order,
      unsure: before.unsure,
      list: now.jobs.map((job, id): Listed => {
        const was = before.jobs[id]
        const asks = needsDetail(job) || needsDetail(was)
          ? FIELDS.flatMap((field): Ask[] => {
            const [open, first] = [job, was].map((j) => j.fix.find((f) => f.field === field))
            const fix = open ?? first
            return fix ? [{ field, fix, open: Boolean(open), value: job.row[columns[field]!] }] : []
          })
          : []
        return { ...job, id, was, asks }
      }),
    }
  }, [rows, before, header, columns, usual])
  const groups = useMemo(() => {
    const kind = (k: ImportRow['kind']) => read.list.filter((job) => job.kind === k)
    const toFill = read.list.filter((job) => job.asks.length > 0)
    const asked = toFill.findIndex((job) => job.id === goTo?.job)
    if (asked >= PREVIEWED) toFill.unshift(...toFill.splice(asked, 1))
    return { ready: kind('ready'), saved: kind('saved'), problem: kind('problem'), toFill }
  }, [read, goTo])
  const selected = useMemo(() => {
    const first = new Set(groups.ready.slice(0, MAX_IMPORT).map((job) => job.id))
    return new Set(read.list.filter((job) => job.kind !== 'problem' && (choices.get(job.id) ?? first.has(job.id))).map((job) => job.id))
  }, [read, groups, choices])

  const missing = REQUIRED.filter((field) => columns[field] === null)
  function start(list: string) {
    if (rows && list === lastRead.current) {
      setError('')
      return setAt('match')
    }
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
    setFirstRow(found ? 'names' : null)
    setColumns(guessColumns(parsed, found))
    setPicked(new Set())
    setUsual(localOrder())
    setDayOrder(null)
    show(parsed, list, 'match')
  }

  function show(table: string[][], list: string, next: 'match' | 'fill' | 'check') {
    lastRead.current = list
    setText(list)
    setRows(table)
    setOriginal(table)
    setAt(next)
    setGoTo(null)
    setOutcome(null)
    setError('')
    setChoices(new Map())
  }

  function goOn() {
    const table = [...(header ? [rows![0]] : []), ...outcome!.next.map((job) => job.row)]
    setDayOrder(read.order)
    show(table, toTable(table), outcome!.next.some((job) => required(job).length > 0) ? 'fill' : 'check')
  }

  function reset() {
    setText('')
    setRows(null)
    setOutcome(null)
  }

  function edit(job: Listed, field: Field, value: string) {
    const table = rows!.map((row, i) => (i === job.id + (header ? 1 : 0) ? row.map((cell, c) => (c === columns[field] ? value : cell)) : row))
    setError('')
    setRows(table)
    lastRead.current = toTable(table)
    setText(lastRead.current)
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

  function sayFirstRow(is: 'names' | 'job') {
    setError('')
    setFirstRow(is)
    const guess = guessColumns(rows!, is === 'names')
    const used = Object.values(columns)
    setColumns(Object.fromEntries(FIELDS.map((field) => [field, picked.has(field) || used.includes(guess[field]) ? columns[field] : columns[field] ?? guess[field]])) as Columns)
    const shift = (header ? 1 : 0) - (is === 'names' ? 1 : 0)
    setChoices((was) => new Map([...was].flatMap(([row, on]) => (on ? [] : [[row + shift, on] as const]))))
  }

  function pick(field: Field, column: number | null) {
    setError('')
    setColumns({ ...columns, [field]: column })
    setPicked(new Set([...picked, field]))
    setChoices((was) => new Map([...was].filter(([, on]) => !on)))
    if (field === 'date') setDayOrder(null)
  }

  function matched() {
    const problem = asksFirstRow && !firstRow
      ? 'Tell us whether the first row is a job.'
      : missing.length > 0
        ? `Pick a column for ${missing.map((field) => FIELD_LABEL[field]).join(' and for ')} first.`
        : read.list.length === 0
          ? 'We found the column names but no jobs under them. Copy the rows with your jobs too.'
          : ''
    setError(problem)
    if (!problem) {
      setGoTo(null)
      return setAt(groups.toFill.length > 0 ? 'fill' : 'check')
    }
    if (asksFirstRow && !firstRow) document.getElementById(`${id}-first-job`)?.focus()
  }

  const select = useCallback<Select>((ids, on) => {
    setError('')
    setChoices((was) => {
      const next = new Map(was)
      for (const n of ids) if (on === 'default') next.delete(n); else next.set(n, on)
      return next
    })
  }, [])

  async function submit() {
    if (saving) return
    const chosen = read.list.filter((job) => selected.has(job.id))
    if (chosen.length === 0) return setError(groups.ready.length + groups.saved.length > 0 ? 'Select at least one job to add.' : 'Fill in the missing details first.')
    if (chosen.length > MAX_IMPORT) return setError(`You can import ${MAX_IMPORT} jobs a day. Unselect ${jobs(chosen.length - MAX_IMPORT)}.`)
    setError('')
    setSaving(true)
    let added = 0
    try {
      const now = new Date()
      const results = await importJobs(chosen.map(({ title, company, url, day, stage }, i) => {
        const applied = appliedAt(day, now)
        return { title, company, url, appliedAt: applied && new Date(Date.parse(applied) - i).toISOString(), stage }
      }))
      const refused = chosen.flatMap((job, i) => {
        if (results[i] === 'added') return []
        const skip = SKIPPED[results[i]]
        return [{ skip: Boolean(skip), job: { ...job, notes: [skip?.[job.url ? 1 : 0] ?? REFUSED[results[i]] ?? "We couldn't save this row"] } }]
      })
      const failed = [...refused.filter((r) => !r.skip).map((r) => r.job), ...groups.problem.map((job) => ({ ...job, notes: job.fix.filter((f) => REQUIRED.includes(f.field)).map((f) => said([f])) }))]
      const rest = groups.ready.filter((job) => !selected.has(job.id) && !choices.has(job.id))
      added = chosen.length - refused.length
      const limited = added === MAX_IMPORT || results.includes('limit')
      setOutcome({
        added,
        skipped: refused.filter((r) => r.skip).map((r) => r.job),
        failed,
        rest,
        limited,
        next: limited ? groups.problem : [...failed, ...rest],
        left: read.list.length - chosen.length - groups.problem.length - rest.length,
      })
    } catch {
      setError("We couldn't confirm the jobs were saved. Try again. Any that did save are skipped, so you won't get doubles.")
    } finally {
      setSaving(false)
      onSaved(added)
    }
  }

  const columnName = (i: number) => (header ? rows![0][i] : rows!.find((r) => r[i])?.[i].slice(0, 30)) || `Column ${i + 1}`
  const sample = (i: number) => [...original.slice(1), ...rows!.slice(1), ...(header ? [] : original.slice(0, 1))].find((r) => r[i])?.[i].slice(0, 60) ?? ''
  const asksFirstRow = useMemo(() => !hasHeader(original), [original])
  const unused = rows ? rows[0].map((_, i) => i).filter((i) => !Object.values(columns).includes(i)) : []

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (saving) return
        setOpen(next)
        setError('')
        if (next && outcome) reset()
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" className="h-12 shrink-0 px-6 text-[15px] md:h-14"><UploadSimpleIcon size={16} weight="bold" aria-hidden />Import jobs</Button>
      </DialogTrigger>
      <DialogContent onInteractOutside={(e) => e.preventDefault()} className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl scroll-pb-24 grid-cols-[minmax(0,1fr)] overflow-y-auto max-sm:p-5">
        <DialogHeader className="pr-6 text-left">
          <DialogTitle ref={title} tabIndex={-1} className="focus:outline-none">
            {step === 'add' ? 'Import jobs' : step === 'match' ? 'Match your columns' : step === 'fill' ? "Fill in what's missing" : step === 'check' ? 'Check your jobs' : outcome!.added > 0 ? `Added ${jobs(outcome!.added)}` : 'No new jobs added'}
          </DialogTitle>
          <DialogDescription aria-live="polite">
            {step === 'add'
              ? `Add up to ${MAX_IMPORT} jobs a day from a spreadsheet, or from another tracker that lets you export or download your list. It uses none of your generations.`
              : step === 'match'
                ? 'Check that each example fits its label. If one is wrong, pick a different column.'
                : step === 'fill'
                  ? `${read.list.length === 1 ? 'This job' : `${groups.toFill.length.toLocaleString('en-US')} of your ${jobs(read.list.length)}`} ${groups.toFill.length === 1 ? 'needs a detail. You can skip it.' : `need a detail. You can skip ${groups.toFill.length === 2 ? 'either one' : 'any of them'}.`}`
                  : step === 'check'
                    ? 'Nothing is saved until you press Add. Jobs already in Cover Me are skipped.'
                    : [
                    outcome!.skipped.length > 0 && `${jobs(outcome!.skipped.length)} skipped.`,
                    outcome!.failed.length > 0 && `${jobs(outcome!.failed.length)} couldn't be added.`,
                    outcome!.rest.length > 0 && (outcome!.limited ? `${jobs(outcome!.rest.length)} over today's limit. Import the same list tomorrow to add them.` : `${jobs(outcome!.rest.length)} still to add.`),
                    outcome!.left > 0 && `${jobs(outcome!.left)} not selected.`,
                  ].filter(Boolean).join(' ') || "They're on your board and in your list."}
          </DialogDescription>
        </DialogHeader>

        {step === 'add' && (
          <div className="flex min-w-0 flex-col gap-4">
            <input ref={file} type="file" aria-label="CSV file" tabIndex={-1} className="hidden" accept=".csv,.tsv,.txt,.xlsx,.xls,.ods,.numbers,text/csv,text/plain" onChange={(e) => choose(e.target.files?.[0])} />
            <Button type="button" variant="outline" className="h-11" onClick={() => file.current?.click()}><FileCsvIcon size={18} aria-hidden />Choose a CSV file</Button>
            <Button asChild variant="link" size="sm" className="-mt-2 h-auto min-h-6 self-center p-0 text-[13px]"><a href="/import-example.csv" download="job-list-example.csv">Download an example file</a></Button>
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
              <p id={`${id}-rows-note`} className="text-[13px] text-ink-2">Each row needs a job title and a company. A link, a date and a stage are optional. Your list is read on this device, and only the jobs you select are saved.</p>
            </div>
            <Footer>
              <DialogClose asChild><Button type="button" variant="outline">Cancel</Button></DialogClose>
              <Button type="button" onClick={() => start(text)}>Continue</Button>
            </Footer>
          </div>
        )}

        {step === 'match' && (
          <div className="flex min-w-0 flex-col gap-5">
            {asksFirstRow && (
              <Question id={`${id}-first`} title="Is the first row of your list a job?" note={rows![0].filter(Boolean).join(', ').slice(0, 120)} value={firstRow ?? ''} onChange={(v) => sayFirstRow(v as 'names' | 'job')} error={firstRow ? '' : error} options={[['job', "Yes, it's a job"], ['names', "No, it's column names"]]} />
            )}
            <div className="grid grid-cols-2 items-center max-[359px]:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] max-[359px]:gap-x-2 gap-x-3 gap-y-1.5 sm:grid-cols-[6.5rem_minmax(0,1fr)_minmax(0,1fr)] sm:gap-y-2.5">
              <p className="text-[13px] text-ink-2 sm:col-start-2">Your column</p>
              <p className="text-[13px] text-ink-2">Example from your list</p>
              {FIELDS.map((field) => {
                const column = columns[field]
                const required = REQUIRED.includes(field)
                return (
                  <Fragment key={field}>
                    <Label htmlFor={`${id}-${field}`} className={`max-sm:col-span-2 max-sm:mt-2 ${LABEL}`}>{FIELD_LABEL[field]}</Label>
                    <Select value={column === null ? (required ? '' : 'none') : String(column)} onValueChange={(v) => pick(field, v === 'none' ? null : Number(v))}>
                      <SelectTrigger id={`${id}-${field}`} aria-describedby={`${id}-${field}-sample`} aria-invalid={(error !== '' && firstRow !== null && missing.includes(field)) || undefined} className={`h-11 min-w-0 text-left aria-[invalid=true]:border-destructive [&>span]:min-w-0 [&>span]:break-all ${BOX} max-[359px]:px-2.5`}><SelectValue placeholder="Choose one" /></SelectTrigger>
                      <SelectContent className="max-w-[calc(100vw-2rem)]">
                        {!required && <SelectItem value="none">Not in my list</SelectItem>}
                        {rows![0].map((_, i) => <SelectItem key={i} value={String(i)}>{columnName(i)}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <p id={`${id}-${field}-sample`} className="line-clamp-2 min-w-0 text-[14px] leading-snug text-ink [overflow-wrap:anywhere]">{column !== null && (sample(column) || <span className="text-ink-2">This column is empty</span>)}</p>
                  </Fragment>
                )
              })}
            </div>
            {read.unsure && (
              <Question id={`${id}-order`} title={`Which date is ${read.unsure} in your list?`} note="We'll read all your dates this way." value={read.order} onChange={(v) => setDayOrder(v as DayOrder)} options={(['month', 'day'] as const).map((order) => {
                const [date] = readDates([read.unsure!], order, order).dates
                return [order, 'day' in date ? shownDay(date.day, 'long') : order === 'month' ? 'Month first' : 'Day first']
              })} />
            )}
            {!asksFirstRow && (
              <div className="flex min-h-6 items-center gap-2.5">
                <Checkbox id={`${id}-header`} className={CHECKBOX} checked={header} onCheckedChange={(on) => sayFirstRow(on === true ? 'names' : 'job')} />
                <Label htmlFor={`${id}-header`} className="text-[13px] font-normal normal-case tracking-normal text-ink">The first row is column names, not a job</Label>
              </div>
            )}
            {missing.length === 0 && unused.length > 0 && <p className="text-[13px] text-ink-2 [overflow-wrap:anywhere]">Not imported: {unused.map(columnName).join(', ')}. Keep your own copy if you need {unused.length === 1 ? 'it' : 'them'}.</p>}
            {error && firstRow && <Problem>{error}</Problem>}
            <Footer>
              <Button type="button" variant="outline" onClick={() => { setError(''); setAt('add') }}>Back</Button>
              <Button type="button" onClick={matched}>Continue</Button>
            </Footer>
          </div>
        )}

        {step === 'fill' && (
          <div className="flex min-w-0 flex-col gap-5">
            <ShowSome list={groups.toFill} className="flex flex-col gap-3">
              {(job) => <ToFill key={job.id} job={job} id={id} onEdit={edit} />}
            </ShowSome>
            <Footer>
              <Button type="button" variant="outline" onClick={() => setAt('match')}>Back</Button>
              <Button type="button" onClick={() => setAt('check')}>Continue</Button>
            </Footer>
          </div>
        )}

        {step === 'check' && (
          <div className="flex min-w-0 flex-col gap-6">
            {groups.problem.length > 0 && (
              <Section title={needs(groups.problem)} note={`Until then, ${groups.problem.length === 1 ? "it's" : "they're"} left out.`}>
                <ShowSome list={groups.problem} most={3} className="flex flex-col gap-3">
                  {(job) => <Needs key={job.id} job={job} disabled={saving} onFill={(field) => { setError(''); setGoTo({ job: job.id, field }); setAt('fill') }} />}
                </ShowSome>
              </Section>
            )}
            {groups.ready.length > 0 && (
              <Section title="Jobs to add" note={groups.ready.length > MAX_IMPORT && `You can import ${MAX_IMPORT} jobs a day, so only the first ${MAX_IMPORT} are selected. Bring this list back tomorrow for the rest.`}>
                <Choices list={groups.ready} selected={selected} onSelect={select} />
              </Section>
            )}
            {groups.saved.length > 0 && <Section title="Not applied to yet"><Choices list={groups.saved} selected={selected} onSelect={select} /></Section>}
            {error && <Problem>{error}</Problem>}
            <Footer>
              <Button type="button" variant="outline" disabled={saving} onClick={() => { setError(''); setGoTo(null); setAt(groups.toFill.length > 0 ? 'fill' : 'match') }}>Back</Button>
              <Button type="button" onClick={submit} aria-disabled={saving} className="aria-disabled:opacity-50">
                {saving ? <><Spinner className="size-3.5" />Adding</> : selected.size > 0 ? `Add ${jobs(selected.size)}` : 'Add jobs'}
              </Button>
            </Footer>
          </div>
        )}

        {step === 'done' && (
          <div className="flex min-w-0 flex-col gap-5">
            <Result list={outcome!.failed} title="Couldn't be added" />
            <Result list={outcome!.skipped} title="Skipped" />
            <Footer>
              <DialogClose asChild><Button type="button" variant={outcome!.next.length > 0 ? 'outline' : 'default'}>Done</Button></DialogClose>
              {outcome!.next.length > 0 && (
                <Button type="button" onClick={goOn}>{outcome!.next.some((job) => required(job).length > 0) ? 'Fix these jobs' : `Go on with ${jobs(outcome!.next.length)}`}</Button>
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

function Question({ id, title, note, error, value, onChange, options }: { id: string; title: string; note: string; error?: string; value: string; onChange: (value: string) => void; options: [value: string, label: string][] }) {
  return (
    <div className="flex flex-col gap-2.5 rounded-xl bg-brand-tint px-4 py-3">
      <p id={id} className="text-[13px] font-medium text-ink">{title}</p>
      <p id={`${id}-note`} className="text-[13px] text-ink-2 [overflow-wrap:anywhere]">{note}</p>
      <RadioGroup aria-labelledby={id} aria-invalid={error ? true : undefined} aria-describedby={`${id}-note`} value={value} onValueChange={onChange} className="flex flex-wrap gap-x-5 gap-y-2">
        {options.map(([option, label]) => (
          <div key={option} className="flex min-h-6 items-center gap-2">
            <RadioGroupItem id={`${id}-${option}`} value={option} />
            <Label htmlFor={`${id}-${option}`} className="text-[13px] font-normal normal-case tracking-normal text-ink">{label}</Label>
          </div>
        ))}
      </RadioGroup>
      {error && <Problem>{error}</Problem>}
    </div>
  )
}

function Footer({ children }: { children: ReactNode }) {
  return <DialogFooter className="sticky -bottom-6 z-10 -mx-6 -mb-6 flex-row justify-end gap-2 border-t border-line bg-background px-6 pb-6 pt-4 max-sm:-bottom-5 max-sm:-mx-5 max-sm:-mb-5 max-sm:px-5 max-sm:pb-5 sm:space-x-0">{children}</DialogFooter>
}

type Select = (ids: number[], on: boolean | 'default') => void

const fieldId = (id: string, job: number, field: Field) => `${id}-fill-${job}-${field}`
const said = (fixes: Fix[]) => (fixes.length > 1 ? `Check ${fixes.length} details` : `${fixes[0].missing ? 'No' : 'Check'} ${FIELD_NAME[fixes[0].field]}`)
const required = (job: ImportRow) => job.fix.filter((f) => REQUIRED.includes(f.field))
const heading = (job: ImportRow) => job.title || job.company || 'Untitled job'
const details = (job: ImportRow, day: string) => !job.title && !job.company ? job.row.filter(Boolean).join(' · ').slice(0, 120) : [job.title && job.company, job.saved || STAGE_LABEL[job.stage], job.day ? shownDay(job.day) : day].filter(Boolean).join(' · ')

function needs(list: ImportRow[]) {
  const kinds = new Set(list.map((job) => said(required(job))))
  const [only] = required(list[0])
  return `${jobs(list.length)} ${list.length === 1 ? 'needs' : 'need'} a ${kinds.size === 1 && required(list[0]).length === 1 && only.missing ? FIELD_NAME[only.field] : 'detail'}`
}

function Section({ title, note, children }: { title: string; note?: string | false; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-2">
      <h3 id={id} className="text-[14px] font-semibold tracking-normal text-ink">{title}</h3>
      {note && <p className="text-[13px] text-ink-2">{note}</p>}
      {children}
    </section>
  )
}

function ShowSome({ list, most = PREVIEWED, before, className, children }: { list: Listed[]; most?: number; before?: ReactNode; className: string; children: (job: Listed) => ReactNode }) {
  const [all, setAll] = useState(false)
  const shownList = useRef<HTMLUListElement>(null)
  const shown = all || list.length <= most + 2 ? list : list.slice(0, most)
  function showAll() {
    const next = shownList.current!.childElementCount
    setAll(true)
    requestAnimationFrame(() => {
      const row = shownList.current?.children[next] as HTMLElement | undefined
      const first = row?.querySelector<HTMLElement>('button, input') ?? row
      first?.focus()
    })
  }
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <ul ref={shownList} className={className}>{before}{shown.map(children)}</ul>
      {shown.length < list.length && <Button type="button" variant="outline" size="sm" className="self-start" onClick={showAll}>Show all {list.length.toLocaleString('en-US')}</Button>}
    </div>
  )
}

function Warning({ fixes, hidden }: { fixes: Fix[]; hidden?: boolean }) {
  return <Badge variant="warning" className={`shrink-0 whitespace-nowrap ${hidden ? 'invisible' : ''}`}><WarningIcon size={13} weight="bold" aria-hidden />{said(fixes)}</Badge>
}

const CARD = 'rounded-xl border border-line bg-surface'
const TITLE = 'min-w-0 text-[14px] font-medium leading-5 text-ink [overflow-wrap:anywhere]'
const DETAILS = 'text-[13px] leading-snug text-ink-2 [overflow-wrap:anywhere]'

function ToFill({ job, id, onEdit }: { job: Listed; id: string; onEdit: (job: Listed, field: Field, value: string) => void }) {
  const open = job.asks.filter((ask) => ask.open)
  const name = heading(job.was)
  return (
    <li className={`flex flex-col gap-4 px-4 py-3.5 ${CARD}`}>
      <div className="flex flex-col gap-0.5">
        <div className="flex min-h-6 items-start justify-between gap-x-3 gap-y-1 max-[359px]:flex-wrap">
          <h3 className={`tracking-normal ${TITLE}`}>{name}</h3>
          <Warning fixes={(open.length > 0 ? open : job.asks).map((ask) => ask.fix)} hidden={open.length === 0} />
        </div>
        <p className={DETAILS}>{details(job.was, '')}</p>
      </div>
      {job.asks.map(({ field, value, fix, open }) => {
        const box = fieldId(id, job.id, field)
        const label = `${FIELD_LABEL[field]}${name === 'Untitled job' ? '' : ` for ${name}`}`
        return (
          <div key={field} className="flex flex-col gap-1">
            <Label htmlFor={box} className={LABEL}>{FIELD_LABEL[field]}{!REQUIRED.includes(field) && <span className="font-normal text-ink-2"> (optional)</span>}</Label>
            <p id={`${box}-hint`} className={`${DETAILS} ${open ? '' : 'invisible'}`}>{fix.hint}</p>
            <div className="mt-1 flex flex-col">
              {field === 'date'
                ? <AppliedDate id={box} label={label} date={open ? undefined : fromDay(job.day)} onPick={(date) => onEdit(job, field, toDay(date))} describedBy={open ? `${box}-hint` : undefined} />
                : <Input id={box} aria-label={label} aria-describedby={open ? `${box}-hint` : undefined} value={value} autoComplete="off" {...(field === 'link' && { inputMode: 'url', autoCapitalize: 'none', spellCheck: false })} onChange={(e) => onEdit(job, field, e.target.value)} className={`h-11 ${BOX}`} />}
            </div>
          </div>
        )
      })}
    </li>
  )
}

function Needs({ job, disabled, onFill }: { job: Listed; disabled: boolean; onFill: (field: Field) => void }) {
  const fixes = required(job)
  const missing = fixes.every((f) => f.missing)
  const Icon = missing ? PlusIcon : PencilSimpleIcon
  return (
    <li className={`flex flex-col px-4 py-3.5 ${CARD}`}>
      <div className="flex min-h-6 items-start justify-between gap-x-3 gap-y-1 max-[359px]:flex-wrap">
        <span className={TITLE}>{heading(job)}</span>
        <Warning fixes={fixes} />
      </div>
      <span className={DETAILS}>{details(job, '')}</span>
      <Button type="button" variant="outline" disabled={disabled} onClick={() => onFill(fixes[0].field)} className="mt-3 w-full border-brand bg-brand-tint font-semibold text-brand-ink hover:border-brand-strong">
        <Icon size={15} weight="bold" aria-hidden />{missing ? 'Add' : 'Fix'} {fixes.length > 1 ? 'details' : FIELD_NAME[fixes[0].field]}<span className="sr-only"> for {heading(job)}</span>
      </Button>
    </li>
  )
}

const CHOICE = 'flex cursor-pointer items-start gap-3 px-4 py-3 font-normal normal-case tracking-normal'

function Choices({ list, selected, onSelect }: { list: Listed[]; selected: ReadonlySet<number>; onSelect: Select }) {
  const id = useId()
  const on = list.filter((job) => selected.has(job.id)).length
  const ready = list[0].kind === 'ready'
  const full = on >= (ready ? Math.min(list.length, MAX_IMPORT) : list.length)
  return (
    <ShowSome
      list={list}
      className={`divide-y divide-line overflow-hidden ${CARD}`}
      before={list.length > 1 && (
        <li className="bg-paper">
          <Label htmlFor={id} className={CHOICE}>
            <span className="flex h-5 items-center"><Checkbox id={id} className={CHECKBOX} checked={on === list.length ? true : on > 0 ? 'indeterminate' : false} onCheckedChange={() => onSelect(list.map((job) => job.id), full ? false : ready ? 'default' : true)} /></span>
            <span className="flex flex-1 flex-wrap justify-between gap-x-3 leading-5">
              <span className="text-[14px] font-semibold text-ink">Select all</span>
              <span className="text-[13px] text-ink-2">{on.toLocaleString('en-US')} of {list.length.toLocaleString('en-US')} selected</span>
            </span>
          </Label>
        </li>
      )}
    >
      {(job) => <Choice key={job.id} job={job} selected={selected.has(job.id)} onSelect={onSelect} />}
    </ShowSome>
  )
}

const Choice = memo(function Choice({ job, selected, onSelect }: { job: Listed; selected: boolean; onSelect: Select }) {
  const id = useId()
  const waiting = job.saved !== '' && !selected
  return (
    <li>
      <Label htmlFor={id} className={CHOICE}>
        <span className="flex h-5 items-center"><Checkbox id={id} className={CHECKBOX} checked={selected} onCheckedChange={(on) => onSelect([job.id], on === true)} /></span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex items-start justify-between gap-x-3 gap-y-1 max-[359px]:flex-wrap">
            <span className={TITLE}>{job.title}</span>
            {job.saved && <Badge variant="secondary" className="max-w-[9rem] shrink-0 font-medium"><span className="truncate">{job.saved}</span></Badge>}
          </span>
          <span className={DETAILS}>{waiting ? `${job.company} · Select it to add it as Applied` : details({ ...job, saved: '' }, 'Today')}</span>
          {!waiting && job.notes.map((note) => <span key={note} className={DETAILS}>{note}</span>)}
        </span>
      </Label>
    </li>
  )
})

function Result({ list, title }: { list: Listed[]; title: string }) {
  if (list.length === 0) return null
  return (
    <Section title={title}>
      <ShowSome list={list} className={`divide-y divide-line ${CARD}`}>
        {(job) => (
          <li key={job.id} tabIndex={-1} className="flex flex-col gap-0.5 px-4 py-3 focus:outline-none">
            <span className={TITLE}>{heading(job)}</span>
            <span className={DETAILS}>{details(job, '')}</span>
            {job.notes.map((note) => <span key={note} className={DETAILS}>{note}</span>)}
          </li>
        )}
      </ShowSome>
    </Section>
  )
}
