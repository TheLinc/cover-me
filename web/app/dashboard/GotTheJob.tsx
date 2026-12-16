'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { StarIcon } from '@phosphor-icons/react'
import { openBilling } from '@/lib/billing'
import type { PlanState } from '@/lib/stripe-tier'
import { reviewUrl } from '@/lib/utils'
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { HiredPapers } from './HiredPapers'
import { LocalDate } from './LocalDate'
import { PartyPopper } from './PartyPopper'
import { ManageBilling } from './settings/ManageBilling'

export function GotTheJob({ plan }: { plan: PlanState }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [ended, setEnded] = useState<{ endsAt: string | null } | null>(null)
  const [error, setError] = useState('')

  const proUntil = (plan.renews ?? plan.firstPayment ?? plan.pausesAt)?.date
  if (!proUntil && !plan.paused) return null

  async function endPlan() {
    setBusy(true)
    setError('')
    const reply = await openBilling('got-job').catch(() => ({ error: 'Could not reach the server. Please try again.' }))
    if ('endsAt' in reply) setEnded({ endsAt: reply.endsAt ?? null })
    else setError(reply.error ?? 'Something went wrong. Please try again.')
    setBusy(false)
  }

  function onOpenChange(next: boolean) {
    if (busy) return
    setOpen(next)
    setError('')
    if (!next && (ended || error)) router.refresh()
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="sm" className="group gap-1 bg-offer-tint pl-2.5 pr-3 font-semibold text-offer-ink hover:bg-offer-tint hover:shadow-[0_0_0_2px_var(--offer)]"><PartyPopper />I got the job</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <HiredPapers hired={!!ended} />
        {ended ? (
          <>
            <AlertDialogHeader className="text-center">
              <AlertDialogTitle>Congratulations on the new job!</AlertDialogTitle>
              <AlertDialogDescription asChild>
                <div className="flex flex-col gap-2">
                  <p>{ended.endsAt ? <>Pro ends <LocalDate iso={ended.endsAt} /></> : 'Your plan has ended'}, and you won&apos;t be charged again.</p>
                  <p>If Cover Me helped, a rating on the Chrome Web Store helps other job seekers find it.</p>
                </div>
              </AlertDialogDescription>
            </AlertDialogHeader>
            {/* No reward for rating, per the Web Store spam policy (#96). */}
            <AlertDialogFooter className="sm:[&>*]:flex-1">
              <AlertDialogCancel>Close</AlertDialogCancel>
              <Button asChild>
                <a href={reviewUrl('got-the-job')} target="_blank" rel="noreferrer"><StarIcon size={15} weight="fill" aria-hidden />Rate Cover Me</a>
              </Button>
            </AlertDialogFooter>
          </>
        ) : (
          <>
            <AlertDialogHeader className="text-center">
              <AlertDialogTitle>Did you get the job?</AlertDialogTitle>
              <AlertDialogDescription>
                {proUntil
                  ? <>If so, we&apos;ll stop your Pro plan from renewing. You keep Pro until <strong className="font-semibold text-ink"><LocalDate iso={proUntil} /></strong>, and your card won&apos;t be charged.</>
                  : <>If so, we&apos;ll end your Pro plan. It&apos;s paused, so it ends now and won&apos;t start again. You stay on the free plan.</>}
              </AlertDialogDescription>
            </AlertDialogHeader>
            {error && <p role="alert" className="text-center text-[13px] text-destructive">{error}</p>}
            <AlertDialogFooter className="sm:[&>*]:flex-1">
              <AlertDialogCancel disabled={busy}>Not yet</AlertDialogCancel>
              <Button onClick={endPlan} disabled={busy}>
                {busy ? <><Spinner className="size-3.5" />Ending</> : 'Yes, I got the job'}
              </Button>
            </AlertDialogFooter>
            <div className="flex flex-wrap items-baseline justify-center gap-x-1.5 border-t border-line pt-4 text-center text-[13px] text-subtle">
              {proUntil ? 'Just want to cancel or pause?' : 'Just want to cancel, or start Pro again?'} <ManageBilling inline disabled={busy} />
            </div>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  )
}
