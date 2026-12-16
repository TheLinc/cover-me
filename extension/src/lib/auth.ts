import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, WEB_URL } from './config'
import { fetchUntilQuiet } from './fetch-until-quiet'
import { restoreDesign, sha256Hex } from './design'
import { resetProfileLinks } from './profile-links'
import { clearFailedRuns, clearResume, endSession, getCachedTier, getResume, getSession, getMode, getSettings, saveGoogleSignInError, saveCachedTier, saveResume, saveSession, saveSettings, takeGoogleSignInError, takeSessionEnded, type DesignFile } from './storage'
import { isValidResume } from './ai/resume-tailor'
import { derivePlanningProgress, deriveTailorProgress } from './ai/tailor-progress'
import { LETTER_PROGRESS } from './progress-steps'
import type { ApplicationRecord, AuthSession, CoverJob, CoverLetter, JobData, ParsedResume, ResumeData, TailoredHistoryEntry, TailoredResume } from '../types'
import type { ResumeLook } from './resume-template'
import type { AnswerRevision } from './ai/answer'

// Asks the backend for the resume fields older extensions can't print (a
// headline, project links and tech, section entries, grouped skills); without
// it they come folded into the old ones (backend/.../_shared/resume-fields.ts) (#190).
const RESUME_FIELDS = { 'X-Resume-Fields': '2' }

export class EmailConfirmationRequiredError extends Error {}

// The functions answer an ended session and a merely expired token (a slow
// clock, a refresh that failed offline) alike, so a refresh tells them apart (#490).
async function fetchHosted(url: string, init: RequestInit, ms: number): Promise<Response> {
  const res = await fetchUntilQuiet(url, init, ms)
  if (res.status !== 401) return res
  const data = await res.clone().json().catch(() => ({})) as Record<string, unknown>
  if (data.error !== 'Invalid token') return res
  const stored = await getSession()
  if (!stored) throw new Error(SESSION_ENDED)
  const headers = new Headers(init.headers)
  const retryAs = (session: AuthSession | null, user: unknown) => {
    if (!session || user === undefined || session.user.id !== user) throw new Error(SIGN_IN_CHANGED)
    headers.set('Authorization', `Bearer ${session.access_token}`)
    return fetchHosted(url, { ...init, headers }, ms)
  }
  const sent = headers.get('Authorization')?.replace(/^Bearer /, '') ?? ''
  if (sent !== stored.access_token) return retryAs(stored, tokenUser(sent))
  let fresh: AuthSession | undefined
  try {
    fresh = await refreshSession(stored.refresh_token)
  } catch (err) {
    if (!(err instanceof SessionRejectedError)) throw new Error("Couldn't reach your Cover Me account. Check your internet and try again.")
  }
  const now = await getSession()
  if (!now && !fresh) throw new Error(SESSION_ENDED)
  if (now?.refresh_token !== stored.refresh_token) return retryAs(now, stored.user.id)
  if (!fresh) {
    await endSession()
    throw new Error(SESSION_ENDED)
  }
  await saveSession(fresh)
  headers.set('Authorization', `Bearer ${fresh.access_token}`)
  return fetchUntilQuiet(url, { ...init, headers }, ms)
}

const SESSION_ENDED = 'Your session ended. Sign in again.'
const SIGN_IN_CHANGED = 'Your sign-in changed while this was running. Please try again.'

function tokenUser(jwt: string): unknown {
  try {
    return (JSON.parse(atob(jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as { sub?: unknown }).sub
  } catch {
    return undefined
  }
}

function authHeaders(token?: string): HeadersInit {
  const h: HeadersInit = {
    'Content-Type': 'application/json',
    apikey: SUPABASE_PUBLISHABLE_KEY,
  }
  if (token) (h as Record<string, string>)['Authorization'] = `Bearer ${token}`
  return h
}

export async function signIn(email: string, password: string): Promise<AuthSession> {
  const res = await fetchUntilQuiet(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ email, password }),
  }, 15_000)
  const data = await res.json() as Record<string, unknown>
  if (data.error_code === 'email_not_confirmed') throw new EmailConfirmationRequiredError()
  if (!res.ok) throw new Error(authMessage(data, 'Sign in failed'))
  return parseSession(data)
}

// productUpdates: the signup box (#114), sent as user metadata so the signup
// trigger records it (migration 022). Unticked sends nothing.
// from: the confirm page sends a welcome-tab sign-up back to its tab, and a
// popup one, whose popup has closed, to the toolbar button (#458).
export async function signUp(email: string, password: string, productUpdates = false, from: SignUpFrom = 'extension'): Promise<AuthSession> {
  const res = await fetchUntilQuiet(`${SUPABASE_URL}/auth/v1/signup?redirect_to=${confirmRedirect(from)}`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(productUpdates ? { email, password, data: { product_updates: true } } : { email, password }),
  }, 15_000)
  const data = await res.json() as Record<string, unknown>
  if (!res.ok) throw new Error(authMessage(data, 'Sign up failed'))
  if (data.access_token) return parseSession(data)
  // An address that already has an account gets a stand-in user and no email,
  // so whoever knows its password is signed in instead (#534).
  const existing = await signIn(email, password).catch(() => null)
  if (existing) return existing
  throw new EmailConfirmationRequiredError()
}

