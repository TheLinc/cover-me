import { defineConfig } from '@playwright/test'

const PORT = 3210

export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts',
  forbidOnly: !!process.env.CI,
  // next dev compiles each route on its first request, and a test pays for every route it opens.
  // On a GitHub runner four routes took over 30s (#533).
  timeout: 120_000,
  expect: { timeout: 30_000 },
  use: { baseURL: `http://localhost:${PORT}` },
  webServer: {
    command: `node --env-file-if-exists=.env.localdb node_modules/next/dist/bin/next dev -p ${PORT}`,
    url: `http://localhost:${PORT}/guides`,
    timeout: 180_000,
    reuseExistingServer: false,
    // Cloudflare's test key that always fails, so the ATS checker runs the real bot check and loses it
    // (https://developers.cloudflare.com/turnstile/troubleshooting/testing/).
    env: { MARKDOWN_GUIDES_DIR: 'e2e/fixtures/guides', NEXT_PUBLIC_TURNSTILE_SITE_KEY: '2x00000000000000000000AB' },
  },
})
