import { useEffect, useRef, useState } from 'react'
import { completeSignIn, EmailConfirmationRequiredError, ensureValidSession, fetchTier, sendSignUpCode, signIn, signOut, signUp, verifySignUpCode } from '../../lib/auth'
import type { GoogleSignInResponse } from '../../lib/auth'
import { GOOGLE_SIGNIN } from '../../lib/config'
import { encryptApiKey } from '../../lib/crypto'
import { inboxFor } from '../../lib/inbox'
import { clearPendingSignUp, clearSession, getCachedTier, getPendingSignUp, getMode, getSettings, resolveMode, saveCachedTier, savePendingSignUp, saveSettings, takeGoogleSignInError, watchGoogleSignInError, takeSessionEnded, watchSession, type PendingSignUp } from '../../lib/storage'
import type { AIProvider, AppMode, AuthSession } from '../../types'
import DashboardLink from './DashboardLink'
import GoogleIcon from './GoogleIcon'
import { ArrowUpRightIcon, ClaudeIcon, LockIcon, OpenAIIcon } from './icons'
import UpgradePrompt from './UpgradePrompt'

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'
type AuthStatus = 'idle' | 'loading'
type AuthView = 'signin' | 'signup'

const MASKED = '••••••••••••••••'
// Supabase's default wait between sign-up emails to one address (#534).
const RESEND_WAIT_MS = 60_000


function codeIn(text: string): string | null {
  return text.match(/(?<!\d)\d(?:[\s-]?\d){5}(?!\d)/)?.[0].replace(/\D/g, '') ?? null
}

