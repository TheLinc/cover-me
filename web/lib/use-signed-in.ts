import { useEffect, useState } from 'react'
import { hasSessionCookie } from './session-cookie'

export function useSignedIn(ask = true): boolean {
  const [signedIn, setSignedIn] = useState(false)
  useEffect(() => {
    if (!ask || !hasSessionCookie(document.cookie)) return
    // The cookie can outlive a session the server dropped, so ask the server (#112).
    import('./supabase')
      .then(({ createClient }) => createClient().auth.getUser())
      .then(({ data: { user } }) => setSignedIn(!!user))
  }, [ask])
  return signedIn
}
