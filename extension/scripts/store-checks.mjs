// 1.5.0 and 1.6.0 shipped without "Continue with Google" from an empty env flag,
// so package-store.mjs refuses a package these find problems in (https://github.com/TheLinc/cover-me/commit/7a5750062bf79f2e5d0346d957041be2494246cd).

const GOOGLE_BUTTON_CLASS = 'btn btn-google'
const FLAG_OFF_SIGNUP_TEXT = 'Free account — 10 to start'

export function storeEnvProblems(env) {
  const problems = []
  if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(env.VITE_SUPABASE_URL ?? '')) problems.push(`VITE_SUPABASE_URL must be the production project (https://<ref>.supabase.co), got "${env.VITE_SUPABASE_URL ?? ''}"`)
  if (!(env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').startsWith('sb_publishable_')) problems.push('VITE_SUPABASE_PUBLISHABLE_KEY must be a production publishable key (sb_publishable_...)')
  if (env.VITE_WEB_URL !== 'https://www.cover-me.dev') problems.push(`VITE_WEB_URL must be https://www.cover-me.dev, got "${env.VITE_WEB_URL ?? ''}"`)
  if (env.VITE_GOOGLE_SIGNIN !== '1') problems.push(`VITE_GOOGLE_SIGNIN must be 1 so the store build shows "Continue with Google", got "${env.VITE_GOOGLE_SIGNIN ?? ''}"`)
  return problems
}

export function storeBundleProblems(files, env, version) {
  const problems = []
  const texts = Object.values(files)
  const has = (s) => texts.some((t) => t.includes(s))
  const manifest = JSON.parse(files['manifest.json'] ?? '{}')
  if (manifest.version !== version) problems.push(`manifest version ${manifest.version} isn't package.json's ${version}`)
  if (!has(GOOGLE_BUTTON_CLASS)) problems.push('no "Continue with Google" button in the bundle (VITE_GOOGLE_SIGNIN off at build time)')
  if (has(FLAG_OFF_SIGNUP_TEXT)) problems.push('the flag-off sign-up text is in the bundle (VITE_GOOGLE_SIGNIN off at build time)')
  for (const key of ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY', 'VITE_WEB_URL']) {
    if (!has(env[key])) problems.push(`${key} from the env file isn't in the bundle`)
  }
  if (!manifest.host_permissions?.includes(`${env.VITE_SUPABASE_URL}/*`)) problems.push('manifest host_permissions lack the production Supabase URL')
  if (!manifest.externally_connectable?.matches?.includes(`${new URL(env.VITE_WEB_URL).origin}/*`)) problems.push("manifest externally_connectable doesn't match VITE_WEB_URL, so the website can't get its sign-in (#463)")
  if (has('localhost') || has('127.0.0.1')) problems.push('the bundle points at localhost')
  // Backend secrets share the env file with the VITE_ values (https://github.com/TheLinc/cover-me/commit/7a5750062bf79f2e5d0346d957041be2494246cd).
  for (const [key, value] of Object.entries(env)) {
    if (!key.startsWith('VITE_') && value.length >= 8 && has(value)) problems.push(`${key}'s value is in the bundle`)
  }
  return problems
}
