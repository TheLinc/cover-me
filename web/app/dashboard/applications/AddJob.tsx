'use client'

import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { CalendarBlankIcon, PlusIcon } from '@phosphor-icons/react/dist/ssr'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { appliedAt, MAX_DESCRIPTION, MAX_LINK, STAGE_LABEL, STAGES, toDay, typedLink, type ApplicationSummary, type Stage } from '@/lib/applications'
import { addJob, editJob, GONE, type JobEdit } from '@/lib/application-actions'

const LABEL = 'text-[13px] font-medium normal-case tracking-normal text-ink'
const BOX = 'rounded-xl border-line bg-surface px-3.5 placeholder:text-subtle aria-[invalid=true]:border-destructive [@media(pointer:coarse)]:text-base'
const FIELD = `h-11 ${BOX}`

// A text input drops line breaks without a space, and a scraped title can have them (#690).
const oneLine = (text?: string) => text?.replace(/\s+/g, ' ').trim()

export function AddJob({ onAdded }: { onAdded: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <JobDialog
      open={open}
      onOpenChange={setOpen}
      onAdded={onAdded}
      trigger={<Button className="h-12 shrink-0 px-6 text-[15px] md:h-14"><PlusIcon size={16} weight="bold" aria-hidden />Add a job</Button>}
    />
  )
}

