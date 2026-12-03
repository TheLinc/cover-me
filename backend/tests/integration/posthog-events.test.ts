import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

const FUNCTIONS = join(import.meta.dirname, '..', '..', 'supabase', 'functions')

it("the README's POSTHOG_KEY row names every event the functions send to PostHog (#462)", () => {
  const sent = new Set<string>()
  for (const file of readdirSync(FUNCTIONS, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts'))) {
    const source = readFileSync(join(FUNCTIONS, file), 'utf8')
    for (const m of source.matchAll(/\bcapture(?:Usage\(\s*\w+,)?\(?\s*'([a-z_]+)'/g)) sent.add(m[1])
  }
  expect(sent.size).toBeGreaterThanOrEqual(7)

  const readme = readFileSync(join(import.meta.dirname, '..', '..', '..', 'README.md'), 'utf8')
  const row = readme.split('\n').find((l) => l.startsWith('| `POSTHOG_KEY`')) ?? ''
  const missing = [...sent].filter((e) => !row.includes(`\`${e}\``))
  expect(missing, 'Add these event names to the POSTHOG_KEY row of README.md, so the list of what reaches PostHog stays complete').toEqual([])
})
