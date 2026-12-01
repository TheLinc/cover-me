// Stores one plain-Claude letter per letter case, the opponent in the eval's head-to-heads (#452).
//   (no flags)     fill in cases with no stored letter
//   --refresh      regenerate every case, after a model change
//   --case <id>    only that case

import { writeFileSync } from 'node:fs'
import { LETTER_CASES } from './fixtures'
import { cutLetter, loadPlainClaude, PLAIN_CLAUDE_FILE, plainClaudePrompt } from './letter-judges'
import { call, claudeIsolation, pool } from './model'

const MODEL = 'claude-sonnet-5-5'
const args = process.argv.slice(2)
const only = args.includes('--case') ? args[args.indexOf('--case') + 1] : undefined
const refresh = args.includes('--refresh')

const store = loadPlainClaude()
if (refresh) store.letters = {}
const todo = LETTER_CASES.filter((c) => (!only || c.id === only) && !store.letters[c.id])
console.log(`claude -p: ${claudeIsolation()}\n${todo.length} letters to write with ${MODEL}`)

let failed = 0
await pool(todo, 6, async (c) => {
  try {
    // think: claude -p's own thinking and effort, as in the chat app (#452).
    store.letters[c.id] = cutLetter(await call([{ role: 'user', content: plainClaudePrompt(c) }], { model: MODEL, maxTokens: 2048, think: true }))
    console.log(`  ${c.id}`)
  } catch (e) {
    failed++
    console.error(`  ${c.id} failed: ${e instanceof Error ? e.message : e}`)
  }
})

const letters = Object.fromEntries(LETTER_CASES.filter((c) => store.letters[c.id]).map((c) => [c.id, store.letters[c.id]]))
writeFileSync(PLAIN_CLAUDE_FILE, JSON.stringify({ model: MODEL, generated: new Date().toISOString(), letters }, null, 2) + '\n')
console.log(`Wrote ${Object.keys(letters).length} letters to ${PLAIN_CLAUDE_FILE}`)
process.exit(failed ? 1 : 0)
