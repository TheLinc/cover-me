// The oauth flag tells /auth a ?code= return is a Google sign-in, not an email confirmation (#16).
export function oauthRedirectUrl(site: string, plan: string | null, next: string | null = null): string {
  const back = safeNext(next)
  return `${site}/auth?oauth=1${plan === 'pro' ? '&plan=pro' : ''}${back ? `&next=${encodeURIComponent(back)}` : ''}`
}

// Only these paths, so ?next can't send anyone to another site (#25).
export function safeNext(next: string | null): string | null {
  return next && /^(\/dashboard(\/[a-z-]+)*|\/redeem\/[A-Za-z0-9_-]+)$/.test(next) ? next : null
}

// A cancel on Google's consent screen isn't a failure, so /auth shows no error for it (#16).
export function oauthCancelled(search: string, hash: string): boolean {
  return returnParams(search, hash).some((p) => p.get('error') === 'access_denied')
}

export function oauthErrorDescription(search: string, hash: string): string {
  return returnParams(search, hash).map((p) => p.get('error_description') ?? '').find(Boolean) ?? ''
}

// /auth opens on the view an email link names from its first render, so the sign-in form never flashes (#43).
export function hashReturn(hash: string): { view: 'confirmed' | 'reset' | null; error: string } {
  const h = new URLSearchParams(hash.replace(/^#/, ''))
  if (h.get('error')) {
    const code = h.get('error_code')
    if (code === 'otp_expired') return { view: null, error: 'That confirmation link has expired. Sign in or sign up again to get a new one.' }
    if (code === 'access_denied') return { view: null, error: 'This link is invalid or has already been used. Sign in or request a new link.' }
    const desc = h.get('error_description')
    return { view: null, error: desc || 'Something went wrong. Please try again.' }
  }
  if (!h.get('access_token')) return { view: null, error: '' }
  const type = h.get('type')
  return { view: type === 'signup' ? 'confirmed' : type === 'recovery' ? 'reset' : null, error: '' }
}

function returnParams(search: string, hash: string): URLSearchParams[] {
  return [new URLSearchParams(search.replace(/^\?/, '')), new URLSearchParams(hash.replace(/^#/, ''))]
}

export function afterOAuth(plan: string | null, next: string | null = null): string {
  return plan === 'pro' ? '/dashboard?upgrade=1' : safeNext(next) ?? '/dashboard'
}

export type LinkTokens = { access_token: string; refresh_token: string }

export function hashTokens(hash: string): LinkTokens | null {
  const h = new URLSearchParams(hash.replace(/^#/, ''))
  const access_token = h.get('access_token')
  const refresh_token = h.get('refresh_token')
  const type = h.get('type')
  return !h.get('error') && access_token && refresh_token && (type === 'signup' || type === 'recovery') ? { access_token, refresh_token } : null
}

export function sessionSwitch(incomingId: string | undefined, currentId: string | undefined, sessionStored: boolean): 'set' | 'ask' {
  if (currentId) return incomingId === currentId ? 'set' : 'ask'
  return sessionStored ? 'ask' : 'set'
}

type LinkUser = { id: string; email?: string }
type LinkAuth = {
  getUser(jwt?: string): Promise<{ data: { user: LinkUser | null } }>
  getSession(): Promise<{ data: { session: { user: LinkUser } | null } }>
}

export type LinkDecision = { action: 'set' } | { action: 'ask'; email: string; current: string } | { action: 'fail' }

// sessionStored runs after the lookups because a failed refresh clears the cookie (#355).
export async function linkDecision(auth: LinkAuth, tokens: LinkTokens, sessionStored: () => boolean): Promise<LinkDecision> {
  try {
    const [incoming, current] = await Promise.all([auth.getUser(tokens.access_token), auth.getUser()])
    const currentUser = current.data.user ?? (await auth.getSession()).data.session?.user
    const incomingUser = incoming.data.user
    if (sessionSwitch(incomingUser?.id, currentUser?.id, sessionStored()) === 'set') return { action: 'set' }
    return { action: 'ask', email: incomingUser?.email ?? '', current: currentUser?.email ?? '' }
  } catch {
    return { action: 'fail' }
  }
}

type HandoffAuth = Pick<LinkAuth, 'getUser' | 'getSession'> & {
  verifyOtp(params: { token_hash: string; type: 'magiclink' }): Promise<{ error: unknown }>
}

export async function extensionSignIn(auth: HandoffAuth, token_hash: string | null, next: string | null): Promise<string> {
  const back = safeNext(next) ?? '/dashboard'
  try {
    // getUser clears the stored session only when Supabase says it's gone, so one still stored is live (#355).
    if (!token_hash || (await auth.getUser()).data.user || (await auth.getSession()).data.session) return back
    const { error } = await auth.verifyOtp({ token_hash, type: 'magiclink' })
    if (!error) return back
  } catch {}
  return `/auth?next=${encodeURIComponent(back)}`
}

type ExtensionRuntime = {
  lastError?: { message?: string }
  sendMessage(id: string, message: unknown, callback: (response: unknown) => void): void
}

// The token comes from the extension, never the URL, so a link someone else
// built can't sign this browser in to their account (#463).
export function askExtension(runtime: ExtensionRuntime | undefined, extensionId: string, timeoutMs = 3000): Promise<string | null> {
  return new Promise((resolve) => {
    if (!runtime?.sendMessage) return resolve(null)
    const timer = setTimeout(() => resolve(null), timeoutMs)
    try {
      runtime.sendMessage(extensionId, { type: 'WEB_SIGN_IN' }, (response) => {
        clearTimeout(timer)
        const token = !runtime.lastError && (response as { token_hash?: unknown } | undefined)?.token_hash
        resolve(typeof token === 'string' ? token : null)
      })
    } catch {
      clearTimeout(timer)
      resolve(null)
    }
  })
}
