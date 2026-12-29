import { writeFileSync } from 'node:fs'
import { CASES } from './fixtures'
import { cutLetter, loadPlainClaude, PLAIN_CLAUDE_FILE, plainClaudePrompt } from './letter-judges'
import { call, claudeIsolation, pool } from './model'

const MODEL = 'claude-sonnet-5-5'
const refresh = process.argv.includes('--refresh')

const store = loadPlainClaude()
if (refresh) store.letters = {}
const letterCases = CASES.filter((c) => !c.resumeOnly)
const todo = letterCases.filter((c) => !store.letters[c.id])
console.log(`claude -p: ${claudeIsolation()}\n${todo.length} letters to write with ${MODEL}`)

let failed = 0
await pool(todo, 6, async (c) => {
  try {
    // claude -p's default thinking, as in the chat app (#452).
    store.letters[c.id] = cutLetter(await call([{ role: 'user', content: plainClaudePrompt(c) }], { model: MODEL, maxTokens: 2048, think: true }))
    console.log(`  ${c.id}`)
  } catch (e) {
    failed++
    console.error(`  ${c.id} failed: ${e instanceof Error ? e.message : e}`)
  }
})

const letters = Object.fromEntries(letterCases.filter((c) => store.letters[c.id]).map((c) => [c.id, store.letters[c.id]]))
if (refresh && failed) {
  console.error(`Kept ${PLAIN_CLAUDE_FILE} as it was: ${failed} letters failed, and a refresh would drop them`)
} else {
  writeFileSync(PLAIN_CLAUDE_FILE, JSON.stringify({ model: MODEL, letters }, null, 2) + '\n')
  console.log(`Wrote ${Object.keys(letters).length} letters to ${PLAIN_CLAUDE_FILE}`)
}
process.exit(failed ? 1 : 0)
