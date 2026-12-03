import { ESLint } from 'eslint'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'vitest'

const eslint = new ESLint({ cwd: fileURLToPath(new URL('..', import.meta.url)) })
const messages = async (code, filePath) => (await eslint.lintText(code, { filePath }))[0].messages.map((m) => m.message)

test('a fetch with no time limit in the extension fails lint', async () => {
  const found = await messages("export async function save(url: string) {\n  await fetch(url, { method: 'POST' })\n}\n", 'src/lib/new-call.ts')
  expect(found).toEqual([expect.stringMatching(/^A backend call with no time limit leaves the popup waiting forever/)])
})

test('a fetch with a signal, and fetches in tests, pass', async () => {
  expect(await messages("export async function save(url: string) {\n  await fetch(url, { method: 'POST', signal: AbortSignal.timeout(5000) })\n}\n", 'src/lib/new-call.ts')).toEqual([])
  expect(await messages("export async function save(url: string) {\n  await fetch(url)\n}\n", 'src/lib/new-call.test.ts')).toEqual([])
})