export async function verifySignUpCode(email: string, code: string): Promise<AuthSession> {
  const res = await fetchUntilQuiet(`${SUPABASE_URL}/auth/v1/verify`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ type: 'email', email, token: code }),
  }, 15_000)
  const data = await res.json() as Record<string, unknown>
  if (data.error_code === 'otp_expired') throw new Error("That code didn't work. Use the newest code from your email, or send a new one. If your email is already confirmed, sign in instead.")
  if (!res.ok) throw new Error(authMessage(data, "Couldn't check the code. Please try again."))
  return parseSession(data)
}

type SignUpFrom = 'extension' | 'popup'

const confirmRedirect = (from: SignUpFrom) => encodeURIComponent(`${WEB_URL}/auth?from=${from}`)

export async function sendSignUpCode(email: string, from: SignUpFrom): Promise<void> {
  const res = await fetchUntilQuiet(`${SUPABASE_URL}/auth/v1/resend?redirect_to=${confirmRedirect(from)}`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ type: 'signup', email }),
  }, 15_000)
  if (!res.ok) throw new Error(authMessage(await res.json().catch(() => ({})) as Record<string, unknown>, "Couldn't send a new code. Please try again."))
}

function authMessage(data: Record<string, unknown>, fallback: string): string {
  return (data.error_description as string) ?? (data.message as string) ?? (data.msg as string) ?? fallback
}

// Closing the Google window rejects launchWebAuthFlow; callers treat this as
// "nothing happened" and show no error (#16).
export class GoogleSignInCancelledError extends Error {}

function base64url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export async function pkcePair(): Promise<{ verifier: string; challenge: string }> {
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)))
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)))
  return { verifier, challenge: base64url(digest) }
}

// Supabase OAuth with PKCE inside Chrome's auth window. Supabase redirects to
// https://<extension-id>.chromiumapp.org/?code=…, which must be on the
// project's Redirect URL allowlist (exact ID, never a wildcard).
export async function signInWithGoogle(): Promise<AuthSession> {
  const { verifier, challenge } = await pkcePair()
  const url = `${SUPABASE_URL}/auth/v1/authorize?${new URLSearchParams({
    provider: 'google',
    redirect_to: chrome.identity.getRedirectURL(),
    code_challenge: challenge,
    code_challenge_method: 's256',
    // Supabase passes this to Google. Without it Google signs straight back
    // in to the last account and the user can't pick another (#49).
    prompt: 'select_account',
  })}`

  let callback: string | undefined
  try {
    callback = await chrome.identity.launchWebAuthFlow({ url, interactive: true })
  } catch (err) {
    const message = err instanceof Error ? err.message : ''
    // Chrome's message when the user closes the window. Anything else (the
    // page failed to load, say) is a real failure the user should see (#16).
    if (/did not approve/i.test(message)) throw new GoogleSignInCancelledError(message)
    throw new Error(message || 'Google sign-in failed. Please try again.')
  }
  if (!callback) throw new GoogleSignInCancelledError('Sign-in cancelled')

  // Success comes back in the query; Supabase reports errors in the fragment (#16).
  const u = new URL(callback)
  const params = new URLSearchParams(`${u.search.slice(1)}&${u.hash.slice(1)}`)
  const code = params.get('code')
  // access_denied: the user pressed Cancel on Google's consent screen (#16).
  if (params.get('error') === 'access_denied') throw new GoogleSignInCancelledError('Sign-in cancelled')
  if (!code) throw new Error(params.get('error_description') || 'Google sign-in failed. Please try again.')

  const res = await fetchUntilQuiet(`${SUPABASE_URL}/auth/v1/token?grant_type=pkce`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ auth_code: code, code_verifier: verifier }),
  }, 15_000)
  const data = await res.json() as Record<string, unknown>
  if (!res.ok) {
    throw new Error((data.error_description as string) || (data.msg as string) || 'Google sign-in failed. Please try again.')
  }
  return parseSession(data)
}

// Everything a successful sign-in (email or Google) must leave behind for the
// first hosted Generate to work: the session, hosted mode, and one resume on
// both sides (see syncResume). A failed sync is non-fatal: the next hosted
// popup open or upload tries again (#16, #401).
export async function completeSignIn(sess: AuthSession): Promise<void> {
  // A saved Google failure is moot once any sign-in succeeds (#16).
  await takeGoogleSignInError()
  await takeSessionEnded()
  // A run that failed before this sign-in would still show its error on Generate (#490).
  await clearFailedRuns()
  // Mode first: panels watching the session read the mode when it lands (#16).
  const existing = await getSettings()
  await saveSettings({ provider: existing?.provider ?? 'claude', apiKey: existing?.apiKey ?? '', mode: 'hosted' })
  await saveSession(sess)
  // A Google sign-in finishes in the worker with no panel open to do this, and
  // the worker's Pro history sync reads the cached tier. Before the resume
  // sync, which can wait on a Word file download (#174).
  await refreshTier(sess)
  // Links typed with no resume here have no owner to check, so they may be the last account's (#16, #474).
  if (!(await getResume())) await resetProfileLinks()
  await syncResume(sess).catch(() => {})
}

