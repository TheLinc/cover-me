import type { Metadata } from 'next'
import { Suspense } from 'react'
import { LogoHeader } from '@/components/site/LogoHeader'
import { InstallRedirect } from './InstallRedirect'

export const metadata: Metadata = {
  title: 'Install Cover Me',
  robots: { index: false },
}

export default function InstallPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <LogoHeader />
      <main className="mx-auto max-w-xl px-5 py-10 sm:py-16">
        <Suspense>
          <InstallRedirect />
        </Suspense>
      </main>
    </div>
  )
}
