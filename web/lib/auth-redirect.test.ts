import { describe, expect, it } from 'vitest'
import { afterOAuth, askExtension, extensionSignIn, hashReturn, hashTokens, linkDecision, oauthCancelled, oauthErrorDescription, oauthRedirectUrl, safeNext, sessionSwitch } from './auth-redirect'

describe('oauthErrorDescription', () => {
  it('reads Supabase\'s reason from the query or the fragment', () => {
    expect(oauthErrorDescription('?oauth=1&error=server_error&error_description=Database+error+saving+new+user', '')).toBe('Database error saving new user')
    expect(oauthErrorDescription('?oauth=1', '#error=server_error&error_description=Unsupported%20provider')).toBe('Unsupported provider')
  })
  it('is empty when there is no reason', () => {
    expect(oauthErrorDescription('?oauth=1&code=abc', '')).toBe('')
  })
})

describe('oauthCancelled', () => {
  it('is true when Google reports access_denied, in the query or the fragment', () => {
    expect(oauthCancelled('?oauth=1&error=access_denied&error_description=', '')).toBe(true)
    expect(oauthCancelled('?oauth=1', '#error=access_denied&error_code=access_denied')).toBe(true)
  })
  it('is false for other errors and for a normal return', () => {
    expect(oauthCancelled('?oauth=1&error=server_error', '')).toBe(false)
    expect(oauthCancelled('?oauth=1&code=abc', '')).toBe(false)
  })
})

describe('Google sign-in redirects', () => {
  it('returns to /auth marked as an OAuth sign-in', () => {
    expect(oauthRedirectUrl('https://www.cover-me.dev', null)).toBe('https://www.cover-me.dev/auth?oauth=1')
  })
  it('keeps the Pro intent through the round trip', () => {
    expect(oauthRedirectUrl('https://www.cover-me.dev', 'pro')).toBe('https://www.cover-me.dev/auth?oauth=1&plan=pro')
    expect(afterOAuth('pro')).toBe('/dashboard?upgrade=1')
  })
  it('lands everyone else on the dashboard', () => {
    expect(afterOAuth(null)).toBe('/dashboard')
    expect(afterOAuth('anything-else')).toBe('/dashboard')
  })
  it('returns to the dashboard page that sent the user to sign in', () => {
    expect(oauthRedirectUrl('https://www.cover-me.dev', null, '/dashboard/applications'))
      .toBe('https://www.cover-me.dev/auth?oauth=1&next=%2Fdashboard%2Fapplications')
    expect(afterOAuth(null, '/dashboard/applications')).toBe('/dashboard/applications')
    expect(afterOAuth('pro', '/dashboard/applications')).toBe('/dashboard?upgrade=1')
  })
})

describe('safeNext', () => {
  it('allows dashboard paths and gift trial links only', () => {
    expect(safeNext('/dashboard')).toBe('/dashboard')
    expect(safeNext('/dashboard/applications')).toBe('/dashboard/applications')
    expect(safeNext('/redeem/Ab3_x-9Zq2')).toBe('/redeem/Ab3_x-9Zq2')
    for (const bad of ['https://evil.example/dashboard', '//evil.example', '/dashboard/../x', '/dashboardx', '/dashboard?x=1', '/\\evil.example', '/redeem', '/redeem/', '/redeem/a/b', '/redeem/a?x=1', '/redeem/..', null, '']) {
      expect(safeNext(bad)).toBeNull()
    }
  })
})