// One resume on both sides, owned by this account:
// - The newer copy wins. On a new device the account's resume comes down, so
//   the user doesn't upload it again; a resume added before signing in goes up.
// - Identical text moves nothing (the server would keep its parsed copy anyway;
//   new text is parsed there in the background as soon as it's uploaded),
//   except a re-read the account hasn't recorded yet (#401).
// - Another account's copy, left in this browser after a sign-out, is never
//   uploaded here: it's removed first, then this account's copy (if any)
//   comes down. Its owner normally has it in their account, unless their last
//   upload failed.
// The comparison uses this device's clock against the server's; a badly wrong
// clock can pick the older copy (#16).
export async function syncResume(sess: AuthSession): Promise<void> {
  const userId = sess.user.id
  const before = await getResume()
  // Removed before the fetch, so a failed fetch can't leave it showing as this account's (#16).
  if (before?.accountId && before.accountId !== userId) await clearResume()
  const [local, remote] = await Promise.all([getResume(), fetchResumeFromBackend(sess.access_token)])
  const mine = local?.text && (!local.accountId || local.accountId === userId) ? local : null
  // Added while signed out: maybe someone else's on a shared browser, so never
  // uploaded here. The account's copy wins when they differ (#16).
  const signedOut = !!mine?.signedOutUpload
  // A re-read the account never got replaces the account's copy only while
  // that copy is still the text it was read from (#401).
  const rereadOf = !!mine?.rereadFrom && !!remote && (remote.text === mine.text || await sha256Hex(new TextEncoder().encode(remote.text)) === mine.rereadFrom)
  // A marked copy whose base text the account no longer has lost to it, whatever the dates (#401).
  const keepMine = mine && (!remote || remote.text === mine.text || rereadOf || (!signedOut && !mine.rereadFrom && Date.parse(mine.updatedAt) >= Date.parse(remote.updatedAt)))

  // Don't overwrite a resume the user added while this ran (#16).
  const current = await getResume()
  if (current?.updatedAt !== local?.updatedAt || current?.text !== local?.text) return

  let next: ResumeData | null = null
  if (remote) {
    const { designHash: _d, ...copy } = remote
    next = { ...copy, accountId: userId }
  }
  if (keepMine) {
    // Matching the account's copy, a signed-out copy is in the account after all (#16).
    // From current: a design check may have finished during the fetch (#401).
    const { signedOutUpload, ...rest } = current ?? mine
    const same = remote?.text === mine.text
    const readerVersion = same ? Math.max(mine.readerVersion ?? 0, remote.readerVersion ?? 0) || undefined : mine.readerVersion
    const uploadedAt = mine.uploadedAt ?? (same ? remote.uploadedAt : undefined)
    next = {
      ...rest, accountId: userId, ...(readerVersion ? { readerVersion } : {}), ...(uploadedAt ? { uploadedAt } : {}),
      ...(signedOutUpload && !same ? { signedOutUpload } : {}),
    }
  }

  // Links edited beside a signed-out copy may be another person's, like the copy (#16, #473).
  if (signedOut && !keepMine) await resetProfileLinks()
  // Tag before uploading: if the upload fails, the copy still isn't claimable
  // by the next account to sign in here, and this account retries next time (#16).
  if (next) await saveResume(next)
  else if (local) await clearResume()
  if (keepMine && !signedOut && (remote?.text !== mine.text || rereadOf)) {
    let refused = false
    try {
      await uploadResumeToBackend(sess.access_token, mine.text, mine.filename, false, {
        readerVersion: next!.readerVersion, uploadedAt: mine.uploadedAt, baseTextHash: rereadOf ? mine.rereadFrom : undefined,
      })
    } catch (err) {
      if (!(err instanceof ResumeChangedError)) throw err
      refused = true
    }
    // Refused: the account's text changed after the fetch, so it wins on the
    // next pass. The mark stays until then, so nothing uploads this copy plain (#401).
    if (refused) return syncResume(sess)
    const saved = await getResume()
    if (saved?.rereadFrom && saved.text === mine.text) {
      const { rereadFrom: _r, ...done } = saved
      await saveResume(done)
    }
  }
  // Pro: the Word file that goes with the account's resume comes down too
  // (#174), unless this computer has its own design for it. A static import:
  // Chrome refuses import() in the service worker, where a Google sign-in runs.
  if (next && remote?.designHash && next.text === remote.text && !next.design) {
    await restoreDesign(sess.access_token, remote.designHash, next.text)
  }
}

// The account's resume, or null when it has none (404). designHash: Pro
// only, the Word file that goes with this text (#174).
async function fetchResumeFromBackend(accessToken: string): Promise<(ResumeData & { designHash?: string }) | null> {
  const res = await fetchHosted(`${SUPABASE_URL}/functions/v1/resume`, {
    headers: { Authorization: `Bearer ${accessToken}`, ...RESUME_FIELDS },
  }, 20_000)
  if (res.status === 404) return null
  const data = await res.json().catch(() => ({})) as Record<string, unknown>
  if (!res.ok) throw new Error((data.error as string) || 'Resume sync failed')
  if (typeof data.text !== 'string' || !data.text) return null
  const designHash = typeof data.design_hash === 'string' ? data.design_hash : undefined
  return {
    text: data.text, filename: (data.filename as string) || 'resume', updatedAt: (data.updated_at as string) || new Date(0).toISOString(),
    ...(designHash ? { designHash } : {}),
    ...(typeof data.reader_version === 'number' ? { readerVersion: data.reader_version } : {}),
    ...(typeof data.uploaded_at === 'string' ? { uploadedAt: data.uploaded_at } : {}),
  }
}

export type GoogleSignInResponse =
  | { success: true; session: AuthSession }
  | { success: false; cancelled: boolean; error?: string }

