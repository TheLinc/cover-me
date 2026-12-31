import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DuckDBInstance, type DuckDBConnection } from '@duckdb/node-api'
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import { importJobs } from '../../scripts/import-jobs.mjs'
import { localStatus } from '../../scripts/lib.mjs'

const adminUrl = localStatus().DB_URL!
const importerUrl = adminUrl.replace(/\/\/[^@]+@/, '//jobs_importer:import-test@')
const dir = mkdtempSync(join(tmpdir(), 'jobs-')).replaceAll('\\', '/')
const citiesFile = `${dir}/cities.txt`
let db: DuckDBConnection

const quote = (v: unknown) => (v === null ? 'null' : typeof v === 'string' ? `'${v.replaceAll("'", "''").replaceAll('\0', "' || chr(0) || '")}'` : typeof v === 'number' && !Number.isFinite(v) ? `'${v}'` : String(v))
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString()

type Row = Partial<Record<'global_id' | 'title' | 'company' | 'url' | 'apply_url' | 'location' | 'country_iso' | 'posted_at' | 'salary_period' | 'salary_currency' | 'description' | 'workplace_type' | 'employment_type' | 'company_website', string | null>
  & { is_remote: boolean; is_stale: boolean; lat: number; lon: number; salary_min: number; salary_max: number }>

const filler = 'You will keep projects on schedule and report to the operations manager. '.repeat(6)

async function source(name: string, rows: Row[]) {
  const columns = { global_id: 'varchar', title: 'varchar', company: 'varchar', url: 'varchar', apply_url: 'varchar', location: 'varchar', country_iso: 'varchar',
    is_remote: 'boolean', is_stale: 'boolean', lat: 'double', lon: 'double', posted_at: 'varchar', salary_min: 'double', salary_max: 'double', salary_period: 'varchar',
    salary_currency: 'varchar', description: 'varchar', workplace_type: 'varchar', employment_type: 'varchar', company_website: 'varchar' }
  const defaults: Record<string, unknown> = { title: 'Project Coordinator', company: 'Harbor & Pine', url: 'https://jobs.test/1', apply_url: null, location: 'Columbus, OH',
    country_iso: 'US', is_remote: false, is_stale: false, lat: null, lon: null, posted_at: daysAgo(1), salary_min: null, salary_max: null, salary_period: null, salary_currency: null, description: filler, workplace_type: null }
  const values = rows.map((r, i) => `(${Object.entries(columns).map(([c, type]) => `${quote({ global_id: `${name}:${i}`, ...defaults, ...r }[c] ?? null)}::${type}`).join(',')})`)
  await db.run(`copy (select * from (values ${values.join(',')}) t(${Object.keys(columns).join(',')})) to '${dir}/${name}.parquet' (format parquet)`)
}

const manifest = (names: string[], generatedAt = daysAgo(0)) => ({
  generated_at: generatedAt,
  by_ats: Object.fromEntries(names.map((n) => [n, { parquet: `${dir}/${n}.parquet` }])),
})
const run = (names: string[], generatedAt?: string) => importJobs({ databaseUrl: importerUrl, manifest: manifest(names, generatedAt), citiesFile, sources: names })
const saved = async <T extends object>(columns: string) =>
  (await db.runAndReadAll(`select ${columns} from pg.public.jobs order by id`)).getRowObjectsJson() as T[]

beforeAll(async () => {
  db = await (await DuckDBInstance.create()).connect()
  await db.run(`install postgres; load postgres; attach '${adminUrl}' as pg (type postgres)`)
  await db.run(`call postgres_execute('pg', 'alter role jobs_importer password ''import-test''')`)
  const city = (name: string, country: string, admin: string, lat: number, lon: number, pop: number) =>
    [1, name, name, '', lat, lon, 'P', 'PPL', country, '', admin, '', '', '', pop, '', '', '', ''].join('\t')
  writeFileSync(citiesFile, [
    city('Columbus', 'US', 'OH', 39.96, -83.0, 905_748),
    city('Columbus', 'US', 'GA', 32.46, -84.99, 206_922),
    city('New York City', 'US', 'NY', 40.71, -74.01, 8_804_190),
    city('Washington', 'US', 'DC', 38.9, -77.04, 689_545),
    city('St. Louis', 'US', 'MO', 38.63, -90.2, 315_685),
    city('Gahanna', 'US', 'OH', 40.02, -82.88, 34_590),
    city('Montréal', 'CA', '10', 45.51, -73.59, 1_600_000),
    city('Boston', 'US', 'MA', 42.36, -71.06, 675_647),
    city('Calgary', 'CA', '01', 51.05, -114.09, 1_306_784),
    city('Bryn Mawr', 'US', 'PA', 40.3, -80.09, 5009),
    city('Bryn Mawr', 'US', 'PA', 40.02, -75.32, 3779),
    city('Burbank', 'US', 'CA', 34.18, -118.31, 105_319),
    city('Burbank', 'US', 'CA', 37.32, -121.93, 4926),
    city('Paris', 'FR', '11', 48.85, 2.35, 2_138_551),
  ].join('\n'))
})
beforeEach(() => db.run(`call postgres_execute('pg', 'truncate public.jobs, public.places')`))
afterAll(async () => {
  await db.run(`call postgres_execute('pg', 'truncate public.jobs, public.places'); call postgres_execute('pg', 'alter role jobs_importer password null'); detach pg`)
  db.closeSync()
  rmSync(dir, { recursive: true, force: true })
})

