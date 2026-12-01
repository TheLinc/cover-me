import { readFileSync } from 'node:fs'
const { api, key, sessions } = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const job = JSON.parse(readFileSync(process.argv[3], 'utf8'))
const res = await fetch(api + '/functions/v1/generate', { method: 'POST', headers: { Authorization: 'Bearer ' + sessions[Number(process.argv[5])].access_token, apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify({ job }) })
const text = (await res.text()).trim()
let fields; try { fields = Object.keys(JSON.parse(text)) } catch { fields = 'not JSON' }
console.log(`[${process.argv[4]}] HTTP ${res.status}, fields ${JSON.stringify(fields)}`, fields.includes?.('error') ? JSON.parse(text).error : '')