// The GOOGLE_SIGN_IN message handler. It runs in the service worker because the
// popup closes as soon as Google's window takes focus; the worker finishes the
// sign-in either way, and the popup shows it the next time it opens.
// productUpdates: the signup box (#114). A Google signup can't carry it as
// user metadata, so it's saved once the session exists. A failed save leaves
// the user opted out, never signed out.
export async function handleGoogleSignIn({ productUpdates = false } = {}): Promise<GoogleSignInResponse> {
  try {
    const session = await signInWithGoogle()
    await completeSignIn(session)
    if (productUpdates) {
      await fetchHosted(`${SUPABASE_URL}/functions/v1/email-preferences`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ product_updates: true, source: 'signup' }),
      }, 15_000).catch(() => {})
    }
    return { success: true, session }
  } catch (err) {
    if (err instanceof GoogleSignInCancelledError) {
      await takeGoogleSignInError()
      return { success: false, cancelled: true }
    }
    const error = (err instanceof Error && err.message) || 'Google sign-in failed'
    // Usually nobody is listening: the popup closed when Google's window
    // opened. The next panel to open shows it (#16).
    await saveGoogleSignInError(error)
    return { success: false, cancelled: false, error }
  }
}

// Local: the default global scope also revokes the website's session and every other computer's (#420).
export async function signOut(accessToken: string): Promise<void> {
  await fetchUntilQuiet(`${SUPABASE_URL}/auth/v1/logout?scope=local`, {
    method: 'POST',
    headers: authHeaders(accessToken),
  }, 15_000)
}

async function refreshSession(refreshToken: string): Promise<AuthSession> {
  const res = await fetchUntilQuiet(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ refresh_token: refreshToken }),
  }, 15_000)
  // A server error or rate limit is temporary, like being offline (#16).
  if (res.status >= 500 || res.status === 429) throw new Error('Session refresh unavailable')
  if (!res.ok) throw new SessionRejectedError('Session refresh failed')
  return parseSession(await res.json() as Record<string, unknown>)
}

// The auth server refused the refresh token: the session is over. A network
// error is not this, so being offline doesn't sign anyone out (#16).
class SessionRejectedError extends Error {}

// Returns a valid session (refreshing if near-expiry). Returns null if there's
// no session or the server rejects the refresh; offline, returns the stored one (#16).
export async function ensureValidSession(): Promise<AuthSession | null> {
  const session = await getSession()
  if (!session) return null

  const bufferSecs = 60
  if (session.expires_at > Math.floor(Date.now() / 1000) + bufferSecs) {
    return session
  }

  try {
    const fresh = await refreshSession(session.refresh_token)
    await saveSession(fresh)
    return fresh
  } catch (err) {
    if (!(err instanceof SessionRejectedError)) return session
    await endSession()
    return null
  }
}