test('loads office jobs and skips the rest', async () => {
  await source('alpha', [
    { global_id: 'keep' },
    { title: 'Registered Nurse' }, { title: 'Project Coordinator, Nurse Staffing' }, { posted_at: daysAgo(31) }, { is_stale: true },
    { country_iso: 'GB' }, { description: 'Too short to tailor to.' }, { description: null }, { location: 'Nowhere, ZZ' },
  ])
  expect(await run(['alpha'])).toEqual({ loaded: 1, failed: [] })
  expect(await saved('id, source, title, company, city, country')).toEqual([
    { id: 'keep', source: 'alpha', title: 'Project Coordinator', company: 'Harbor & Pine', city: 'Columbus, OH', country: 'US' },
  ])
})

test.each([
  ['New York, NY', 40.71], ['NY-New York, NY, United States', 40.71], ['New York New York United States', 40.71],
  ['US-OH-Columbus', 39.96], ['US, OH, Columbus', 39.96], ['United States - Ohio - Columbus', 39.96], ['Columbus-OH', 39.96], ['Columbus', 39.96],
  ['Columbus, Georgia, United States', 32.46], ['Office in Columbus, OH', 39.96],
  ['Crismon Campus - 5215 Militia Hill Road, Columbus, OH 43085', 39.96], ['STORE SUPPORT CENTER, Boston  Massachusetts', 42.36],
  ['Boston, MA; New York City, NY', 42.36], ['Boston, MA | Columbus, OH', 42.36],
  ['Washington, D.C.', 38.9], ['Washington DC', 38.9], ['St. Louis, MO', 38.63], ['Saint Louis, Missouri', 38.63],
])('finds the place in "%s"', async (location, lat) => {
  await source('alpha', [{ location }])
  await run(['alpha'])
  expect(await saved('lat')).toEqual([{ lat }])
})

test('finds Canadian places, with or without accents', async () => {
  await source('alpha', ['Calgary (AB)', 'Montréal, Quebec, Canada', 'Montreal, QC'].map((location, i) => ({ global_id: String(i), location, country_iso: 'CA' })))
  await run(['alpha'])
  expect((await saved<{ lat: number }>('lat')).map((j) => j.lat)).toEqual([51.05, 45.51, 45.51])
})

test('leaves out a job it can\'t place, unless it is remote', async () => {
  await source('alpha', [
    { global_id: 'main campus', location: 'Main Campus' }, { global_id: 'county', location: 'Franklin County' }, { global_id: 'small', location: 'Gahanna' },
    { global_id: 'marked', location: 'Anywhere', is_remote: true }, { global_id: 'written', location: 'Remote - USA' }, { global_id: 'hybrid', location: 'Hybrid Remote' },
  ])
  await run(['alpha'])
  expect(await saved('id, remote, lat')).toEqual([{ id: 'marked', remote: true, lat: null }, { id: 'written', remote: true, lat: null }])
})