describe('hashReturn', () => {
  it('opens a sign-up link on "confirmed" and a recovery link on "reset"', () => {
    expect(hashReturn('#access_token=x&refresh_token=y&type=signup')).toEqual({ view: 'confirmed', error: '' })
    expect(hashReturn('#access_token=x&refresh_token=y&type=recovery')).toEqual({ view: 'reset', error: '' })
    expect(hashReturn('#access_token=x&refresh_token=y&type=magiclink')).toEqual({ view: null, error: '' })
  })
  it('names an expired or used link, else shows Supabase\'s reason', () => {
    expect(hashReturn('#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired').error)
      .toBe('That confirmation link has expired. Sign in or sign up again to get a new one.')
    expect(hashReturn('#error=access_denied&error_code=access_denied').error)
      .toBe('This link is invalid or has already been used. Sign in or request a new link.')
    expect(hashReturn('#error=server_error&error_description=Database+error')).toEqual({ view: null, error: 'Database error' })
    expect(hashReturn('#error=server_error')).toEqual({ view: null, error: 'Something went wrong. Please try again.' })
  })
  it('shows a reason with a literal percent sign without throwing', () => {
    expect(hashReturn('#error=server_error&error_description=100%25+used')).toEqual({ view: null, error: '100% used' })
  })
  it('is empty with no hash or no token', () => {
    expect(hashReturn('')).toEqual({ view: null, error: '' })
    expect(hashReturn('#type=signup')).toEqual({ view: null, error: '' })
  })
})

describe('hashTokens', () => {
  it('reads the token pair from an email link fragment', () => {
    expect(hashTokens('#access_token=a&refresh_token=r&type=signup')).toEqual({ access_token: 'a', refresh_token: 'r' })
  })
  it('reads a recovery link', () => {
    expect(hashTokens('#access_token=a&refresh_token=r&type=recovery')).toEqual({ access_token: 'a', refresh_token: 'r' })
  })
  it('is null for a link type /auth has no view for', () => {
    expect(hashTokens('#access_token=a&refresh_token=r')).toBeNull()
    expect(hashTokens('#access_token=a&refresh_token=r&type=magiclink')).toBeNull()
  })
  it('is null without both tokens or with an error', () => {
    expect(hashTokens('#access_token=a&type=signup')).toBeNull()
    expect(hashTokens('#error=access_denied&access_token=a&refresh_token=r&type=signup')).toBeNull()
    expect(hashTokens('')).toBeNull()
  })
})

describe('sessionSwitch', () => {
  it('signs in when nobody is signed in', () => {
    expect(sessionSwitch('user-b', undefined, false)).toBe('set')
  })
  it('signs in again when the link is for the signed-in account', () => {
    expect(sessionSwitch('user-a', 'user-a', true)).toBe('set')
  })
  it('asks before replacing a different signed-in account', () => {
    expect(sessionSwitch('user-b', 'user-a', true)).toBe('ask')
  })
  it('asks when the link\'s account can\'t be read', () => {
    expect(sessionSwitch(undefined, 'user-a', true)).toBe('ask')
  })
  it("asks when a session is stored but its user can't be read", () => {
    expect(sessionSwitch('user-b', undefined, true)).toBe('ask')
  })
})

describe('linkDecision', () => {
  const tokens = { access_token: 'token-b', refresh_token: 'refresh-b' }
  const a = { id: 'user-a', email: 'a@example.test' }
  const b = { id: 'user-b', email: 'b@example.test' }
  const auth = (current: typeof a | null, session: typeof a | null = null) => ({
    getUser: async (jwt?: string) => ({ data: { user: jwt ? b : current } }),
    getSession: async () => ({ data: { session: session && { user: session } } }),
  })

  it('signs in when nobody is signed in', async () => {
    expect(await linkDecision(auth(null), tokens, () => false)).toEqual({ action: 'set' })
  })
  it('asks with both emails when another account is signed in', async () => {
    expect(await linkDecision(auth(a), tokens, () => true)).toEqual({ action: 'ask', email: 'b@example.test', current: 'a@example.test' })
  })
  it('falls back to the stored session when the user lookup fails', async () => {
    expect(await linkDecision(auth(null, a), tokens, () => false)).toEqual({ action: 'ask', email: 'b@example.test', current: 'a@example.test' })
  })
  it("asks when a session cookie is stored but no user can be read", async () => {
    expect(await linkDecision(auth(null), tokens, () => true)).toEqual({ action: 'ask', email: 'b@example.test', current: '' })
  })
  it('reads the cookie only after the lookups finish', async () => {
    let stored = true
    const slow = {
      getUser: async (jwt?: string) => { stored = false; return { data: { user: jwt ? b : null } } },
      getSession: async () => ({ data: { session: null } }),
    }
    expect(await linkDecision(slow, tokens, () => stored)).toEqual({ action: 'set' })
  })
  it('fails when a lookup throws', async () => {
    const broken = { getUser: async () => { throw new Error('bad response') }, getSession: async () => ({ data: { session: null } }) }
    expect(await linkDecision(broken, tokens, () => true)).toEqual({ action: 'fail' })
  })
})