// null when the lookup fails (offline, an expired token): callers keep the
// cached tier rather than downgrading a Pro user to free (#16).
export async function fetchTier(userId: string, accessToken: string): Promise<string | null> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/users?select=tier&id=eq.${encodeURIComponent(userId)}&limit=1`,
      // Bounded: a generation waits on this before saving its letter (#181).
      { headers: authHeaders(accessToken), signal: AbortSignal.timeout(5000) },
    )
    if (!res.ok) return null
    const rows = await res.json() as Array<{ tier: string }>
    return rows[0]?.tier ?? 'hosted_free'
  } catch {
    return null
  }
}

// The tier to act on in History. A cached tier other than Pro is checked with
// the server, so an upgrade made in Checkout shows the Pro view at once; a
// cached Pro tier makes no call, since History's Pro requests are refused
// with a 403 once the plan has ended and that rechecks the tier (#181).
export async function currentTier(session: AuthSession): Promise<string | null> {
  const cached = await getCachedTier()
  return cached === 'hosted_pro' ? cached : checkedTier(session)
}

// The tier to act on for a generation: always the server's, so an upgrade
// counts at once and a plan that ended stops marking new letters for the
// account (History saves those without asking). The cached tier when the
// lookup fails (#181).
export async function checkedTier(session: AuthSession): Promise<string | null> {
  return (await refreshTier(session)) ?? getCachedTier()
}

// The server's tier, saved to the cache; null (cache untouched) when the
// lookup fails (#181).
export async function refreshTier(session: AuthSession): Promise<string | null> {
  const fresh = await fetchTier(session.user.id, session.access_token)
  if (fresh) await saveCachedTier(fresh)
  return fresh
}

// kind is the limit the server applied (migration 015): 'starter' or 'weekly'
// for free accounts, 'daily' for Pro's fair-use cap (#10).
export class RateLimitError extends Error {
  readonly code = 'RATE_LIMIT'
  constructor(message: string, readonly kind?: 'starter' | 'weekly' | 'daily') { super(message) }
}

// Pro's daily cap gets its own code so the popup doesn't offer an upgrade to
// someone who is already on Pro (#10).
export function limitErrorCode(err: RateLimitError): 'RATE_LIMIT' | 'FAIR_USE' {
  return err.kind === 'daily' ? 'FAIR_USE' : 'RATE_LIMIT'
}

// The server adds the first-month offer (#213) to the limit text for builds
// without it in the upgrade prompt. This one drops it: the popup keeps the
// text on screen across opens, where its day count would go stale, and the
// upgrade prompt below shows the live offer.
const OFFER_SENTENCE = / Your first month of monthly Pro is discounted at checkout for \d+ more days?\./

function rateLimitError(data: Record<string, unknown>): RateLimitError {
  const kind = (data.allowance as { kind?: 'starter' | 'weekly' | 'daily' } | undefined)?.kind
  return new RateLimitError(((data.error as string) ?? 'Generation limit reached.').replace(OFFER_SENTENCE, ''), kind)
}

export async function generateViaBackend(job: JobData, accessToken: string, supplemental?: string, recent?: string[], signal?: AbortSignal, onProgress?: (progress: string) => void): Promise<{ letter: string } & Pick<CoverJob, 'thinResume' | 'gaps' | 'detail' | 'reviseToken'>> {
  const res = await fetchHosted(`${SUPABASE_URL}/functions/v1/generate`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      // Opts into the step and thinking stream; a function from before it answers with plain JSON (#519).
      Accept: 'application/x-ndjson',
    },
    body: JSON.stringify({ job, supplemental: supplemental?.trim() || undefined, recent }),
    signal,
  }, 30_000)
  const data = (res.ok && (res.headers.get('content-type') ?? '').includes('ndjson') && res.body
    ? await readLetterStream(res.body, onProgress)
    : await res.json()) as Record<string, unknown>
  if (res.status === 429) {
    throw rateLimitError(data)
  }
  // The function sends 200 before the letter is ready (see heartbeatJson in
  // generate/index.ts), so a late failure arrives as { error } with status 200 (#1).
  if (!res.ok || data.error) {
    throw new Error((data.error as string) ?? `Server error ${res.status}`)
  }
  const letter = data.letter as string
  if (!letter) throw new Error('Empty response from server')
  return {
    letter,
    thinResume: data.thinResume as boolean | undefined,
    gaps: data.gaps as string[] | undefined,
    detail: data.detail as CoverJob['detail'],
    reviseToken: data.reviseToken as string | undefined,
  }
}

// Free, so a 429 here is the per-letter cap, not the generation allowance (#454).
export async function reviseViaBackend(job: JobData, accessToken: string, supplemental: string | undefined, revise: { token: string; letter: string; answers: string[] }, signal?: AbortSignal): Promise<string> {
  const res = await fetchHosted(`${SUPABASE_URL}/functions/v1/generate`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ job, supplemental: supplemental?.trim() || undefined, revise }),
    signal,
  }, 30_000)
  const data = await res.json().catch(() => ({})) as Record<string, unknown>
  if (!res.ok || data.error) throw new Error((data.error as string) ?? `Server error ${res.status}`)
  if (!data.letter) throw new Error('The connection dropped before the letter arrived. Please try again.')
  return data.letter as string
}

async function readLetterStream(body: ReadableStream<Uint8Array>, onProgress?: (progress: string) => void): Promise<Record<string, unknown>> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let lineBuf = ''
  let thought = ''
  let result: Record<string, unknown> = { error: 'Invalid response from server. Please try again.' }
  const handleLine = (line: string): void => {
    if (!line.trim()) return
    let ev: Record<string, unknown>
    try {
      ev = JSON.parse(line) as Record<string, unknown>
    } catch {
      return
    }
    if (ev.type === 'step' && typeof ev.step === 'string' && Object.prototype.hasOwnProperty.call(LETTER_PROGRESS, ev.step)) {
      thought = ''
      onProgress?.(LETTER_PROGRESS[ev.step as keyof typeof LETTER_PROGRESS])
    } else if (ev.type === 'thinking' && typeof ev.text === 'string') {
      thought += ev.text
      const planning = derivePlanningProgress(thought)
      if (planning) onProgress?.(planning)
    } else if (ev.type === 'done' || ev.type === 'error') {
      const { type: _, ...rest } = ev
      result = rest
    }
  }
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    lineBuf += decoder.decode(value, { stream: true })
    const lines = lineBuf.split('\n')
    lineBuf = lines.pop() ?? ''
    for (const line of lines) handleLine(line)
  }
  handleLine(lineBuf)
  return result
}

// An answer to an application question (#232). Counts against the answer
// allowance, not letters and resumes. jobSource: whether the job came from
// the page or from saved jobs, for the answer_generated count. revision: a
// change the applicant asked for to the answer in the box; counts the same.
// The account's answer allowance after an answer (migration 032).
export interface AnswerAllowance {
  kind: 'starter' | 'weekly' | 'daily'
  limit: number
  remaining: number
}

export async function answerViaBackend(
  accessToken: string,
  req: { job: JobData; question: string; maxLength?: number; supplemental?: string; jobSource: 'page' | 'saved'; revision?: AnswerRevision },
): Promise<{ answer: string; allowance?: AnswerAllowance }> {
  const res = await fetchHosted(`${SUPABASE_URL}/functions/v1/answer`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(req),
  }, 30_000)
  const data = await res.json().catch(() => ({})) as Record<string, unknown>
  if (res.status === 429) throw rateLimitError(data)
  // Sent as 200 before the answer is ready (heartbeatJson), so a late failure
  // arrives as { error } with status 200 (#232).
  if (!res.ok || data.error) throw new Error((data.error as string) ?? `Server error ${res.status}`)
  const answer = data.answer as string
  // The 200 came early (heartbeatJson), so a reply cut off mid-way (the
  // function stopped, the network dropped) parses to nothing (#232).
  if (!answer) throw new Error('The connection dropped before the answer arrived. Please try again.')
  return { answer, allowance: data.allowance as AnswerAllowance | undefined }
}

// parse: wait for the server's parse of this text and return it, for the
// check of an uploaded Word file (#131). Missing when the server didn't parse
// (an older function, or the account's parse limit). baseTextHash: a re-read
// of the stored file, from the text with this hash; it throws
// ResumeChangedError when the account's text has changed since (#401).
export async function uploadResumeToBackend(
  accessToken: string,
  text: string,
  filename: string,
  parse = false,
  extra: { readerVersion?: number; uploadedAt?: string; baseTextHash?: string } = {},
): Promise<ParsedResume | undefined> {
  const res = await fetchHosted(`${SUPABASE_URL}/functions/v1/resume`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...RESUME_FIELDS,
    },
    body: JSON.stringify({
      text, filename, ...(parse ? { parse: true } : {}),
      readerVersion: extra.readerVersion, uploadedAt: extra.uploadedAt,
      ...(extra.baseTextHash ? { reread: true, baseTextHash: extra.baseTextHash } : {}),
    }),
  }, 30_000)
  const data = await res.json().catch(() => ({})) as Record<string, unknown>
  if (res.status === 409 && extra.baseTextHash) throw new ResumeChangedError((data.error as string) ?? 'Resume changed')
  // A parse answer is sent as it's ready (heartbeatJson), so a late failure comes with status 200 (#131).
  if (!res.ok || data.error) throw new Error((data.error as string) ?? 'Resume sync failed')
  const structured = data.structured as ParsedResume | undefined
  return structured && Array.isArray(structured.experience) ? structured : undefined
}

// Pro: the Word file goes to the account too, so the dashboard can download
// tailored resumes in its design. base64: the file's bytes. textHash: the
// SHA-256 of the resume text it was checked against; the account refuses the
// file if its text has changed since (#131).
export async function uploadDesignFileToBackend(accessToken: string, hash: string, base64: string, textHash: string): Promise<void> {
  const res = await fetchHosted(`${SUPABASE_URL}/functions/v1/resume?file=1`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json', ...RESUME_FIELDS },
    body: JSON.stringify({ hash, docx: base64, textHash }),
  }, 60_000)
  if (!res.ok) {
    const data = await res.json().catch(() => ({})) as Record<string, unknown>
    const message = (data.error as string) ?? 'Word file upload failed'
    throw res.status === 409 ? new DesignRefusedError(message) : new Error(message)
  }
}

// The account refused the Word file for good: its resume text isn't the text
// the file was checked against. Sending it again gets the same answer (#174).
export class DesignRefusedError extends Error {}

export class ResumeChangedError extends Error {}

// Pro: one of the account's Word files, with the parse that places tailored
// text in it (#174). null when it's gone or the plan has ended (404, 403).
export async function fetchDesignFileFromBackend(accessToken: string, hash: string): Promise<DesignFile | null> {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/applications?file=${hash}`, {
    headers: { Authorization: `Bearer ${accessToken}`, ...RESUME_FIELDS },
    // Bounded: a sign-in waits on this (#174).
    signal: AbortSignal.timeout(20_000),
  })
  if (!res.ok) return null
  const data = await res.json().catch(() => ({})) as { docx?: unknown; structured?: ParsedResume }
  return typeof data.docx === 'string' && Array.isArray(data.structured?.experience) ? { data: data.docx, parsed: data.structured } : null
}

