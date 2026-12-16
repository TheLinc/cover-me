'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Ambient } from '@/components/landing/Ambient'
import { TypeScene } from '@/components/site/ComputerScene'
import { JobDemo } from '@/components/site/JobDemo'
import { buttonVariants } from '@/components/ui/button'
import { capture } from '@/lib/analytics'
import { storeUrl } from '@/lib/utils'

const COUNT_WAIT_MS = 1000

const HEADING = 'text-[34px] font-semibold leading-[1.1] tracking-[-0.03em] text-ink'
const TEXT = 'text-[16px] leading-[1.6] text-ink-2'

export function InstallRedirect() {
  const medium = useSearchParams().get('utm_medium')
  const email = medium === 'install' || medium === 'reminder' ? medium : null
  const store = storeUrl(`install-${email ?? 'link'}`)

  useEffect(() => {
    const phone = window.matchMedia('(pointer: coarse)').matches
    const counted = capture('install_link_opened', { device: phone ? 'phone' : 'computer', email })
    if (phone) return
    // An ad blocker can stop PostHog from loading, so the count gets a second at most (#610).
    let left = false
    const go = () => { if (!left) window.location.replace(store) }
    const timer = setTimeout(go, COUNT_WAIT_MS)
    counted.then(go, go)
    return () => { left = true; clearTimeout(timer) }
  }, [email, store])

  return (
    <>
      <div className="flex flex-col items-start gap-4 [@media(pointer:coarse)]:hidden">
        <h1 className={HEADING}>Opening the Chrome Web Store</h1>
        <p className={TEXT}>
          If nothing happens, <a href={store} className="font-medium text-brand-strong underline underline-offset-4">open the Cover Me listing</a> and click Add to Chrome.
        </p>
      </div>
      <div className="relative isolate overflow-hidden rounded-[28px] bg-night max-sm:-mx-2 [@media(pointer:fine)]:hidden">
        <Ambient glows={[{ left: -200, bottom: -200, size: 640, tone: 'night' }]} />
        <div className="flex flex-col items-start gap-4 px-5 pt-7 sm:px-8">
          <div className="mx-auto w-full max-w-[400px]">
            <TypeScene />
          </div>
          <h1 className="mt-2 text-balance text-[36px] font-semibold leading-[1.02] tracking-[-0.035em] text-on-night">Open this on your computer</h1>
          <p className="text-[16px] leading-[1.6] text-on-night-2">
            Cover Me runs in Chrome there, not on a phone. Open the same email and click the link again, or type in <strong className="whitespace-nowrap font-semibold text-on-night">cover-me.dev/install</strong>.
          </p>
        </div>
        <JobDemo />
        <div className="flex flex-col items-start gap-4 border-t border-ext-border px-5 py-8 sm:px-8">
          <p className="text-[16px] leading-[1.6] text-on-night-2">While you&apos;re on your phone, you can see how well your own resume fits a job.</p>
          <Link href="/ats-checker" className={buttonVariants({ variant: 'outline', size: 'lg' })}>Check my resume against a job</Link>
        </div>
      </div>
    </>
  )
}
