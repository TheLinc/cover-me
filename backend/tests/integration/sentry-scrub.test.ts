import { describe, expect, it } from 'vitest'
import { describeError, scrub, stackFrames } from '../../supabase/functions/_shared/scrub.ts'

describe('what an error report may say (#184)', () => {
  it('drops a URL, an email and a quoted string', () => {
    const out = scrub('Could not fetch https://jobs.example.com/acme/123?q=nurse for dana@example.com after "Managed a ward of 40"')
    expect(out).toMatch(/^Could not fetch .* for .* after /)
    for (const gone of ['example.com', 'acme', 'nurse', 'dana', 'Managed', 'ward', '40']) expect(out).not.toContain(gone)
  })

  it.each([
    ['a quote that holds quotes', `Unexpected token 'J', ..."{"name": John Whitfield", "a"... is not valid JSON`, ['John', 'Whitfield', 'name']],
    ['a quote that never closes', 'Bad input: "Managed a ward of 40', ['Managed', 'ward']],
    ['text in a broken pattern', 'Invalid regular expression: /^(?:Managed a ward of 40/: Unterminated group', ['Managed', 'ward']],
    ['text the engine prints unquoted', "Cannot use 'in' operator to search for 'x' in Managed a ward", ['Managed', 'ward']],
    ['a value that is not an entry', 'Iterator value Managed a ward is not an entry object', ['Managed', 'ward']],
    ['curly quotes', 'Bad input “Managed a ward”', ['Managed']],
    ['single quotes', "Bad input 'Managed a ward'", ['Managed']],
    ['an address with no https://', 'Bad host jobs.lever.co/acme/nurse', ['lever', 'acme', 'nurse']],
    ['a Stripe customer', 'Stripe customers/cus_AbCdEfGhIjKlMn returned 404', ['AbCd']],
    ['an account or row ID', 'No row 3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b', ['3f2b', '1c2d']],
    ['a token', 'Bad token eyJhbGciOiJIUzI1NiJ9', ['eyJ']],
  ])('drops %s', (_name, message, gone) => {
    for (const text of gone) expect(scrub(message)).not.toContain(text)
  })

  it('keeps the words that say what went wrong', () => {
    expect(scrub("Couldn't reach billing: Stripe returned 500 (api_error)")).toBe("Couldn't reach billing: Stripe returned 500 (api_error)")
    expect(scrub("Could not find the 'logo' column of 'job_applications' in the schema cache")).toBe('Could not find the [removed] in the schema cache')
  })

  it('stops at 300 characters', () => {
    expect(scrub('word '.repeat(200))).toHaveLength(300)
  })

  it("names Anthropic's error type and scrubs its message", () => {
    expect(describeError(new Error('{"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}')))
      .toEqual({ type: 'overloaded_error', message: 'Overloaded' })
    expect(describeError('{"type":"error","error":{"type":"invalid_request_error","message":"Bad block \\"Managed a ward\\""}}').message)
      .not.toContain('Managed')
  })

  it.each(['{"error":"upstream timeout"}', '{"error":{"message":"upstream timeout"}}'])('still says what it is when the error names no type: %s', (body) => {
    expect(describeError(new Error(body)).type).toBe('Error')
  })

  it('reads a database error, a string and nothing at all', () => {
    expect(describeError({ message: 'permission denied', code: '42501' })).toEqual({ type: '42501', message: 'permission denied' })
    expect(describeError('no answer')).toEqual({ type: 'Error', message: 'no answer' })
    expect(describeError(undefined)).toEqual({ type: 'Error', message: '' })
  })

  it('keeps only places in our own code from a stack, oldest call first', () => {
    const err = new Error('x')
    err.stack = [
      'Error: Managed a ward',
      'of 40 beds',
      '    at callClaude (file:///var/tmp/sb-compile-edge-runtime/generate/index.ts:145:22)',
      '    at async file:///var/tmp/sb-compile-edge-runtime/_shared/heartbeat-json.ts:33:18',
      '    at eventLoopTick (ext:core/01_core.js:175:7)',
    ].join('\n')
    expect(stackFrames(err)).toEqual([
      { filename: '_shared/heartbeat-json.ts', function: undefined, lineno: 33, colno: 18, in_app: true },
      { filename: 'generate/index.ts', function: 'callClaude', lineno: 145, colno: 22, in_app: true },
    ])
  })
})