test.each([
  ['Remote - USA', 'Project Coordinator', []], ['Remote', 'Project Coordinator', []], ['US-Remote', 'Project Coordinator', []],
  ['Remote, Florida, United States', 'Project Coordinator', ['FL']], ['US-GA-Remote Location', 'Project Coordinator', ['GA']], ['KS, US; KY, US', 'Project Coordinator', ['KS', 'KY']],
  ['Boston', 'Project Coordinator', ['MA']], ['Remote', 'Project Coordinator, Georgia or Florida', ['FL', 'GA']],
  ['United States', 'Project Coordinator - Boston', ['MA']], ['Columbus - 550 Main', 'Project Coordinator', ['OH']], ['Boston | USA - Remote', 'Project Coordinator', []],
  ['Remote, US', 'Project Coordinator (West Coast)', ['CA', 'OR', 'WA']], ['Bay Area', 'Project Coordinator', ['CA']],
])('a remote job in "%s" called "%s" is tied to %j', async (location, title, states) => {
  await source('alpha', [{ location, title, is_remote: true }])
  await run(['alpha'])
  expect(await saved('list_sort(states) as states')).toEqual([{ states }])
})

test('leaves out a remote job for people in another country, or in a place we can\'t read', async () => {
  await source('alpha', [
    { location: 'Remote | Remote - Honduras | Remote - Colombia' }, { location: 'USA', title: 'Project Coordinator (Philippines)' }, { location: 'Medical Center' },
    { global_id: 'both', location: 'United States; India' }, { global_id: 'new mexico', location: 'Remote - New Mexico' }, { global_id: 'null', location: null },
  ].map((r) => ({ ...r, is_remote: true })))
  await run(['alpha'])
  expect(await saved('id')).toEqual([{ id: 'both' }, { id: 'new mexico' }, { id: 'null' }])
})

test('leaves out a town when its state has two of about the same size', async () => {
  await source('alpha', [{ location: 'Bryn Mawr, PA' }, { global_id: 'burbank', location: 'Burbank, CA' }])
  await run(['alpha'])
  expect(await saved('id, lat')).toEqual([{ id: 'burbank', lat: 34.18 }])
})

test('hybrid is not remote', async () => {
  await source('alpha', [
    { global_id: '1', is_remote: true, workplace_type: 'hybrid' }, { global_id: '2', is_remote: true, location: 'Columbus, OH (Hybrid)' },
    { global_id: '3', is_remote: true, title: 'Project Coordinator (Hybrid)' }, { global_id: '4', is_remote: true },
  ])
  await run(['alpha'])
  expect((await saved<{ remote: boolean }>('remote')).map((j) => j.remote)).toEqual([false, false, false, true])
})

test('leaves out AI training gigs and military-only programs', async () => {
  await source('alpha', [{ title: 'HR Generalist, AI Expert' }, { title: 'SkillBridge Executive Assistant' }, { company: 'Turing Enterprise Inc.' }, { global_id: 'keep', title: 'Office Manager' }])
  await run(['alpha'])
  expect(await saved('id')).toEqual([{ id: 'keep' }])
})

test('turns pay into a yearly amount', async () => {
  await source('alpha', [
    { global_id: '1', salary_min: 30, salary_max: 35, salary_period: 'HOUR', salary_currency: 'USD' },
    { global_id: '2', salary_min: 5000, salary_period: 'MONTH' }, { global_id: '3', salary_min: 60000, salary_max: 70000, salary_period: 'YEAR' }, { global_id: '4', salary_min: 60000 },
  ])
  await run(['alpha'])
  expect(await saved('pay_min::int as min, pay_max::int as max')).toEqual([{ min: 62400, max: 72800 }, { min: 60000, max: null }, { min: 60000, max: 70000 }, { min: null, max: null }])
})

test('drops a pay currency that is not a three-letter code', async () => {
  await source('alpha', ['USD', 'cad', '$', 'US Dollars', ''].map((salary_currency, i) => ({ global_id: String(i), salary_currency })))
  await run(['alpha'])
  expect((await saved<{ pay_currency: string | null }>('pay_currency')).map((j) => j.pay_currency)).toEqual(['USD', 'CAD', null, null, null])
})

test('reads the years a job asks for, not how old the employer is', async () => {
  await source('alpha', [
    { global_id: '1', description: `${filler} Requires 3-5 years of project experience.` }, { global_id: '2', description: `${filler} 7+ yrs relevant experience.` },
    { global_id: '3', description: `${filler} We bring over 80 years of experience.` }, { global_id: '4' },
  ])
  await run(['alpha'])
  expect((await saved<{ min_years: number | null }>('min_years')).map((j) => j.min_years)).toEqual([3, 7, null, null])
})

test('reads the job type', async () => {
  await source('alpha', ['FULL_TIME', 'PART_TIME', 'CONTRACT', 'TEMPORARY', 'INTERN', null].map((employment_type, i) => ({ global_id: String(i), employment_type })))
  await run(['alpha'])
  expect((await saved<{ job_type: string | null }>('job_type')).map((j) => j.job_type)).toEqual(['full_time', 'part_time', 'contract', 'temporary', null, null])
})

