import { createClient } from '@/lib/supabase'

// Local: the default global scope also revokes the extension's session, which is its own since #463 (#420).
export async function signOutWebsite(): Promise<void> {
  await createClient().auth.signOut({ scope: 'local' })
}

const FAILED = "Couldn't delete your account. Please try again."

// Self-serve deletion (#144) through the account function, which cancels any
// subscription and deletes the account. Then signs this browser out: signOut
// still calls /logout, which answers 403 for a deleted user (a console line),
// and supabase-js clears the session cookies anyway.
export async function deleteAccount(): Promise<{ deleted?: true; error?: string }> {
  const supabase = createClient()
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) return { error: 'Please sign in again.' }
  const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/account`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${session.access_token}` },
  })
  if (res.status === 401) return { error: "Your session has ended. If you just deleted your account, it's gone. Otherwise, sign in again." }
  // The gateway answers a 502 or 504 with an HTML page that res.json() can't parse (#144).
  const data = (await res.json().catch(() => null)) as { deleted?: true; error?: string } | null
  if (!data?.deleted) return { error: data?.error ?? FAILED }
  await supabase.auth.signOut({ scope: 'local' })
  return { deleted: true }
}
