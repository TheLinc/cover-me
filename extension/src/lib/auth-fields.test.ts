import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { RESUME_FIELDS_VERSION } from '../../../backend/supabase/functions/_shared/resume-fields'

// Without X-Resume-Fields these functions fold the new resume fields into the
// old ones, so a call that forgets it gets a parse the renderers misread (#190).
test('every call to the resume, tailor and applications functions asks for the new fields', () => {
  const source = readFileSync(new URL('./auth.ts', import.meta.url), 'utf8')
  const calls = [...source.matchAll(/fetch(?:UntilQuiet|Hosted)?\(`\$\{SUPABASE_URL\}\/functions\/v1\/(?:resume|tailor|applications)\b[\s\S]*?\n {2}\}(?:, [\d_]+)?\)/g)].map((m) => m[0])
  expect(calls.length).toBeGreaterThanOrEqual(10)
  for (const call of calls) expect(call, call.split('\n')[0]).toContain('...RESUME_FIELDS')
})

test("the extension and the website ask for the backend's current fields version (#236)", () => {
  for (const file of ['./auth.ts', '../../../web/app/api/applications/route.ts']) {
    const source = readFileSync(new URL(file, import.meta.url), 'utf8')
    expect([...source.matchAll(/'X-Resume-Fields': '(\d+)'/g)].map((m) => m[1]), file).toEqual([String(RESUME_FIELDS_VERSION)])
  }
})
