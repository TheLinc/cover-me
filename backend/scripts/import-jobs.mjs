import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { DuckDBInstance } from '@duckdb/node-api'

const HERE = dirname(fileURLToPath(import.meta.url))
const MANIFEST = 'https://storage.stapply.ai/jobs/v1/manifest.json'
const CITIES = 'https://download.geonames.org/export/dump/cities500.zip'

const SOURCES = `workday oracle phenom greenhouse paylocity ukg jazzhr smartrecruiters dayforce paycom ashby careerplug workable bamboohr
  lever adp breezy talentbrew paycor isolved_hire applicantpro eightfold rippling hiringthing applitrack amazon zoho_recruit taleo_enterprise
  paradox cornerstone hireology betterteam recruiterflow jobvite catsone avature teamtailor taleo gem recruitee gusto peopleadmin clearcompany
  personio apple`.split(/\s+/)

const literal = (value) => `'${value.replaceAll("'", "''")}'`
const variables = (values) => Object.entries(values).map(([name, value]) => `set variable ${name} = ${literal(value)};`).join('')
const sqlFile = (name) => readFileSync(join(HERE, name), 'utf8')

export async function importJobs({ databaseUrl, manifest, citiesFile, sources }) {
  const days = Math.floor((Date.now() - Date.parse(manifest.generated_at)) / 86_400_000)
  if (!(days <= 3)) throw new Error(`The job files are ${days} days old.`)
  const password = /^postgres(?:ql)?:\/\/[\w.-]+:([\w-]+)@/.exec(databaseUrl)?.[1]
  if (!password) throw new Error('The database address needs a password made only of letters and digits.')
  const safe = (err) => err.message.replaceAll(password, '***')

  const instance = await DuckDBInstance.create(':memory:', { memory_limit: '6GB', temp_directory: tmpdir() })
  const main = await instance.connect()
  try {
    await main.run(`install postgres; load postgres; install httpfs; load httpfs; set global pg_null_byte_replacement = ''; attach ${literal(databaseUrl)} as pg (type postgres)`)
    await main.run(variables({ cities: citiesFile }) + sqlFile('jobs-cities.sql'))
    await main.run(`call postgres_execute('pg', 'truncate job_import.jobs, job_import.places')`)
    await main.run('insert into pg.job_import.places select city, name, state, country, lat, lon, pop from cities')

    let loaded = 0
    const failed = []
    const done = []
    const load = async (source) => {
      const url = manifest.by_ats[source]?.parquet
      if (!url) throw new Error('not in the manifest')
      const db = await instance.connect()
      try {
        await db.run(variables({ source, url }) + sqlFile('jobs-import.sql'))
        const result = await db.run('insert into pg.job_import.jobs select * exclude (site) from found_jobs')
        loaded += result.rowsChanged
        done.push(source)
      } finally {
        db.closeSync()
      }
    }
    const queue = [...sources]
    await Promise.all(Array.from({ length: 4 }, async () => {
      for (let source; (source = queue.shift());) {
        await load(source).catch(() => load(source)).catch((err) => {
          console.error(`${source}: ${safe(err)}`)
          failed.push(source)
        })
      }
    }))
    if (!loaded) throw new Error('No jobs loaded.')
    await main.run(`call postgres_execute('pg', ${literal(`select public.merge_jobs('{${done.join()}}')`)})`)
    return { loaded, failed }
  } catch (err) {
    throw new Error(safe(err))
  } finally {
    main.closeSync()
    instance.closeSync()
  }
}

async function download(url) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${url} answered ${res.status}`)
  return res
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const databaseUrl = process.env.JOBS_DATABASE_URL
  if (!databaseUrl) throw new Error('JOBS_DATABASE_URL is not set.')
  const dir = mkdtempSync(join(tmpdir(), 'jobs-'))
  try {
    const [manifest, cities] = await Promise.all([download(MANIFEST).then((r) => r.json()), download(CITIES).then((r) => r.arrayBuffer())])
    for (const { parquet } of Object.values(manifest.by_ats)) {
      if (parquet && new URL(parquet).origin !== new URL(MANIFEST).origin) throw new Error(`Unexpected file address: ${parquet}`)
    }
    writeFileSync(join(dir, 'cities.zip'), Buffer.from(cities))
    execFileSync('unzip', ['-q', 'cities.zip'], { cwd: dir })
    const { loaded, failed } = await importJobs({ databaseUrl, manifest, citiesFile: join(dir, 'cities500.txt'), sources: SOURCES })
    console.log(`${loaded} jobs loaded.${failed.length ? ` Skipped: ${failed.join(', ')}.` : ''}`)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