test.each([
  ['https://www.harborpine.test/about?x=1', 'harborpine.test'], ['http://Jobs.HarborPine.test', 'harborpine.test'], ['https://shop.harborpine.test:443/', 'shop.harborpine.test'],
  ['https://www.linkedin.com/company/harbor', null], ['https://localhost/a', null], ['harborpine.test', null], ['javascript:alert(1)//a.test', null], [null, null],
])('reads the company website "%s" as %s', async (company_website, website) => {
  await source('alpha', [{ company_website }])
  await run(['alpha'])
  expect(await saved('website')).toEqual([{ website }])
})

test('applies on the posting when there is no separate form', async () => {
  await source('alpha', [{ global_id: '1', url: 'https://jobs.test/a' }, { global_id: '2', url: 'https://jobs.test/b', apply_url: 'https://jobs.test/b/apply' }])
  await run(['alpha'])
  expect((await saved<{ apply_url: string }>('apply_url')).map((j) => j.apply_url)).toEqual(['https://jobs.test/a', 'https://jobs.test/b/apply'])
})

test('only takes web addresses with a public name', async () => {
  const bad = ['javascript:alert(1)', 'http://127.0.0.1/a', 'https://localhost/a', 'https://[::1]/a', 'https://169.254.169.254/latest', 'https://db.internal/a', 'https://jobs.test@10.0.0.1/a', 'https://2130706433/a', 'https://jobs.test:5432/a']
  await source('alpha', [
    ...bad.map((url, i) => ({ global_id: `bad-${i}`, title: `Coordinator ${i}`, url })),
    { global_id: 'good', url: 'https://jobs.test/good', apply_url: 'http://10.0.0.1/apply' },
  ])
  await run(['alpha'])
  expect(await saved<{ id: string; apply_url: string }>('id, apply_url')).toEqual([{ id: 'good', apply_url: 'https://jobs.test/good' }])
})

test('one broken source doesn\'t stop the rest', async () => {
  await source('alpha', [{}])
  await source('beta', [{}])
  writeFileSync(`${dir}/broken.parquet`, 'not a parquet file')
  expect(await run(['alpha', 'broken', 'beta'])).toEqual({ loaded: 2, failed: ['broken'] })
  expect(await saved('id')).toEqual([{ id: 'alpha:0' }, { id: 'beta:0' }])
})

test('a source that fails keeps the jobs it had, and new ones know when they were added', async () => {
  await source('alpha', [{}])
  await source('beta', [{}])
  await run(['alpha', 'beta'])
  await db.run(`call postgres_execute('pg', 'update public.jobs set added_at = ''2026-01-01''')`)
  await source('alpha', [{}, {}])
  writeFileSync(`${dir}/beta.parquet`, 'not a parquet file')
  expect(await run(['alpha', 'beta'])).toEqual({ loaded: 2, failed: ['beta'] })
  expect(await saved(`id, added_at > now() - interval '1 hour' as fresh`)).toEqual([{ id: 'alpha:0', fresh: false }, { id: 'alpha:1', fresh: true }, { id: 'beta:0', fresh: false }])
})

test('a source that suddenly lists far fewer jobs keeps the ones it had', async () => {
  await source('alpha', Array.from({ length: 40 }, () => ({})))
  await source('beta', Array.from({ length: 10 }, () => ({})))
  await run(['alpha', 'beta'])
  await source('alpha', Array.from({ length: 39 }, () => ({})))
  await source('beta', [{ title: 'Program Coordinator' }])
  await run(['alpha', 'beta'])
  expect(await saved<{ source: string; jobs: number }>('distinct source, count(*) over (partition by source)::int as jobs')).toEqual(expect.arrayContaining([{ source: 'alpha', jobs: 39 }, { source: 'beta', jobs: 10 }]))
  expect((await db.runAndReadAll(`select title from pg.public.jobs where id = 'beta:0'`)).getRowsJson()).toEqual([['Program Coordinator']])
})

