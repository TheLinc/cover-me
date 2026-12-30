import { NextResponse, type NextRequest } from 'next/server'
import { experienceOpen } from '@/lib/experience'
import { getServerUser } from '@/lib/supabase-server'

export async function POST(req: NextRequest) {
  if (!experienceOpen()) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const { supabase, user } = await getServerUser()
  const { data: { session } } = await supabase.auth.getSession()
  if (!user || !session) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })

  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/experience`, {
      method: 'POST',
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
      headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
      body: await req.text(),
    })
    return NextResponse.json(await res.json(), { status: res.status })
  } catch {
    return NextResponse.json({ error: 'Could not reach experience' }, { status: 502 })
  }
}
