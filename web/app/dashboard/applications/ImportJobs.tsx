'use client'

import { Fragment, memo, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { FileCsvIcon, UploadSimpleIcon } from '@phosphor-icons/react/dist/ssr'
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
import { appliedAt, fromDay, postingHost, STAGE_LABEL } from '@/lib/applications'
import { decodeList, FIELDS, guessColumns, hasHeader, MAX_IMPORT, parseTable, readDates, readJobs, toTable, type Columns, type DayOrder, type Field, type ImportRow } from '@/lib/import-jobs'

const LABEL = 'text-[13px] font-medium normal-case tracking-normal text-ink'
const BOX = 'rounded-xl border-line bg-surface px-3.5 placeholder:text-subtle [@media(pointer:coarse)]:text-base'
const TICK = 'rounded-[4px]'
const MAX_FILE_BYTES = 5_000_000
const MAX_ROWS = 2_000
const PREVIEWED = 10
const FIELD_LABEL: Record<Field, string> = { title: 'Job title', company: 'Company', link: 'Link', date: 'Date applied', stage: 'Stage' }
const REQUIRED: Field[] = ['title', 'company']
const NOT_TEXT = "That isn't a CSV file. If it's an Excel or Numbers file, open it, select the rows with your jobs, copy them, and paste them below."

type Listed = ImportRow & { id: number; typed?: { field: Field; value: string }[] }
type Outcome = { added: number; skipped: Listed[]; failed: Listed[]; rest: Listed[]; next: Listed[]; limited: boolean; unticked: number }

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
  const [at, setAt] = useState<'add' | 'match' | 'check'>('add')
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
    title.current?.focus()
    title.current?.closest('[role="dialog"]')?.scrollTo(0, 0)
  }, [step])

  const read = useMemo(() => {
    const from = header ? 1 : 0
    const before = readJobs(original.slice(from), columns, usual, dayOrder)
    const { jobs, order, unsure } = readJobs((rows ?? []).slice(from), columns, usual, before.order)
    return {
      order,
      unsure: before.settled && !dayOrder ? null : unsure,
      list: jobs.map((job, id): Listed => {
        const fields = FIELDS.filter((field) => job.fix.includes(field) || before.jobs[id].fix.includes(field))
        return { ...job, id, ...(fields.length > 0 && { typed: fields.map((field) => ({ field, value: job.row[columns[field]!] })) }) }
      }),
    }
  }, [rows, original, header, columns, usual, dayOrder])
  const groups = useMemo(() => {
    const kind = (k: ImportRow['kind']) => read.list.filter((job) => job.kind === k)
    return { ready: kind('ready'), saved: kind('saved'), problem: kind('problem'), toFix: read.list.filter((job) => job.typed) }
  }, [read])
  const ticked = useMemo(() => {
    const first = new Set(groups.ready.slice(0, MAX_IMPORT).map((job) => job.id))
    return new Set(read.list.filter((job) => job.kind !== 'problem' && (choices.get(job.id) ?? first.has(job.id))).map((job) => job.id))
  }, [read, groups, choices])

  const missing = REQUIRED.filter((field) => columns[field] === null)
  const counts = [
    `${jobs(groups.ready.length)} ready to add`,
    groups.saved.length > 0 && `${groups.saved.length} not applied to yet`,
    groups.problem.length > 0 && `${groups.problem.length} can't be added`,
  ].filter(Boolean).join(', ')
  const [ready, saved] = [groups.ready, groups.saved].map((list) => list.filter((job) => !job.typed))
  const fixes = (field: Field) => groups.toFix.some((job) => job.typed!.some((t) => t.field === field))
  const noDate = read.list.filter((job) => ticked.has(job.id) && !job.day).length
  const oddStage = groups.ready.filter((job) => ticked.has(job.id) && job.oddStage).length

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

  function show(table: string[][], list: string, next: 'match' | 'check') {
    lastRead.current = list
    setText(list)
    setRows(table)
    setOriginal(table)
    setAt(next)
    setOutcome(null)
    setError('')
    setChoices(new Map())
  }

  function goOn() {
    const table = [...(header ? [rows![0]] : []), ...outcome!.next.map((job) => job.row)]
    setDayOrder(read.order)
    show(table, toTable(table), 'check')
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
    if (!problem) return setAt('check')
    if (asksFirstRow && !firstRow) document.getElementById(`${id}-first-job`)?.focus()
  }

  const tick = useMemo(() => (ids: number[], on: boolean) => {
    setError('')
    setChoices((was) => new Map([...was, ...ids.map((n) => [n, on] as const)]))
  }, [])

  async function submit() {
    if (saving) return
    const chosen = read.list.filter((job) => ticked.has(job.id))
    if (chosen.length === 0) return setError('Tick at least one job to add.')
    if (chosen.length > MAX_IMPORT) return setError(`You can import ${MAX_IMPORT} jobs a day. Untick ${jobs(chosen.length - MAX_IMPORT)}.`)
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
        return [{ skip: Boolean(skip), job: { ...job, kind: skip ? job.kind : 'problem' as const, notes: [skip?.[job.url ? 1 : 0] ?? REFUSED[results[i]] ?? "We couldn't save this row"] } }]
      })
      const failed = [...refused.filter((r) => !r.skip).map((r) => r.job), ...groups.problem]
      const rest = groups.ready.filter((job) => !ticked.has(job.id) && !choices.has(job.id))
      added = chosen.length - refused.length
      const limited = added === MAX_IMPORT || results.includes('limit')
      setOutcome({
        added,
        skipped: refused.filter((r) => r.skip).map((r) => r.job),
        failed,
        rest,
        limited,
        next: limited ? groups.problem : [...failed, ...rest],
        unticked: read.list.length - chosen.length - groups.problem.length - rest.length,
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
            {step === 'add' ? 'Import jobs' : step === 'match' ? 'Match your columns' : step === 'check' ? 'Check your jobs' : outcome!.added > 0 ? `Added ${jobs(outcome!.added)}` : 'No new jobs added'}
          </DialogTitle>
          <DialogDescription aria-live="polite">
            {step === 'add'
              ? `Add up to ${MAX_IMPORT} jobs a day from a spreadsheet, or from another tracker that lets you export or download your list. It uses none of your generations.`
              : step === 'match'
                ? 'Check that each example fits its label. If one is wrong, pick a different column.'
                : step === 'check'
                  ? `${counts}. Nothing is saved until you press Add.`
                  : [
                    outcome!.skipped.length > 0 && `${jobs(outcome!.skipped.length)} skipped.`,
                    outcome!.failed.length > 0 && `${jobs(outcome!.failed.length)} couldn't be added.`,
                    outcome!.rest.length > 0 && (outcome!.limited ? `${jobs(outcome!.rest.length)} over today's limit. Import the same list tomorrow to add them.` : `${jobs(outcome!.rest.length)} still to add.`),
                    outcome!.unticked > 0 && `${jobs(outcome!.unticked)} left unticked.`,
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
              <p id={`${id}-rows-note`} className="text-[13px] text-ink-2">Each row needs a job title and a company. A link, a date and a stage are optional. Your list is read on this device, and only the jobs you tick are saved.</p>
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
            {!asksFirstRow && (
              <div className="flex min-h-6 items-center gap-2.5">
                <Checkbox id={`${id}-header`} className={TICK} checked={header} onCheckedChange={(on) => sayFirstRow(on === true ? 'names' : 'job')} />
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

        {step === 'check' && (
          <div className="flex min-w-0 flex-col gap-5">
            {read.unsure && (
              <Question id={`${id}-order`} title={`Which date is ${read.unsure} in your list?`} note="We'll read all your dates this way." value={read.order} onChange={(v) => setDayOrder(v as DayOrder)} options={(['month', 'day'] as const).map((order) => {
                const [date] = readDates([read.unsure!], order, order).dates
                return [order, 'day' in date ? shownDay(date.day, 'long') : order === 'month' ? 'Month first' : 'Day first']
              })} />
            )}

            <Group list={groups.toFix} title={groups.problem.length > 0 ? `${jobs(groups.problem.length)} can't be added yet` : 'All fixed'} note={[
              'Fix them here.',
              fixes('date') && 'Write a date like Dec 1, 2026, or clear the box to go without one.',
              fixes('link') && 'You can clear a link to go without it.',
            ].filter(Boolean).join(' ')} ticked={ticked} onTick={tick} onEdit={edit} />
            <Group list={saved} title={`${jobs(saved.length)} not applied to yet`} note="Cover Me tracks jobs you've applied to, so these are left out. Tick one to add it under Applied." ticked={ticked} onTick={tick} />
            <Group list={ready} title={`${jobs(ready.length)} ready to add`} ticked={ticked} onTick={tick} note={[
              groups.ready.length > MAX_IMPORT && `You can import ${MAX_IMPORT} jobs a day, so only the first ${MAX_IMPORT} are ticked. Bring this list back tomorrow for the rest.`,
              'Any that are already in Cover Me are skipped.',
              noDate > 0 && `${noDate === 1 ? '1 ticked job has no date, so it' : `${noDate.toLocaleString('en-US')} ticked jobs have no date, so they`} will say applied today.`,
              oddStage > 0 && `${oddStage === 1 ? "1 has a stage we don't know, so it goes" : `${oddStage.toLocaleString('en-US')} have a stage we don't know, so they go`} under Applied.`,
            ].filter(Boolean).join('\n')} />
            {error && <Problem>{error}</Problem>}
            <Footer>
              <Button type="button" variant="outline" disabled={saving} onClick={() => { setError(''); setAt('match') }}>Back</Button>
              <Button type="button" onClick={submit} aria-disabled={saving} className="aria-disabled:opacity-50">
                {saving ? <><Spinner className="size-3.5" />Adding</> : `Add ${jobs(ticked.size)}`}
              </Button>
            </Footer>
          </div>
        )}

        {step === 'done' && (
          <div className="flex min-w-0 flex-col gap-5">
            <Group list={outcome!.failed} title="Couldn't be added" />
            <Group list={outcome!.skipped} title="Skipped" />
            <Footer>
              <DialogClose asChild><Button type="button" variant={outcome!.next.length > 0 ? 'outline' : 'default'}>Done</Button></DialogClose>
              {outcome!.next.length > 0 && (
                <Button type="button" onClick={goOn}>{outcome!.failed.length > 0 ? 'Fix these jobs' : `Go on with ${jobs(outcome!.rest.length)}`}</Button>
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

type Edit = (job: Listed, field: Field, value: string) => void

function Group({ list, title, note, ticked, onTick, onEdit }: { list: Listed[]; title: string; note?: string; ticked?: ReadonlySet<number>; onTick?: (ids: number[], on: boolean) => void; onEdit?: Edit }) {
  const [all, setAll] = useState(false)
  const id = useId()
  if (list.length === 0) return null
  const on = list.filter((job) => ticked?.has(job.id)).length
  const shown = all || list.length <= PREVIEWED + 2 ? list : list.slice(0, PREVIEWED)
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <h3 id={id} className="text-[14px] font-semibold tracking-normal text-ink">{title}</h3>
        {onTick && !onEdit && list.length > 1 && (
          <Button type="button" variant="link" size="sm" className="h-auto shrink-0 p-0" onClick={() => onTick(list.map((job) => job.id), on < list.length)}>
            {on < list.length ? 'Tick all' : 'Untick all'}<span className="sr-only">, {title}</span>
          </Button>
        )}
      </div>
      {note && <p className="whitespace-pre-line text-[13px] text-ink-2">{note}</p>}
      <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
        {shown.map((job) => <Row key={job.id} job={job} ticked={ticked && ticked.has(job.id)} onTick={onTick} onEdit={onEdit} />)}
      </ul>
      {shown.length < list.length && <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => setAll(true)}>Show all {list.length.toLocaleString('en-US')}</Button>}
    </section>
  )
}

const Row = memo(function Row({ job, ticked, onTick, onEdit }: { job: Listed; ticked?: boolean; onTick?: (ids: number[], on: boolean) => void; onEdit?: Edit }) {
  const id = useId()
  const details = [job.company, job.kind !== 'saved' && STAGE_LABEL[job.stage], job.day && shownDay(job.day), postingHost(job.url)].filter(Boolean).join(' · ')
  const fixed = onEdit && ticked && job.notes.length === 0
  const notes = fixed ? ['Fixed. It will be added.'] : job.kind === 'saved' && !ticked ? job.notes.slice(0, 1) : job.notes
  const tone = job.kind === 'problem' ? 'text-destructive' : fixed || ticked === undefined ? 'text-ink-2' : 'text-gap-ink'
  return (
    <li className="flex items-start gap-3 px-3.5 py-3">
      {ticked !== undefined && <Checkbox id={id} className={`mt-0.5 ${TICK} ${job.kind === 'problem' ? 'invisible' : ''}`} checked={ticked} disabled={job.kind === 'problem'} onCheckedChange={(on) => onTick?.([job.id], on === true)} />}
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        <Label htmlFor={ticked === undefined ? undefined : id} className="flex flex-col gap-0.5 font-normal normal-case tracking-normal [overflow-wrap:anywhere]">
          <span className="text-[14px] font-medium leading-snug text-ink">{job.title || 'No job title'}</span>
          <span className="text-[13px] leading-snug text-ink-2">{details}</span>
          {notes.map((n) => <span key={n} className={`text-[13px] leading-snug ${tone}`}>{n}</span>)}
        </Label>
        {onEdit && job.typed?.map(({ field, value }) => (
          <Input
            key={field}
            aria-label={`${FIELD_LABEL[field]}${job.title && field !== 'title' ? ` for ${job.title}` : ''}`}
            aria-invalid={job.fix.includes(field) || undefined}
            placeholder={field === 'date' ? 'Date applied, such as Dec 1, 2026' : FIELD_LABEL[field]}
            value={value}
            autoComplete="off"
            onChange={(e) => onEdit(job, field, e.target.value)}
            className={`h-11 aria-[invalid=true]:border-destructive ${BOX}`}
          />
        ))}
      </div>
    </li>
  )
})
