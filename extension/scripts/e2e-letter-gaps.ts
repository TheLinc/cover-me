// The chips under a finished letter (#577), in a visible Chrome with the built extension.
// The Claude API is stubbed, so no key is used.
// Usage, from extension/ after `vite build --mode localdb`:
//   pnpm e2e:letter-gaps
import type { Page } from 'playwright'
import { generateFromPastedJob, launchExtension, seedOwnKey } from './e2e'

const JOB = {
  title: 'Operations Coordinator',
  company: 'Harbor & Pine',
  description: `Harbor & Pine ships furniture to homes across the region and is hiring an operations coordinator.

What you'll do:
- Place purchase orders and track them with our 3PL partner
- Build KPI reports in Excel for the weekly team meeting

Requirements:
- Experience with an ERP system (NetSuite preferred)
- Advanced Excel: pivot tables, VLOOKUP or XLOOKUP`,
}
const HISTORY = 'Alex Rivera\nOperations Coordinator, Example Supply, 2021 to now\n- Placed about 300 purchase orders a month\n- Built the weekly stock report in Excel'
const WITH_CHOICES = `${HISTORY}\nSkills: NetSuite, Excel (pivot tables, VLOOKUP), QuickBooks, Google Workspace, Asana`
const WITHOUT_CHOICES = `${HISTORY}\nSkills: Excel, QuickBooks, Google Workspace, Asana`
const LETTER = 'Dear Harbor & Pine Team,\n\nI place about 300 purchase orders a month and build the weekly stock report in Excel.\n\nSincerely,\nAlex Rivera'

let failed = 0
function check(ok: boolean, what: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
  if (!ok) failed++
}

async function chipsUnderLetter(popup: Page, resumeText: string): Promise<string[]> {
  await popup.evaluate(async () => {
    const all = await chrome.storage.local.get(null)
    await chrome.storage.local.remove(Object.keys(all).filter((k) => /^(generatePage|coverJob):/.test(k)))
  })
  await seedOwnKey(popup, { provider: 'claude', apiKey: 'sk-ant-e2e', resumeText })
  await generateFromPastedJob(popup, JOB)
  await popup.getByText('Dear Harbor & Pine Team', { exact: false }).first().waitFor({ timeout: 30_000 })
  const panel = popup.getByRole('region', { name: 'Not on your resume' })
  await panel.waitFor({ timeout: 5000 })
  return (await panel.getByRole('button').allTextContents()).map((t) => t.trim())
}

const x = await launchExtension()
try {
  await x.ctx.route('https://api.anthropic.com/**', (route) => {
    const text = (route.request().postData() ?? '').includes(LETTER.split('\n')[2]) ? '{"unsupported": []}' : LETTER
    const delta = { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } }
    return route.fulfill({ status: 200, contentType: 'text/event-stream', body: `data: ${JSON.stringify(delta)}\n\ndata: {"type":"message_stop"}\n\n` })
  })
  const popup = await x.ctx.newPage()
  await popup.goto(x.popupUrl)

  console.log('-- A finished letter shows what the posting asks for and the resume lacks')
  const chips = await chipsUnderLetter(popup, WITH_CHOICES)
  check(chips.includes('KPI') && chips.includes('3PL'), `KPI and 3PL are offered (got ${chips.join(', ')})`)

  console.log('-- ERP is not offered: the posting prefers NetSuite and the resume has it')
  check(!chips.includes('ERP'), `ERP is not offered (got ${chips.join(', ')})`)

  console.log('-- XLOOKUP is not offered: the posting takes VLOOKUP and the resume has it')
  check(!chips.includes('XLOOKUP'), `XLOOKUP is not offered (got ${chips.join(', ')})`)

  console.log('-- A resume with neither choice is still offered them')
  const bare = await chipsUnderLetter(popup, WITHOUT_CHOICES)
  check(bare.includes('ERP') && bare.some((c) => /[VX]LOOKUP/.test(c)), `ERP and a LOOKUP are offered (got ${bare.join(', ')})`)
} finally {
  await x.ctx.close()
}
if (failed) {
  console.log(`${failed} check(s) failed`)
  process.exit(1)
}
console.log('All checks passed')
