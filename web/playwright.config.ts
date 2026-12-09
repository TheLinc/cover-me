import { defineConfig } from '@playwright/test'

const PORT = 3210

export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts',
  use: { baseURL: `http://localhost:${PORT}` },
  webServer: {
    command: `node --env-file-if-exists=.env.localdb node_modules/next/dist/bin/next dev -p ${PORT}`,
    url: `http://localhost:${PORT}/guides`,
    timeout: 180_000,
    reuseExistingServer: false,
    env: { MARKDOWN_GUIDES_DIR: 'e2e/fixtures/guides', NEXT_DIST_DIR: '.next-verify-e2e' },
  },
})
