import { createClient } from '@/lib/supabase'

export const HIDE_NEXT_COMPUTER = 'cm-hide-next-computer'

export type InstallLinkReply = { emailed?: boolean; left?: number; error?: string }

const FAILED = "Couldn't send the email. Please try again."

export async function emailInstallLink(again: boolean): Promise<InstallLinkReply> {
  const { data: { session } } = await createClient().auth.getSession()
  if (!session) return { error: 'Please sign in again.' }
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/install-link`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ again }),
    })
    const reply = (await res.json()) as InstallLinkReply
    return res.ok ? reply : { ...reply, error: reply.error ?? FAILED }
  } catch {
    return { error: FAILED }
  }
}