// Which Pro plan checkout sells (the portal ignores it) (#160).
export type Plan = 'monthly' | 'quarterly'

export async function startBilling(accessToken: string, action: 'checkout' | 'portal', plan: Plan = 'monthly'): Promise<string> {
  const res = await fetchHosted(`${SUPABASE_URL}/functions/v1/billing`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, plan }),
  }, 20_000)
  // A gateway error (502/504) can come back as an HTML page, not JSON (https://github.com/TheLinc/cover-me/commit/2b25fdfea8909180598e62041da3c7ebcc3ec7ac).
  const data = await res.json().catch(() => ({})) as { url?: string; error?: string }
  if (!res.ok || !data.url) throw new Error(data.error ?? 'Could not reach billing. Please try again.')
  return data.url
}

// The first-month offer (#213) while it's open: when it ends, and the Stripe
// coupon's customer-facing name (the amount lives only in Stripe). Null when
// there's none or billing doesn't answer, so the popup just leaves it out.
export interface FirstMonthOffer { endsAt: string; name: string | null }

export async function fetchFirstMonthOffer(accessToken: string): Promise<FirstMonthOffer | null> {
  try {
    const res = await fetchHosted(`${SUPABASE_URL}/functions/v1/billing`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'offer' }),
    }, 15_000)
    return ((await res.json()) as { offer?: FirstMonthOffer | null }).offer ?? null
  } catch {
    return null
  }
}

// The layout of a hosted tailor (#131): counted in the tailor_run event, and
// sourceHash is saved on a Pro account's copy for the dashboard's download.
export interface TailorDesign { layout: 'yours' | 'cover-me'; fellBack: boolean; sourceHash?: string }