describe('extensionSignIn', () => {
  const auth = (current: { id: string; email: string } | null, verifyError: Error | null = null) => {
    const verified: unknown[] = []
    return {
      verified,
      getUser: async () => ({ data: { user: current } }),
      getSession: async () => ({ data: { session: null } }),
      verifyOtp: async (params: unknown) => {
        verified.push(params)
        return { error: verifyError }
      },
    }
  }

  it('signs a signed-out visitor in with the token, then opens next', async () => {
    const a = auth(null)
    expect(await extensionSignIn(a, 'abc123', '/dashboard/applications')).toBe('/dashboard/applications')
    expect(a.verified).toEqual([{ token_hash: 'abc123', type: 'magiclink' }])
  })

  it('leaves an already signed-in website alone, whichever account it is', async () => {
    const a = auth({ id: 'user-b', email: 'b@example.test' })
    expect(await extensionSignIn(a, 'abc123', '/dashboard')).toBe('/dashboard')
    expect(a.verified).toEqual([])
  })

  it('sends the visitor to sign in when the token fails, keeping where they were going', async () => {
    const a = auth(null, new Error('Token has expired or is invalid'))
    expect(await extensionSignIn(a, 'used', '/dashboard/applications')).toBe('/auth?next=%2Fdashboard%2Fapplications')
  })

  it('only opens a dashboard page, whatever next says', async () => {
    expect(await extensionSignIn(auth(null), 'abc123', 'https://evil.example')).toBe('/dashboard')
    expect(await extensionSignIn(auth(null), 'abc123', null)).toBe('/dashboard')
  })

  it('opens next without signing in when the extension gave no token', async () => {
    const a = auth(null)
    expect(await extensionSignIn(a, null, '/dashboard')).toBe('/dashboard')
    expect(a.verified).toEqual([])
  })

  it('sends the visitor to sign in when the website cannot reach Supabase', async () => {
    const offline = { ...auth(null), getUser: async () => { throw new TypeError('Failed to fetch') } }
    expect(await extensionSignIn(offline, 'abc123', '/dashboard')).toBe('/auth?next=%2Fdashboard')
  })

  it('leaves a stored website session alone when Supabase cannot confirm it', async () => {
    const stored = { id: 'user-b', email: 'b@example.test' }
    const a = { ...auth(null), getSession: async () => ({ data: { session: { user: stored } } }) }
    expect(await extensionSignIn(a, 'abc123', '/dashboard')).toBe('/dashboard')
    expect(a.verified).toEqual([])
  })
})

describe('askExtension', () => {
  const runtime = (reply: unknown, lastError?: { message: string }) => {
    const sent: unknown[] = []
    return {
      sent,
      lastError,
      sendMessage: (id: string, message: unknown, callback: (response: unknown) => void) => {
        sent.push({ id, message })
        callback(reply)
      },
    }
  }

  it('asks the Cover Me extension by its ID for the sign-in it started', async () => {
    const r = runtime({ token_hash: 'abc123' })
    expect(await askExtension(r, 'ext-id')).toBe('abc123')
    expect(r.sent).toEqual([{ id: 'ext-id', message: { type: 'WEB_SIGN_IN' } }])
  })

  it('gets nothing when the extension has no sign-in waiting or is not installed', async () => {
    expect(await askExtension(runtime({}), 'ext-id')).toBeNull()
    expect(await askExtension(runtime(undefined, { message: 'Could not establish connection' }), 'ext-id')).toBeNull()
    expect(await askExtension(undefined, 'ext-id')).toBeNull()
  })

  it('stops waiting when the extension never answers', async () => {
    const silent = { sendMessage: () => {} }
    expect(await askExtension(silent, 'ext-id', 10)).toBeNull()
  })
})
