'use client'

import { useState } from 'react'
import type { ApplicationSummary } from '@/lib/applications'

export function CompanyLogo({ app }: { app: Pick<ApplicationSummary, 'company' | 'title' | 'logo'> }) {
  const [failed, setFailed] = useState<string>()
  if (app.logo && failed !== app.logo) {
    return (
      // A server-rendered image can fail before hydration attaches onError (#427).
      <img ref={(img) => { img?.decode().catch(() => setFailed(app.logo)) }} src={app.logo} alt="" referrerPolicy="no-referrer" onError={() => setFailed(app.logo)} className="size-10 shrink-0 rounded-[12px] border border-line bg-white object-contain p-1" />
    )
  }
  return (
    <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-brand-tint text-[15px] font-semibold text-brand-ink">
      {(app.company || app.title || '?').trim().charAt(0).toUpperCase()}
    </span>
  )
}