export default function AccountPanel({ initialView = 'signin', onWelcomeTab = false }: { initialView?: AuthView; onWelcomeTab?: boolean }) {
  // The welcome tab leaves out the upgrade and dashboard links so onboarding
  // stays on the first letter (#25).
  const links = !onWelcomeTab
  const from = onWelcomeTab ? 'extension' : 'popup'
  const [mode, setMode] = useState<AppMode>('hosted')
  const [loaded, setLoaded] = useState(false)

  const [provider, setProvider] = useState<AIProvider>('claude')
  const [apiKey, setApiKey] = useState('')
  const [keyDirty, setKeyDirty] = useState(false)
  const [showKey, setShowKey] = useState(false)
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle')
  const [saveError, setSaveError] = useState('')
  const [editingKey, setEditingKey] = useState(false)

  const [session, setSession] = useState<AuthSession | null>(null)
  // null until known: no badge and no upgrade button rather than a wrong one (#25).
  const [tier, setTier] = useState<string | null>(null)
  const [authView, setAuthView] = useState<AuthView>(initialView)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  // The signup box (#114): unticked until the user ticks it.
  const [productUpdates, setProductUpdates] = useState(false)
  const [authStatus, setAuthStatus] = useState<AuthStatus>('idle')
  const [googleBusy, setGoogleBusy] = useState(false)
  const [authError, setAuthError] = useState('')
  const [authNotice, setAuthNotice] = useState('')
  const [waiting, setWaiting] = useState<PendingSignUp | null>(null)
  const [code, setCode] = useState('')
  const [resending, setResending] = useState(false)
  const [now, setNow] = useState(Date.now)
  const [avatarFailed, setAvatarFailed] = useState(false) // offline, or Google's link expired (#16)
  // The load, the sign-in handlers and the session watcher can all report the
  // same session; fetch the tier once per session (#16).
  const shownToken = useRef<string | null>(null)

  useEffect(() => {
    const noticeIfEnded = () => takeSessionEnded().then((ended) => { if (ended) setAuthNotice('Your session ended. Sign in again.') })
    Promise.all([getSettings(), ensureValidSession(), getPendingSignUp()]).then(async ([s, sess, pending]) => {
      setMode(resolveMode(s))
      if (s) {
        setProvider(s.provider)
        if (s.apiKey) setApiKey(MASKED)
      }
      if (sess) signedIn(sess)
      else void noticeIfEnded()
      if (!sess && pending) {
        setWaiting(pending)
      }
      setLoaded(true)
    })
    // A Google sign-in started from the popup fails after the popup closed (#16).
    takeGoogleSignInError().then((msg) => { if (msg && !shownToken.current) setAuthError(msg) })
    // The worker may finish a Google sign-in after this panel opened, and the
    // welcome tab should follow a sign-in or sign-out made in the popup. A
    // token refresh lands here too, so take the mode from storage rather than
    // assuming hosted (completeSignIn saves hosted mode before the session, #16).
    const stopSession = watchSession((sess) => {
      if (sess) {
        getMode().then(setMode)
        signedIn(sess)
      } else {
        shownToken.current = null
        setSession(null)
        setTier(null) // the next account's badge must not show this one's tier (#16)
        void noticeIfEnded()
      }
    })
    // A flow that fails while this panel is open: show it now, not next open (#16).
    const stopError = watchGoogleSignInError((msg) => {
      if (!shownToken.current) setAuthError(msg) // signed in: nothing to show it on (#16)
      void takeGoogleSignInError()
    })
    return () => { stopSession(); stopError() }
  }, [])

  const resendWait = waiting ? Math.max(0, Math.ceil((waiting.sentAt + RESEND_WAIT_MS - now) / 1000)) : 0
  useEffect(() => {
    if (!resendWait) return
    const tick = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(tick)
  }, [resendWait > 0])

  async function switchMode(next: AppMode) {
    stopWaiting()
    setMode(next)
    const existing = await getSettings()
    await saveSettings({ provider: existing?.provider ?? 'claude', apiKey: existing?.apiKey ?? '', mode: next })
  }

  async function saveBYOK() {
    setSaveStatus('saving')
    setSaveError('')
    try {
      const existing = await getSettings()
      const encryptedKey = keyDirty
        ? await encryptApiKey(apiKey.trim())
        : (existing?.apiKey ?? '')

      if (!encryptedKey) {
        setSaveError('Please enter your API key.')
        setSaveStatus('error')
        return
      }

      await saveSettings({ provider, apiKey: encryptedKey, mode: 'byok' })
      if (keyDirty) { setApiKey(MASKED); setKeyDirty(false) }
      setEditingKey(false)
      setSaveStatus('saved')
      setTimeout(() => setSaveStatus('idle'), 2000)
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save settings')
      setSaveStatus('error')
    }
  }

  function startWaiting(address: string, sent = true) {
    const pending = { email: address, sentAt: sent ? Date.now() : 0 }
    setWaiting(pending)
    setNow(Date.now())
    setCode('')
    setPassword('')
    void savePendingSignUp(pending)
  }

  function stopWaiting() {
    setWaiting(null)
    setCode('')
    void clearPendingSignUp()
  }

  function signedIn(sess: AuthSession) {
    setSession(sess)
    setWaiting(null)
    setAuthNotice('')
    setEmail('')
    setPassword('')
    setAuthError('') // an old failure would reappear on the form after sign-out (#16)
    if (shownToken.current === sess.access_token) return
    shownToken.current = sess.access_token
    // The last known tier at once, so a Pro account doesn't flash "Upgrade"
    // while the lookup runs; the lookup's answer wins when it lands (#25).
    let looked = false
    // A lookup that lands after a sign-out or a switch of account belongs to
    // the old session: it must not set or cache this one's tier (#25).
    const current = () => shownToken.current === sess.access_token
    getCachedTier().then((cached) => { if (cached && !looked && current()) setTier(cached) })
    fetchTier(sess.user.id, sess.access_token).then(async (t) => {
      looked = true
      if (!current()) return
      if (t) {
        setTier(t)
        await saveCachedTier(t)
      } else {
        // Lookup failed (offline, say): show the last known tier, retry next time (#16).
        const cached = await getCachedTier()
        if (!current()) return
        shownToken.current = null
        if (cached) setTier(cached)
      }
    })
  }

  async function handleAuth() {
    setAuthStatus('loading')
    setAuthError('')
    setAuthNotice('')
    try {
      const sess = authView === 'signin'
        ? await signIn(email, password)
        : await signUp(email, password, productUpdates, from)
      await finishSignIn(sess)
    } catch (err) {
      if (err instanceof EmailConfirmationRequiredError) {
        const sent = authView === 'signup' || await sendSignUpCode(email, from).then(() => true, (e) => {
          setAuthError(e instanceof Error ? e.message : "Couldn't send a new code.")
          return false
        })
        startWaiting(email, sent)
      } else {
        setAuthError(err instanceof Error ? err.message : 'Authentication failed')
      }
    } finally {
      setAuthStatus('idle')
    }
  }

  async function handleCode() {
    if (!waiting) return
    setAuthStatus('loading')
    setAuthError('')
    setAuthNotice('')
    try {
      await finishSignIn(await verifySignUpCode(waiting.email, code))
      stopWaiting()
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Couldn't check the code. Please try again.")
    } finally {
      setAuthStatus('idle')
    }
  }

  async function handleResend() {
    if (!waiting) return
    setResending(true)
    setAuthError('')
    setAuthNotice('')
    try {
      await sendSignUpCode(waiting.email, from)
      startWaiting(waiting.email)
      setAuthNotice('We sent a new code. Use the newest one.')
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Couldn't send a new code. Please try again.")
    } finally {
      setResending(false)
    }
  }

  function leaveCode(view: AuthView) {
    const address = waiting?.email ?? ''
    stopWaiting()
    switchAuthView(view)
    if (view === 'signin') setEmail(address)
  }

  async function finishSignIn(sess: AuthSession) {
    await completeSignIn(sess)
    setEmail('')
    setPassword('')
    setAuthNotice('')
    signedIn(sess)
  }

  // The worker runs the flow (see handleGoogleSignIn). In the popup this
  // usually never resolves, because the popup closes when Google's window opens (#16).
  async function handleGoogle() {
    setGoogleBusy(true)
    setAuthError('')
    setAuthNotice('')
    try {
      const res = await chrome.runtime.sendMessage({ type: 'GOOGLE_SIGN_IN', productUpdates: authView === 'signup' && productUpdates }) as GoogleSignInResponse
      if (res.success) signedIn(res.session)
      else if (!res.cancelled) {
        setAuthError(res.error || 'Google sign-in failed')
        await takeGoogleSignInError() // shown here; don't show it again next open (#16)
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in failed')
    } finally {
      setGoogleBusy(false)
    }
  }

  async function handleSignOut() {
    if (session) await signOut(session.access_token).catch(() => {})
    await clearSession()
    setSession(null)
  }

  function switchAuthView(v: AuthView) {
    setAuthView(v)
    setAuthError('')
    setAuthNotice('')
    setShowPassword(false)
    if (v === 'signup') {
      setEmail('')
      setPassword('')
      setProductUpdates(false)
    }
  }

  const emailInitial = session?.user.email?.[0]?.toUpperCase() ?? '?'
  const inbox = waiting ? inboxFor(waiting.email) : null
  const isPro = tier === 'hosted_pro'

  // Until the first read, a signed-in user would see the sign-in form for a frame (#342).
  if (!loaded) return null
  const keySaved = mode === 'byok' && apiKey === MASKED && !keyDirty && !editingKey

  return (
    <>
      {/* Once signed in, the account card's badge states the plan (#16). */}
      {!(mode === 'hosted' && session) && !keySaved && (
        <p className="hint hint-intro">
          {mode === 'hosted'
            ? 'Free: 10 letters or resumes to start, then 5 a week.'
            : 'Claude or OpenAI, unlimited. Your key stays on this device.'}
        </p>
      )}

      {keySaved && (
        <>
          <div className="account-card">
            <div className="account-row">
              <div className="account-avatar">{provider === 'claude' ? <ClaudeIcon /> : <OpenAIIcon />}</div>
              <div className="account-info">
                <div className="account-email">{provider === 'claude' ? 'Claude' : 'OpenAI'} key saved</div>
                <span className="account-key-hint">Encrypted on this device</span>
              </div>
              <button className="auth-link account-signout" onClick={() => setEditingKey(true)}>Change</button>
            </div>
          </div>
          <p className="auth-switch">
            <button className="auth-link" onClick={() => switchMode('hosted')}>Use a free Cover Me account instead →</button>
          </p>
        </>
      )}

      {mode === 'byok' && !keySaved && (
        <>
          <div className="form-group">
            <label className="form-label">AI Provider</label>
            <div className="provider-toggle">
              {(['claude', 'openai'] as AIProvider[]).map((p) => (
                <button
                  key={p}
                  className={`provider-option${provider === p ? ' active' : ''}`}
                  onClick={() => setProvider(p)}
                >
                  {p === 'claude' ? <><ClaudeIcon />Claude</> : <><OpenAIIcon />OpenAI</>}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">API Key</label>
            <div className="input-wrap">
              <input
                className="form-input with-eye"
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                placeholder={provider === 'claude' ? 'sk-ant-api03-…' : 'sk-proj-…'}
                onChange={(e) => { setApiKey(e.target.value); setKeyDirty(true) }}
                onFocus={() => {
                  if (!keyDirty && apiKey === MASKED) { setApiKey(''); setKeyDirty(true) }
                }}
              />
              <button className="input-eye-btn" onClick={() => setShowKey(v => !v)} title={showKey ? 'Hide' : 'Show'}>
                {showKey ? (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94" />
                    <path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
            <p className="hint hint-under"><LockIcon />Encrypted locally — never sent to our servers.</p>
          </div>

          {saveStatus === 'error' && <div className="error-box">{saveError}</div>}

          <button className="btn btn-primary" onClick={saveBYOK} disabled={saveStatus === 'saving'}>
            {saveStatus === 'saving' ? 'Saving…' : saveStatus === 'saved' ? '✓  Saved' : 'Save Settings'}
          </button>

          <p className="auth-switch">
            <button className="auth-link" onClick={() => switchMode('hosted')}>Use a free Cover Me account instead →</button>
          </p>
        </>
      )}

      {mode === 'hosted' && (
        <>
          {session ? (
            <div className="account-card">
              <div className="account-row">
                <div className="account-avatar">
                  {session.user.avatar_url && !avatarFailed ? (
                    <img src={session.user.avatar_url} alt="" referrerPolicy="no-referrer" onError={() => setAvatarFailed(true)} />
                  ) : emailInitial}
                </div>
                <div className="account-info">
                  <div className="account-email" title={session.user.email}>{session.user.email}</div>
                  {tier && (
                    <span className={isPro ? 'tier-badge tier-badge-pro' : 'tier-badge'}>
                      {isPro ? '★ Pro' : 'Free'}
                    </span>
                  )}
                </div>
                <button className="auth-link account-signout" onClick={handleSignOut}>Sign out</button>
              </div>
              {links && (
                <>
                  {/* Free accounts keep the filled button for Upgrade, below (#213). */}
                  <DashboardLink className={`btn ${isPro ? 'btn-primary' : 'btn-secondary'} account-dashboard`} path="/dashboard">
                    Open your dashboard <ArrowUpRightIcon />
                  </DashboardLink>
                  <p className="account-dashboard-hint">Your usage and your applications, on any device</p>
                </>
              )}
            </div>
          ) : waiting ? (
            <>
              <div className="notice-box">
                We emailed a 6-digit code to <strong>{waiting.email}</strong>.
                {inbox && <> Open <a href={inbox.url} target="_blank" rel="noreferrer">{inbox.name}<span className="sr-only"> (opens in a new tab)</span><ArrowUpRightIcon /></a>.</>}
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="signup-code">6-digit code</label>
                <div className="code-boxes">
                  <input
                    id="signup-code"
                    type="text"
                    className="code-boxes-input"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    autoFocus
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    onKeyDown={(e) => { if (e.key === 'Enter' && code.length === 6 && authStatus !== 'loading') handleCode() }}
                    onPaste={(e) => {
                      const pasted = codeIn(e.clipboardData.getData('text'))
                      if (!pasted) return
                      e.preventDefault()
                      setCode(pasted)
                      setAuthError('')
                      setAuthNotice('')
                    }}
                  />
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <span key={i} className={i === Math.min(code.length, 5) ? 'code-box code-box-next' : 'code-box'} aria-hidden="true">{code[i]}</span>
                  ))}
                </div>
              </div>

              {authError && <div className="error-box" role="alert">{authError}</div>}
              <div className={authNotice ? 'notice-box' : undefined} role="status">{authNotice}</div>

              <button className="btn btn-primary" onClick={handleCode} disabled={code.length !== 6 || authStatus === 'loading'}>
                {authStatus === 'loading' ? 'Confirming…' : 'Confirm'}
              </button>
              <button className="btn btn-secondary signup-resend" onClick={handleResend} disabled={resending || resendWait > 0}>
                {resendWait > 0 ? `Send a new code (${resendWait} s)` : 'Send a new code'}
              </button>

              <p className="auth-switch">
                Already have an account, or clicked the link in the email?{' '}
                <button className="auth-link" onClick={() => leaveCode('signin')}>Sign in →</button>
              </p>
              <p className="auth-switch">
                <button className="auth-link" onClick={() => leaveCode('signup')}>Use a different email</button>
              </p>
              <p className="auth-switch">
                <button className="auth-link" onClick={() => switchMode('byok')}>I have an API key →</button>
              </p>
            </>
          ) : (
            <>
              {authNotice && <div className="notice-box notice-warn" role="status">{authNotice}</div>}
              {/* Above both ways in, so it reads as applying to Google too (#114). */}
              <div className={`context-panel${authView === 'signup' ? ' open' : ''}`} {...(authView !== 'signup' && { inert: '' })}>
                <div className="context-panel-inner">
                  <label className="compact-toggle signup-updates">
                    <input type="checkbox" checked={productUpdates} onChange={(e) => setProductUpdates(e.target.checked)} />
                    Email me about new features (a few times a year)
                  </label>
                </div>
              </div>

              {GOOGLE_SIGNIN && (
                <>
                  <button className="btn btn-google" onClick={handleGoogle} disabled={googleBusy || authStatus === 'loading'}>
                    <GoogleIcon />
                    Continue with Google
                  </button>
                  <div className="auth-divider"><span>or use email</span></div>
                </>
              )}

              <div className="form-group">
                <label className="form-label">Email</label>
                <input
                  className="form-input"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  autoComplete="email"
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Password</label>
                <div className="input-wrap">
                  <input
                    className="form-input with-eye"
                    type={showPassword ? 'text' : 'password'}
                    placeholder={authView === 'signup' ? 'At least 6 characters' : '••••••••'}
                    value={password}
                    autoComplete={authView === 'signin' ? 'current-password' : 'new-password'}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter' && email && password) handleAuth() }}
                  />
                  <button className="input-eye-btn" onClick={() => setShowPassword(v => !v)} title={showPassword ? 'Hide' : 'Show'}>
                    {showPassword ? (
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94" />
                        <path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    ) : (
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              {authError && <div className="error-box">{authError}</div>}

              <button
                className={GOOGLE_SIGNIN ? 'btn btn-secondary' : 'btn btn-primary'}
                onClick={handleAuth}
                disabled={authStatus === 'loading' || !email || !password}
              >
                {authStatus === 'loading'
                  ? (authView === 'signin' ? 'Signing in…' : 'Creating account…')
                  : (authView === 'signin' ? 'Sign In' : 'Create Free Account')}
              </button>

              <p className="auth-switch">
                {authView === 'signin' ? (
                  <>No account?{' '}
                    <button className="auth-link" onClick={() => switchAuthView('signup')}>
                      Create one free →
                    </button>
                  </>
                ) : (
                  <>Already have an account?{' '}
                    <button className="auth-link" onClick={() => switchAuthView('signin')}>
                      Sign in →
                    </button>
                  </>
                )}
              </p>

              <p className="auth-switch">
                <button className="auth-link" onClick={() => switchMode('byok')}>I have an API key →</button>
              </p>
            </>
          )}

          {session && links && tier === 'hosted_free' && (
            <section className="page-read-setting" aria-labelledby="go-pro-title">
              <h2 id="go-pro-title" className="page-read-setting-title">Go Pro</h2>
              <UpgradePrompt />
            </section>
          )}
        </>
      )}
    </>
  )
}
