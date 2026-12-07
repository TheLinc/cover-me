import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

// Chrome's ID scheme for a manifest key: https://developer.chrome.com/docs/extensions/reference/manifest/key
const idFromKey = (key) => createHash('sha256').update(Buffer.from(key, 'base64')).digest('hex').slice(0, 32)
  .replace(/[0-9a-f]/g, (c) => 'abcdefghijklmnop'[parseInt(c, 16)])

test('the website is told the ID the local build actually gets (#463)', () => {
  const key = readFileSync('vite.config.ts', 'utf8').match(/const LOCAL_KEY = '([^']+)'/)[1]
  const written = readFileSync('../backend/scripts/local-env.mjs', 'utf8').match(/NEXT_PUBLIC_EXTENSION_ID=([a-p]{32})/)[1]
  expect(written).toBe(idFromKey(key))
})
