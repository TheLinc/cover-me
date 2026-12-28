import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// The Supabase GitHub integration deploys only declared functions, so an
// undeclared one would stay on an old version in production (#15).
const SUPABASE_DIR = join(__dirname, '..', '..', 'supabase')

describe('Edge Function declarations', () => {
  it('declares every function folder in config.toml', () => {
    const folders = readdirSync(join(SUPABASE_DIR, 'functions'), { withFileTypes: true })
      .filter((d) => d.isDirectory() && !d.name.startsWith('_'))
      .map((d) => d.name)
      .sort()
    const config = readFileSync(join(SUPABASE_DIR, 'config.toml'), 'utf8')
    const declared = [...config.matchAll(/^\[functions\.([\w-]+)\]/gm)].map((m) => m[1]).sort()
    expect(declared).toEqual(folders)
  })

  // Production's tokens aren't signed with the legacy secret the gateway checks,
  // so each function checks the token itself (#57).
  it('leaves the gateway JWT check off', () => {
    const config = readFileSync(join(SUPABASE_DIR, 'config.toml'), 'utf8')
    expect(config).not.toMatch(/^verify_jwt\s*=\s*true/m)
  })
})

// The privacy policy says which requests may reach Sentry, so a new function has to pick (#184).
describe('Edge Function error reports', () => {
  const NOT_HOSTED = ['ats-check', 'scrape', 'site-request']
  const dir = join(SUPABASE_DIR, 'functions')
  const names = readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith('_')).map((d) => d.name)
  const source = (name: string) => readFileSync(join(dir, name, 'index.ts'), 'utf8')

  it.each(names.filter((n) => !NOT_HOSTED.includes(n)))('%s reports its errors under its own name', (name) => {
    expect(source(name)).toContain(`serveHosted('${name}', `)
    expect(source(name), 'use reportError: console.error never reaches Sentry').not.toMatch(/console\.error|Deno\.serve/)
  })

  it.each(NOT_HOSTED)('%s never reports to Sentry', (name) => {
    expect(source(name)).not.toContain('sentry.ts')
  })
})

// A range like `@2` stopped every function from starting when a release was
// mid-publish (#590).
describe('Edge Function npm imports', () => {
  const imports = readdirSync(join(SUPABASE_DIR, 'functions'), { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.ts'))
    .flatMap((f) => [...readFileSync(join(SUPABASE_DIR, 'functions', f), 'utf8').matchAll(/['"]npm:(@?[^@'"]+)@?([^'"]*)['"]/g)])
    .map(([, name, version]) => ({ name, version }))

  it('pins every npm import to an exact version', () => {
    expect(imports.filter((i) => !/^\d+\.\d+\.\d+$/.test(i.version))).toEqual([])
  })

  it('uses one supabase-js version everywhere', () => {
    expect(new Set(imports.filter((i) => i.name === '@supabase/supabase-js').map((i) => i.version)).size).toBe(1)
  })
})

// The runtime reads the deno.json nearest each function and the deno.lock beside
// it, so a function's own deno.json would skip the shared lockfile (#592).
describe('Edge Function lockfile', () => {
  it('covers every function', () => {
    const configs = readdirSync(join(SUPABASE_DIR, 'functions'), { recursive: true, encoding: 'utf8' })
      .filter((f) => /\bdeno\.jsonc?$/.test(f))
    expect(configs).toEqual(['deno.json'])
    expect(JSON.parse(readFileSync(join(SUPABASE_DIR, 'functions', 'deno.json'), 'utf8')).lock).toBeUndefined()
  })
})

describe('Edge Function database calls', () => {
  const files = readdirSync(join(SUPABASE_DIR, 'functions'), { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.ts'))
    .map((f) => ({ f, text: readFileSync(join(SUPABASE_DIR, 'functions', f), 'utf8') }))

  // A read whose error goes unread looks the same as one that found no rows (#624).
  it('read the error with every data', () => {
    const unchecked = files
      .flatMap(({ f, text }) => [...text.matchAll(/const\s*(\{\s*data\b(?:[^{}]|\{[^{}]*\})*\})\s*=\s*await\b/g)]
        .filter(([, names]) => !/\berror\b/.test(names))
        .map(([line]) => `${f}: ${line.replace(/\s+/g, ' ')}`))
    expect(unchecked).toEqual([])
  })

  // A failed write that nobody reads never reaches Sentry (#629).
  it('keep the result of every awaited call', () => {
    const discarded = files
      .flatMap(({ f, text }) => [...text.matchAll(/(?:^|[;{})]|\belse)\s*(await\s+\w+\s*\.(?:from|rpc)\([^)]*\))/gm)]
        .map(([, call]) => `${f}: ${call}`))
    expect(discarded).toEqual([])
  })
})