export function JobDialog({ job, open, onOpenChange, onAdded, onSaved, onGone, onClosed, trigger }: {
  job?: ApplicationSummary
  open: boolean
  onOpenChange: (open: boolean) => void
  onAdded?: () => void
  onSaved?: (saved: JobEdit) => void
  onGone?: () => void
  onClosed?: () => void
  trigger?: ReactNode
}) {
  const [saving, setSaving] = useState(false)
  const [badLink, setBadLink] = useState('')
  const [tooLong, setTooLong] = useState(0)
  const [error, setError] = useState('')
  const id = useId()

  function clearErrors() {
    setBadLink('')
    setTooLong(0)
    setError('')
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (saving) return
    const form = e.currentTarget
    const data = new FormData(form)
    const typed = (name: string) => String(data.get(name)).trim()
    const url = typedLink(typed('link'))
    if (url === null || (url && new URL(url).href.length > MAX_LINK)) {
      setBadLink(url ? `This link is too long to save. Leave the box empty to ${job ? 'save' : 'add'} the job without it.` : "That isn't a web address. Copy the link from your browser's address bar.")
      form.querySelector<HTMLElement>('[name="link"]')?.focus()
      return
    }
    const description = typed('description')
    if (description.length > MAX_DESCRIPTION) {
      setTooLong(description.length - MAX_DESCRIPTION)
      form.querySelector<HTMLElement>('[name="description"]')?.focus()
      return
    }
    if (typed('title').length > 200 || typed('company').length > 200) return setError('The job title and company can be up to 200 characters each. Shorten the longer one to save.')
    const day = typed('date')
    const fields = { title: typed('title'), company: typed('company'), url, description }
    const inList = (found: { title: string | null; company: string | null }) => {
      const name = [found.title || 'Untitled role', found.company].filter(Boolean).join(' at ')
      const verb = job ? 'save' : 'add'
      if (!url) return setError(`${name} is already in your list. To ${verb} it as a separate job, add the posting's link.`)
      setBadLink(`This link is already in your list as ${name}. Paste this job's own link, or clear the box to ${verb} it without one.`)
      form.querySelector<HTMLElement>('[name="link"]')?.focus()
    }
    clearErrors()
    setSaving(true)
    try {
      if (job) {
        const result = await editJob(job.id, { ...fields, appliedAt: day === toDay(new Date(job.createdAt)) ? job.createdAt : appliedAt(day) })
        if ('existing' in result) return inList(result.existing)
        onOpenChange(false)
        toast.success('Saved your changes.')
        onSaved?.(result.saved)
        return
      }
      const result = await addJob({ ...fields, appliedAt: appliedAt(day), stage: typed('stage') as Stage })
      if (result === 'added') {
        onOpenChange(false)
        toast.success(`Added ${fields.title} at ${fields.company}.`)
        onAdded?.()
      } else if (result === 'limit') {
        setError("You've added 100 jobs today, which is the daily limit. You can add more tomorrow.")
      } else {
        inList(result)
      }
    } catch (e) {
      if (e instanceof Error && e.message === GONE) {
        onOpenChange(false)
        return onGone?.()
      }
      setError("We couldn't confirm the job saved. What you typed is still here, so you can try again.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!saving) { onOpenChange(next); clearErrors() } }}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent
        onInteractOutside={(e) => e.preventDefault()}
        // Radix selects the first field's text, so the first key typed would replace a title being corrected (#690).
        onOpenAutoFocus={(e) => {
          if (!job) return
          e.preventDefault()
          ;(e.currentTarget as HTMLElement).focus()
        }}
        // Radix returns focus to a dialog's own trigger, and editing has none (#690).
        onCloseAutoFocus={onClosed && ((e) => { e.preventDefault(); onClosed() })}
        className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] scroll-pb-24 overflow-y-auto">
        <DialogHeader className="text-left">
          <DialogTitle>{job ? 'Edit job' : 'Add a job'}</DialogTitle>
          <DialogDescription>{job ? "Correct the job's details." : 'Track a job you applied to without the extension.'}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} onChange={clearErrors} className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-title`} className={LABEL}>Job title</Label>
            <Input id={`${id}-title`} name="title" defaultValue={oneLine(job?.title)} required pattern=".*\S.*" maxLength={200} autoComplete="off" className={FIELD} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-company`} className={LABEL}>Company</Label>
            <Input id={`${id}-company`} name="company" defaultValue={oneLine(job?.company)} required pattern=".*\S.*" maxLength={200} autoComplete="off" className={FIELD} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-link`} className={LABEL}>Link to the posting <span className="font-normal text-ink-2">(optional)</span></Label>
            <Input id={`${id}-link`} name="link" defaultValue={job?.url} inputMode="url" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="https://harborandpine.example/jobs/12" aria-invalid={badLink !== '' || undefined} aria-describedby={badLink ? `${id}-link-error` : undefined} className={FIELD} />
            {badLink && <p id={`${id}-link-error`} role="alert" className="text-[13px] text-destructive">{badLink}</p>}
          </div>
          <div className="grid gap-x-3 gap-y-4 min-[360px]:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-1.5">
              <Label htmlFor={`${id}-date`} className={LABEL}>Date applied</Label>
              <DateApplied id={`${id}-date`} initial={job && new Date(job.createdAt)} />
            </div>
            {!job && <div className="flex min-w-0 flex-col gap-1.5">
              <Label htmlFor={`${id}-stage`} className={LABEL}>Stage</Label>
              <Select name="stage" defaultValue="applied">
                <SelectTrigger id={`${id}-stage`} className={FIELD}><SelectValue /></SelectTrigger>
                <SelectContent>{STAGES.map((s) => <SelectItem key={s} value={s}>{STAGE_LABEL[s]}</SelectItem>)}</SelectContent>
              </Select>
            </div>}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-description`} className={LABEL}>Job description <span className="font-normal text-ink-2">(optional)</span></Label>
            <Textarea id={`${id}-description`} name="description" rows={3} placeholder={job?.postingSavedAt ? 'Your saved posting is kept. Paste a new copy here to replace it.' : 'Paste the text of the job posting here'} aria-invalid={tooLong > 0 || undefined} aria-describedby={`${id}-description-note`} className={`max-h-48 [field-sizing:content] ${BOX}`} />
            {tooLong > 0
              ? <p ref={(el) => el?.scrollIntoView({ block: 'nearest' })} id={`${id}-description-note`} role="alert" className="text-[13px] text-destructive">This is {tooLong.toLocaleString('en-US')} characters over the {MAX_DESCRIPTION.toLocaleString('en-US')} limit. Cut the company background, benefits or legal text, and keep the duties and requirements.</p>
              : <p id={`${id}-description-note`} className="text-[13px] text-ink-2">Companies often take a posting down before the interview. This keeps your own copy.</p>}
          </div>
          {error && <p ref={(el) => el?.scrollIntoView({ block: 'nearest' })} role="alert" className="text-[13px] text-destructive [overflow-wrap:anywhere]">{error}</p>}
          <DialogFooter className="sticky -bottom-6 -mx-6 -mb-6 flex-row justify-end gap-2 border-t border-line bg-background px-6 pb-6 pt-4 sm:space-x-0">
            <DialogClose asChild><Button type="button" variant="outline" disabled={saving}>Cancel</Button></DialogClose>
            <Button type="submit" aria-disabled={saving} className="aria-disabled:opacity-50">{saving ? <><Spinner className="size-3.5" />{job ? 'Saving' : 'Adding'}</> : job ? 'Save changes' : 'Add job'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function DateApplied({ id, initial }: { id: string; initial?: Date }) {
  const [open, setOpen] = useState(false)
  const [date, setDate] = useState(() => initial ?? new Date())
  const today = new Date()
  const shown = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  return (
    <Popover modal open={open} onOpenChange={setOpen}>
      <input type="hidden" name="date" value={toDay(date)} />
      <PopoverTrigger asChild>
        <Button id={id} variant="outline" aria-label={`Date applied: ${shown}`} className={`justify-between font-normal text-foreground ${FIELD}`}>
          {shown}<CalendarBlankIcon size={16} className="text-subtle max-[389px]:hidden" aria-hidden />
        </Button>
      </PopoverTrigger>
      {/* In a production build the dialog's focus trap undoes Calendar's own autoFocus.
          The scroll waits a frame because the popover gets its height limit after it opens (#661). */}
      <PopoverContent
        aria-label="Date applied"
        className="max-h-[--radix-popover-content-available-height] w-auto overflow-y-auto border-line p-0"
        align="start"
        collisionPadding={8}
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          const day = (e.currentTarget as HTMLElement).querySelector<HTMLElement>('[data-selected-single="true"]')
          day?.focus()
          requestAnimationFrame(() => day?.scrollIntoView({ block: 'nearest' }))
        }}
      >
        <Calendar className="bg-surface" classNames={{ today: 'rounded-full bg-accent' }} mode="single" required selected={date} defaultMonth={date} endMonth={today} disabled={{ after: today }} onSelect={(d: Date) => { setDate(d); setOpen(false) }} />
      </PopoverContent>
    </Popover>
  )
}