test('one job with values the database can\'t hold doesn\'t stop the rest', async () => {
  const words = Array.from({ length: 300_000 }, (_, i) => String(i).replace(/\d/g, (d) => 'bcdfghjklm'[Number(d)]!)).join(' ')
  await source('alpha', [
    { global_id: '1', salary_min: 1e16, salary_max: Infinity, salary_period: 'HOUR' }, { global_id: '2', salary_min: NaN, salary_period: 'YEAR' },
    { global_id: '3', title: 'Project Coordinator\0', description: `${filler}\0` }, { global_id: '4', title: `Project Coordinator ${words}`, company: 'Harbor '.repeat(500) },
    { global_id: Array.from({ length: 5000 }, () => Math.random().toString(36)[2]).join('') },
    { global_id: '6', lat: Infinity, lon: -83 }, { global_id: '7', lat: 400, lon: -83, location: 'Main Campus' }, { global_id: '8', lat: 40, lon: -83, location: 'Main Campus' },
    { global_id: '9', location: 'Columbus Ohio '.repeat(10_000) },
  ])
  await run(['alpha'])
  expect(await saved('id, left(title, 22) as title, length(title)::int as chars, lat, pay_min')).toEqual([
    { id: '1', title: 'Project Coordinator', chars: 19, lat: 39.96, pay_min: null }, { id: '2', title: 'Project Coordinator', chars: 19, lat: 39.96, pay_min: null },
    { id: '3', title: 'Project Coordinator', chars: 19, lat: 39.96, pay_min: null }, { id: '4', title: 'Project Coordinator b ', chars: 300, lat: 39.96, pay_min: null },
    { id: '6', title: 'Project Coordinator', chars: 19, lat: 39.96, pay_min: null }, { id: '8', title: 'Project Coordinator', chars: 19, lat: 40, pay_min: null }, { id: '9', title: 'Project Coordinator', chars: 19, lat: 39.96, pay_min: null },
  ])
  expect((await db.runAndReadAll('select max(length(city))::int from pg.public.jobs')).getRowsJson()).toEqual([[1000]])
})

test.each([['pine-Cone_9', 'refused'], ['pine%zzCone', 'letters and digits'], ['pine#Cone/9', 'letters and digits']])('never prints the password "%s"', async (password, says) => {
  const databaseUrl = `postgresql://jobs_importer:${password}@127.0.0.1:1/postgres`
  const error = await importJobs({ databaseUrl, manifest: manifest([]), citiesFile, sources: [] }).catch((e: Error) => e) as Error
  expect(error.message).toContain(says)
  expect(`${error.stack} ${JSON.stringify(error.cause)}`).not.toMatch(/pine|cone/i)
})

test('fails when no source loads', async () => {
  await expect(importJobs({ databaseUrl: importerUrl, manifest: manifest([]), citiesFile, sources: ['gone'] })).rejects.toThrow('No jobs loaded')
})

test('a source gone from the manifest counts as failed', async () => {
  await source('alpha', [{}])
  expect(await importJobs({ databaseUrl: importerUrl, manifest: manifest(['alpha']), citiesFile, sources: ['alpha', 'gone'] })).toEqual({ loaded: 1, failed: ['gone'] })
})

test('an old manifest fails and changes nothing', async () => {
  await source('alpha', [{ global_id: 'first' }])
  await run(['alpha'])
  await source('alpha', [{ global_id: 'second' }])
  await expect(run(['alpha'], daysAgo(4))).rejects.toThrow('4 days old')
  expect(await saved('id')).toEqual([{ id: 'first' }])
})

test('a file with far fewer jobs fails and changes nothing', async () => {
  await source('alpha', Array.from({ length: 10 }, () => ({})))
  await run(['alpha'])
  await source('alpha', [{}])
  await expect(run(['alpha'])).rejects.toThrow('too few jobs: 1 of 10')
  expect(await saved('id')).toHaveLength(10)
})

test('saves the places people can search from', async () => {
  await source('alpha', [{}])
  await run(['alpha'])
  const places = (await db.runAndReadAll(`select city, state, country from pg.public.places order by all`)).getRowsJson()
  expect((await db.runAndReadAll(`select name from pg.public.places where city in ('montreal', 'new york') order by all`)).getRowsJson()).toEqual([['Montréal'], ['New York']])
  expect(places).toEqual([['boston', 'MA', 'US'], ['burbank', 'CA', 'US'], ['calgary', 'AB', 'CA'], ['columbus', 'GA', 'US'], ['columbus', 'OH', 'US'], ['gahanna', 'OH', 'US'], ['montreal', 'QC', 'CA'], ['new york', 'NY', 'US'], ['new york city', 'NY', 'US'], ['saint louis', 'MO', 'US'], ['washington', 'DC', 'US']])
})
