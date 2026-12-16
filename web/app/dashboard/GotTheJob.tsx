'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ConfettiIcon, StarIcon } from '@phosphor-icons/react'
import { openBilling } from '@/lib/billing'
import { reviewUrl } from '@/lib/utils'
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { LocalDate } from './LocalDate'

const DAY: Intl.DateTimeFormatOptions = { month: 'long', day: 'numeric' }

// proUntil is the last day already paid for, or null while the plan is paused (#543).
export function GotTheJob({ proUntil }: { proUntil: string | null }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [ended, setEnded] = useState<{ endsAt: string | null } | null>(null)
  const [error, setError] = useState('')

  async function endPlan() {
    setBusy(true)
    setError('')
    const reply = await openBilling('got-job').catch(() => ({ error: 'Could not reach the server. Please try again.' }))
    if ('endsAt' in reply && reply.endsAt !== undefined) setEnded({ endsAt: reply.endsAt })
    else setError(reply.error ?? 'Something went wrong. Please try again.')
    setBusy(false)
  }

  function onOpenChange(next: boolean) {
    if (busy) return
    setOpen(next)
    setError('')
    if (!next && ended) router.refresh()
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogTrigger asChild>
        <Button variant="outline" size="sm"><ConfettiIcon size={15} aria-hidden />I got the job</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        {ended ? (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>Congratulations on the new job!</AlertDialogTitle>
              <AlertDialogDescription asChild>
                <div className="flex flex-col gap-2">
                  <p>{ended.endsAt ? <>Pro ends <LocalDate iso={ended.endsAt} options={DAY} /></> : 'Your plan has ended'}, and you won&apos;t be charged again.</p>
                  <p>If Cover Me helped, a rating on the Chrome Web Store helps other job seekers find it.</p>
                </div>
              </AlertDialogDescription>
            </AlertDialogHeader>
            {/* No reward for rating, per the Web Store spam policy (#96). */}
            <AlertDialogFooter>
              <AlertDialogCancel>Close</AlertDialogCancel>
              <Button asChild>
                <a href={reviewUrl('got-the-job')} target="_blank" rel="noreferrer"><StarIcon size={15} weight="fill" aria-hidden />Rate Cover Me</a>
              </Button>
            </AlertDialogFooter>
          </>
        ) : (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>Got the job? End your Pro plan</AlertDialogTitle>
              <AlertDialogDescription>
                {proUntil
                  ? <>You keep Pro until <LocalDate iso={proUntil} options={DAY} />. After that you&apos;re on the free plan, and you won&apos;t be charged again.</>
                  : <>Your plan is paused, so it ends now and won&apos;t start again. You stay on the free plan.</>}
              </AlertDialogDescription>
            </AlertDialogHeader>
            {error && <p role="alert" className="text-[13px] text-destructive">{error}</p>}
            <AlertDialogFooter>
              <AlertDialogCancel disabled={busy}>Not yet</AlertDialogCancel>
              <Button onClick={endPlan} disabled={busy}>
                {busy ? <><Spinner className="size-3.5" />Ending</> : 'End my plan'}
              </Button>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  )
}
