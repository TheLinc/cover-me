import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { getServerUser } from '@/lib/supabase-server'
import DashboardClient from './DashboardClient'
import type { Allowance } from '@/lib/limits'
import { avatarUrl } from '@/lib/avatar'
import { greetingFor } from '@/lib/greeting'
import { RecentApplications, RecentApplicationsSkeleton } from './ApplicationHistory'
import { Toaster } from '@/components/ui/sonner'
import { cookies } from 'next/headers'
import { readPlan } from '@/lib/stripe-plan'
import { HIDE_NEXT_COMPUTER } from '@/lib/install-link'
import { closedCookie, NOTICES, openNotice } from '@/lib/notices'

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ upgrade?: string }> }) {
  const { supabase, user } = await getServerUser()

  if (!user) redirect('/auth')

  const { data: userData } = await supabase
    .from('users')
    .select('tier, stripe_customer_id')
    .eq('id', user.id)
    .single()

  // A failed read leaves the dashboard as it is for everyone else, never a card about an email that may not exist (#610).
  const [{ data: allowance }, { data: answers }, plan, { data: generated }, { data: installEmail }, { upgrade }] = await Promise.all([
    supabase.rpc('my_generation_allowance'),
    supabase.rpc('my_answer_allowance'),
    readPlan(userData?.stripe_customer_id ?? null),
    supabase.from('rate_limits').select('date').limit(1),
    supabase.from('users').select('install_email_sent_at').eq('id', user.id).single(),
    searchParams,
  ])
  const madeNothing = generated?.length === 0
  const cookieStore = await cookies()
  const hidden = cookieStore.get(HIDE_NEXT_COMPUTER)?.value === user.id

  // Recent applications, every account's (#101), streamed in so the rest of
  // the page doesn't wait on them. The session's token is forwarded to the
  // function, which verifies it.
  let history = null
  const { data: { session } } = await supabase.auth.getSession()
  if (session) {
    history = (
      <Suspense fallback={<RecentApplicationsSkeleton />}>
        <RecentApplications accessToken={session.access_token} pro={userData?.tier === 'hosted_pro'} />
      </Suspense>
    )
  }

  return (
    <>
    <DashboardClient
      email={user.email ?? ''}
      avatar={avatarUrl(user.user_metadata)}
      greeting={greetingFor(new Date(), madeNothing)}
      notice={openNotice(NOTICES, new Date(), (id) => cookieStore.has(closedCookie(id)))}
      installEmail={madeNothing && installEmail && !hidden ? { sent: !!installEmail.install_email_sent_at, account: user.id } : null}
      hideUpgradeOnPhone={madeNothing && !!installEmail && !upgrade}
      tier={userData?.tier ?? 'hosted_free'}
      plan={plan}
      hasBilling={!!userData?.stripe_customer_id}
      allowance={(allowance as Allowance | null) ?? null}
      answers={(answers as Allowance | null) ?? null}
      history={history}
    />
    <Toaster />
    </>
  )
}
