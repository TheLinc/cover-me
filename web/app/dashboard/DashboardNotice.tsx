'use client'

import { useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { XIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { closedCookie, type Notice } from '@/lib/notices'

const noChanges = () => () => {}

export function DashboardNotice({ notice }: { notice: Notice }) {
  const [closed, setClosed] = useState(false)
  // A cached copy of the dashboard still has the notice after it's closed, so the cookie decides (#659).
  const hidden = useSyncExternalStore(noChanges, () => document.cookie.split('; ').includes(`${closedCookie(notice.id)}=1`), () => false)
  if (closed || hidden) return null

  const close = () => {
    document.cookie = `${closedCookie(notice.id)}=1; path=/dashboard; max-age=31536000; samesite=lax`
    setClosed(true)
  }

  return (
    <div className="flex items-center gap-3 rounded-[20px] bg-brand-tint py-2.5 pl-4 pr-2 text-[13.5px] text-brand-ink">
      <p className="min-w-0 flex-1">
        <span className="font-semibold">{notice.label}:</span>{' '}
        <Link href={notice.href} className="font-medium text-brand-strong underline-offset-4 hover:underline">{notice.text}</Link>
      </p>
      <Button variant="ghost" size="icon" onClick={close} aria-label="Close" className="h-8 w-8 shrink-0 rounded-full text-brand-ink">
        <XIcon size={14} aria-hidden />
      </Button>
    </div>
  )
}