export async function tailorViaBackend(job: JobData, accessToken: string, compact = false, supplemental?: string, trim = false, includeSummary = true, previous?: TailoredResume, onProgress?: (label: string) => void, localId?: string, design?: TailorDesign, look?: ResumeLook, signal?: AbortSignal): Promise<{ resume: TailoredResume; savedId?: string }> {
  const res = await fetchHosted(`${SUPABASE_URL}/functions/v1/tailor`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      // Opts into the NDJSON progress stream; older function versions ignore
      // this and respond with plain JSON, which the fallback below handles (https://github.com/TheLinc/cover-me/commit/d7700ca5cc272c75785b90971b63a366f3d35016).
      Accept: 'application/x-ndjson',
      ...RESUME_FIELDS,
    },
    body: JSON.stringify({ job, compact, supplemental: supplemental?.trim() || undefined, trim, includeSummary, previous, localId, ...design, ...look }),
    signal,
  }, 30_000)

  // Pre-stream failures (auth, rate limit, missing resume) and any older
  // non-streaming function version respond with plain JSON (https://github.com/TheLinc/cover-me/commit/d7700ca5cc272c75785b90971b63a366f3d35016).
  const contentType = res.headers.get('content-type') ?? ''
  if (!res.ok || !contentType.includes('ndjson') || !res.body) {
    const data = await res.json().catch(() => ({})) as Record<string, unknown>
    if (res.status === 429) {
      throw rateLimitError(data)
    }
    if (!res.ok) {
      throw new Error((data.error as string) ?? `Server error ${res.status}`)
    }
    const resume = data.resume
    if (!isValidResume(resume)) throw new Error('Invalid response from server. Please try again.')
    return { resume, savedId: typeof data.savedId === 'string' ? data.savedId : undefined }
  }

  // NDJSON stream: {type:'start',roles} → {type:'thinking',text}* → {type:'delta',text}* → {type:'done',resume}
  // Thinking and deltas only drive the progress label; the authoritative resume
  // (merged and scored server-side) arrives in the done event (#92).
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let lineBuf = ''
  let acc = ''
  let thought = ''
  let roles = 1
  let final: TailoredResume | null = null
  let savedId: string | undefined

  const handleLine = (line: string): void => {
    const trimmed = line.trim()
    if (!trimmed) return
    let ev: Record<string, unknown>
    try {
      ev = JSON.parse(trimmed) as Record<string, unknown>
    } catch {
      return
    }
    if (ev.type === 'start' && typeof ev.roles === 'number' && ev.roles > 0) {
      roles = ev.roles
    } else if (ev.type === 'thinking' && typeof ev.text === 'string') {
      thought += ev.text
      const planning = derivePlanningProgress(thought)
      if (planning) onProgress?.(planning)
    } else if (ev.type === 'delta' && typeof ev.text === 'string') {
      acc += ev.text
      onProgress?.(deriveTailorProgress(acc, roles))
    } else if (ev.type === 'done') {
      if (isValidResume(ev.resume)) final = ev.resume
      if (typeof ev.savedId === 'string') savedId = ev.savedId
    } else if (ev.type === 'error') {
      throw new Error((ev.error as string) ?? 'Resume tailoring failed. Please try again.')
    }
  }

  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    lineBuf += decoder.decode(value, { stream: true })
    const lines = lineBuf.split('\n')
    lineBuf = lines.pop() ?? ''
    for (const line of lines) handleLine(line)
  }
  handleLine(lineBuf)

  if (!final) throw new Error('Invalid response from server. Please try again.')
  return { resume: final, savedId }
}

export async function saveLetterToBackend(accessToken: string, entry: CoverLetter): Promise<void> {
  const res = await fetchHosted(`${SUPABASE_URL}/functions/v1/letters`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(entry),
  }, 15_000)
  if (!res.ok) {
    const data = await res.json().catch(() => ({})) as Record<string, unknown>
    throw new Error((data.error as string) ?? 'Failed to save letter')
  }
}

