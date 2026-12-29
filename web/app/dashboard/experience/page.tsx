import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { AccountMenu } from '@/components/site/AccountMenu'
import { APP_LINKS } from '@/components/site/app-links'
import { SiteNav } from '@/components/site/SiteNav'
import { Toaster } from '@/components/ui/sonner'
import { avatarUrl } from '@/lib/avatar'
import { experienceOpen, fetchExperience } from '@/lib/experience'
import { getServerUser } from '@/lib/supabase-server'
import { ExperienceClient } from './ExperienceClient'

export const metadata: Metadata = { title: 'Your experience', robots: { index: false } }

export default async function ExperiencePage() {
  if (!experienceOpen()) notFound()
  const { supabase, user } = await getServerUser()
  const { data: { session } } = await supabase.auth.getSession()
  if (!user || !session) redirect('/auth?next=/dashboard/experience')
  const loaded = await fetchExperience(process.env.NEXT_PUBLIC_SUPABASE_URL!, session.access_token)

  const title = (
    <header className="flex max-w-[540px] flex-col gap-1.5">
      <h1 className="text-[34px] font-semibold leading-tight tracking-[-0.03em] text-ink">Your experience</h1>
      <p className="text-[15px] text-ink-2">Your resume can&apos;t fit everything. Add what it leaves out, and Cover Me uses it when a job asks for it.</p>
    </header>
  )

  return (
    <div className="min-h-screen bg-background">
      <SiteNav links={APP_LINKS} actions={<AccountMenu email={user.email ?? ''} avatar={avatarUrl(user.user_metadata)} />} />
      <main className="relative z-[1] px-5 pb-24 pt-12">
        <div className="mx-auto flex max-w-[1040px] flex-col gap-8">
          {loaded
            ? <ExperienceClient loaded={loaded} title={title} />
            : <>{title}<p className="text-[14px] text-ink-2">Couldn&apos;t load your experience. Refresh to try again.</p></>}
        </div>
      </main>
      <Toaster />
    </div>
  )
}
