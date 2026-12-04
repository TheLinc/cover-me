import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { BACKEND, publishableKey, serviceKey } from './lib.mjs'
import { freePort, serveTestFunctions } from './serve-test-functions.mjs'

const MOCK_PORT = process.env.MOCK_ANTHROPIC_PORT ?? await freePort()
const { status, secrets, stop, log } = await serveTestFunctions(MOCK_PORT)

const vitestStart = new Date().toISOString()

const vitest = spawnSync(
  join(BACKEND, 'node_modules', '.bin', process.platform === 'win32' ? 'vitest.cmd' : 'vitest'),
  ['run', ...process.argv.slice(2)],
  {
    cwd: BACKEND,
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: {
      ...process.env,
      ...secrets,
      SUPABASE_API_URL: status.API_URL,
      SUPABASE_PUBLISHABLE_KEY: publishableKey(status),
      SUPABASE_SERVICE_KEY: serviceKey(status),
      MOCK_ANTHROPIC_PORT: MOCK_PORT,
    },
  },
)

if (vitest.status !== 0 && process.env.SHOW_FUNCTION_LOGS !== '0') {
  console.log('\n── supabase functions serve output ──\n' + log().slice(-8000))
  // The serve output can stop after the warm-up (#79). Read before cleanup removes the runtime.
  for (const name of ['kong', 'edge_runtime']) {
    console.log(`\n── docker logs supabase_${name}_cover-me since vitest started ──`)
    spawnSync('docker', ['logs', '--timestamps', '--since', vitestStart, `supabase_${name}_cover-me`], { stdio: 'inherit' })
  }
}
stop()
process.exit(vitest.status ?? 1)
