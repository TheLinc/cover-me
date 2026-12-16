'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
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
      <div className="flex flex-col items-start gap-4 [@media(pointer:fine)]:hidden">
        <h1 className={HEADING}>Open this on your computer</h1>
        <p className={TEXT}>
          Cover Me runs in Chrome on a computer, so it can&apos;t be installed from a phone. Open the same email there and click the link again, or type this
          address into Chrome:
        </p>
        <p className="rounded-[10px] border border-line bg-surface px-4 py-2.5 font-mono text-[16px] text-ink">cover-me.dev/install</p>
        <p className={TEXT}>While you&apos;re on your phone, you can see how well your resume fits a job.</p>
        <Link href="/ats-checker" className={buttonVariants({ variant: 'outline', size: 'lg' })}>Check my resume against a job</Link>
      </div>
    </>
  )
}
