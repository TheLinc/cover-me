'use client'

import { useEffect, useState } from 'react'
import type { ApplicationSummary } from '@/lib/applications'
import { daysLeftLabel } from '@/lib/stripe-tier'

const DAY: Intl.DateTimeFormatOptions = { month: 'long', day: 'numeric' }

// The server renders in UTC and the browser then switches to the reader's own
// time zone: identical text at hydration, the right day after it (#17).
export function LocalDate({ iso, options = DAY }: { iso: string; options?: Intl.DateTimeFormatOptions }) {
  const [text, setText] = useState(() => new Date(iso).toLocaleDateString('en-US', { ...options, timeZone: 'UTC' }))
  useEffect(() => {
    setText(new Date(iso).toLocaleDateString('en-US', options))
  }, [iso])
  return <>{text}</>
}

export function AppliedDate({ app }: { app: ApplicationSummary }) {
  return <>{app.appliedAt ? 'Applied' : 'Added'} <LocalDate iso={app.appliedAt ?? app.createdAt} options={{ month: 'short', day: 'numeric', year: 'numeric' }} /></>
}

// " · 5 days left" for a trial ending at iso. The count depends on the
// reader's day, which the server can't know, so it appears once the browser renders (#112).
export function DaysLeft({ iso }: { iso: string }) {
  const [text, setText] = useState('')
  useEffect(() => setText(` · ${daysLeftLabel(iso)}`), [iso])
  return <>{text}</>
}
