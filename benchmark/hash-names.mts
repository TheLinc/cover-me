import { readFileSync, writeFileSync } from 'node:fs'
import { nameHash } from './names'

const [list] = process.argv.slice(2)
if (!list) throw new Error('usage: tsx ../benchmark/hash-names.mts <file with one source name per line, kept outside the repo>')

const hashes = readFileSync(list, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map(nameHash)
writeFileSync(new URL('./source-names.json', import.meta.url), `${JSON.stringify([...new Set(hashes)].sort(), null, 1)}\n`)
console.log(`${hashes.length} names hashed`)
