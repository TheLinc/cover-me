import { defineConfig } from '@playwright/test'

const PORT = 3210
const STUB_PORT = 3211
// Set here, not in webServer.env, because the tests read the URL too (#610).
Object.assign(process.env, {
  NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${STUB_PORT}`,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'e2e',
})

export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts',
  forbidOnly: !!process.env.CI,
  // next dev compiles each route on its first request, and a test pays for every route it opens.
  // On a GitHub runner four routes took over 30s (#533).
  timeout: 120_000,
  expect: { timeout: 30_000 },
  use: { baseURL: `http://localhost:${PORT}` },
  webServer: [{
    command: 'node e2e/supabase-stub.mjs',
    url: `http://127.0.0.1:${STUB_PORT}/sent?email=ready`,
    env: { PORT: String(STUB_PORT) },
    reuseExistingServer: false,
  }, {
    command: `node --env-file-if-exists=.env.localdb node_modules/next/dist/bin/next dev -p ${PORT}`,
    url: `http://localhost:${PORT}/guides`,
    timeout: 180_000,
    reuseExistingServer: false,
    // Cloudflare's test key that always fails, so the ATS checker runs the real bot check and loses it
    // (https://developers.cloudflare.com/turnstile/troubleshooting/testing/).
    env: {
      MARKDOWN_GUIDES_DIR: 'e2e/fixtures/guides',
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: '2x00000000000000000000AB',
      NEXT_PUBLIC_SITE_URL: `http://localhost:${PORT}`,
      NEXT_PUBLIC_GOOGLE_SIGNIN: '1',
    },
  }],
})