export async function updateLetterOnBackend(accessToken: string, entry: CoverLetter): Promise<void> {
  const res = await fetchHosted(`${SUPABASE_URL}/functions/v1/letters?id=${encodeURIComponent(entry.id)}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ letter: entry.letter }),
  }, 15_000)
  // A letter the account already held was deleted there; only one it never got is saved whole (#514).
  if (res.status === 404) return entry.account ? undefined : saveLetterToBackend(accessToken, entry)
  if (!res.ok) {
    const data = await res.json().catch(() => ({})) as Record<string, unknown>
    throw new Error((data.error as string) ?? 'Failed to update letter')
  }
}

export interface UploadResult { letters: string[]; tailored: string[]; failed: string[] }

export class UploadError extends Error {
  constructor(message: string, readonly status: number) { super(message) }
}

// Saves local history to the account (applications POST), or with check only
// asks which entries the account already holds. Job descriptions stay in the
// browser: the server keeps title, company, URL and logo, and 70 descriptions could
// pass the 1 MB cap (#24).
export async function uploadLocalHistory(accessToken: string, letters: CoverLetter[], tailored: TailoredHistoryEntry[], check = false): Promise<UploadResult> {
  // Trimmed to the server's per-field limit: scrapers keep the full page URL,
  // and one long one must not make the whole batch fail (#24).
  const cap = (v: string | undefined) => v?.slice(0, 8192)
  const job = (j: JobData) => ({ title: cap(j.title), company: cap(j.company), url: cap(j.url), logo: j.logo })
  const body = check
    ? { check: true, letters: letters.map((e) => ({ id: e.id })), tailored: tailored.map((e) => ({ id: e.id })) }
    : {
        letters: letters.map((e) => ({ id: e.id, job: job(e.job), letter: e.letter, createdAt: e.createdAt })),
        tailored: tailored.map((e) => ({ id: e.id, job: job(e.job), resume: e.resume, createdAt: e.createdAt })),
      }
  const res = await fetchHosted(`${SUPABASE_URL}/functions/v1/applications`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json', ...RESUME_FIELDS },
    body: JSON.stringify(body),
  }, 60_000)
  const data = await res.json().catch(() => ({})) as Record<string, unknown>
  if (!res.ok) throw new UploadError((data.error as string) || `Server error ${res.status}`, res.status)
  const ids = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
  return { letters: ids(data.letters), tailored: ids(data.tailored), failed: ids(data.failed) }
}

export async function fetchLettersFromBackend(accessToken: string): Promise<CoverLetter[]> {
  const res = await fetchHosted(`${SUPABASE_URL}/functions/v1/letters`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  }, 30_000)
  if (!res.ok) throw new Error('Failed to fetch letters')
  const data = await res.json() as { letters: CoverLetter[] }
  return data.letters ?? []
}

export async function fetchApplicationsFromBackend(accessToken: string): Promise<{ applications: ApplicationRecord[]; hasMore: boolean }> {
  const res = await fetchHosted(`${SUPABASE_URL}/functions/v1/applications`, {
    headers: { Authorization: `Bearer ${accessToken}`, ...RESUME_FIELDS },
  }, 30_000)
  if (!res.ok) throw new Error('Failed to fetch applications')
  const data = await res.json() as { applications?: ApplicationRecord[]; hasMore?: boolean }
  return { applications: data.applications ?? [], hasMore: !!data.hasMore }
}

// Overwrites the account's copy of a tailored resume edited in the editor tab
// (#118). 404 means the account doesn't hold it (made before Pro, or kept by
// another account): the browser's copy is the only one, which is fine.
// keepalive: a save in flight, or sent as the tab closes, still lands.
// ponytail: keepalive bodies share 64 KB per page. A typical resume is
// 5-15 KB, plus up to 12 KB of change list (#461); a huge one, or two saves
// in flight, can fail here and shows as "couldn't reach your account".
export async function saveResumeEditToBackend(accessToken: string, id: string, resume: TailoredResume): Promise<void> {
  const res = await fetchHosted(`${SUPABASE_URL}/functions/v1/applications?resume=${encodeURIComponent(id)}`, {
    method: 'PATCH',
    keepalive: true,
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json', ...RESUME_FIELDS },
    body: JSON.stringify({ resume }),
  }, 15_000)
  if (!res.ok && res.status !== 404) throw new Error(`Server error ${res.status}`)
}

export type UseKind = 'letter' | 'resume'
export type UseAction = 'copy' | 'pdf' | 'word' | 'edit'

// keepalive: copying and then closing the popup is the usual case (#462).
export async function recordUse(kind: UseKind, action: UseAction, changed?: number): Promise<void> {
  if (await getMode() !== 'hosted') return
  const session = await ensureValidSession()
  if (!session) return
  await fetch(`${SUPABASE_URL}/functions/v1/applications?use=1`, {
    method: 'POST',
    keepalive: true,
    headers: { ...authHeaders(session.access_token), ...RESUME_FIELDS },
    body: JSON.stringify({ kind, action, changed }),
    signal: AbortSignal.timeout(5000),
  }).catch(() => {})
}

// The section order the user chose in the editor, for the account's later
// tailored resumes (#197). headings: the extra sections' headings, in order.
// Returns why it wasn't saved when the user can act on it (no parse yet, or a
// new upload meanwhile); throws on anything else.
export async function saveSectionOrderToBackend(accessToken: string, sectionOrder: string[], headings: string[]): Promise<string | undefined> {
  const res = await fetchHosted(`${SUPABASE_URL}/functions/v1/resume`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json', ...RESUME_FIELDS },
    body: JSON.stringify({ sectionOrder, headings }),
  }, 15_000)
  if (res.ok) return undefined
  const data = await res.json().catch(() => ({})) as Record<string, unknown>
  if ((res.status === 404 || res.status === 409) && typeof data.error === 'string') return data.error
  throw new Error(`Server error ${res.status}`)
}

export async function deleteApplicationFromBackend(accessToken: string, id: string): Promise<void> {
  const res = await fetchHosted(`${SUPABASE_URL}/functions/v1/applications?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}`, ...RESUME_FIELDS },
  }, 15_000)
  if (!res.ok) {
    const data = await res.json().catch(() => ({})) as Record<string, unknown>
    throw new Error((data.error as string) ?? 'Failed to delete application')
  }
}

export async function deleteLetterFromBackend(accessToken: string, id: string): Promise<void> {
  const res = await fetchHosted(`${SUPABASE_URL}/functions/v1/letters?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  }, 15_000)
  if (!res.ok) {
    const data = await res.json().catch(() => ({})) as Record<string, unknown>
    throw new Error((data.error as string) ?? 'Failed to delete letter')
  }
}

function parseSession(data: Record<string, unknown>): AuthSession {
  const user = data.user as Record<string, unknown>
  // Google sign-ins carry the profile picture; email sign-ins show the initial (#16).
  const meta = (user?.user_metadata ?? {}) as Record<string, unknown>
  const picture = meta.avatar_url || meta.picture
  return {
    access_token: data.access_token as string,
    refresh_token: data.refresh_token as string,
    expires_at:
      (data.expires_at as number) ??
      Math.floor(Date.now() / 1000) + ((data.expires_in as number) ?? 3600),
    user: {
      id: user?.id as string,
      email: user?.email as string,
      ...(typeof picture === 'string' && picture.startsWith('https://') ? { avatar_url: picture } : {}),
    },
  }
}

// A one-time token, not this session: sharing one refresh token would sign one side out when the other refreshes (#463).
export async function webSignInToken(): Promise<string | null> {
  try {
    const session = await ensureValidSession()
    if (!session) return null
    const res = await fetch(`${SUPABASE_URL}/functions/v1/web-sign-in`, {
      method: 'POST',
      headers: authHeaders(session.access_token),
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) return null
    const { token_hash } = await res.json() as { token_hash?: unknown }
    return typeof token_hash === 'string' ? token_hash : null
  } catch {
    return null
  }
}
