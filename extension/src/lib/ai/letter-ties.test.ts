import { describe, expect, test } from 'vitest'
import { letterGaps } from './letter-gaps'
import { writeBlocks, writeLetter, type LetterStep, type TextBlock } from './letter'

const JOB = { title: 'Developer', company: 'Acme', description: 'Requirements:\n- You will use PostgreSQL and TypeScript.' }
const RESUME = 'Maya Chen\nDeveloper, OpenShelf, March 2022 – Present\n- Built OpenShelf in TypeScript on Supabase with row-level security.'
const SAVED = 'Has: PostgreSQL (via Supabase)'
const letter = (line: string) => `Dear Hiring Manager,

I'm a developer who builds tools for small libraries, and I'd like to be the next Developer at Acme.

${line} Librarians each see only their own branch's loans.

I'd be glad to talk about how your team works. Thank you for reading.

Kind regards,

Maya Chen`
const GOOD = letter("I built OpenShelf on Supabase's PostgreSQL database.")

async function run(draft: string, supplemental?: string) {
  const fixes: string[] = []
  const send = async (blocks: TextBlock[], step: LetterStep) => {
    if (step === 'write') return draft
    if (step === 'check') return '{"unsupported": []}'
    fixes.push(blocks[blocks.length - 1].text)
    return GOOD
  }
  return { out: await writeLetter({ job: JOB, resumeText: RESUME, supplemental }, send), fixes }
}
const prompt = (supplemental?: string, resumeText = RESUME) => writeBlocks({ job: JOB, resumeText, supplemental }).slice(0, 2).map((b) => b.text).join('\n')

describe('tool ties in a letter', () => {
  test('a letter that names the skill with its tool goes out as written', async () => {
    expect(await run(GOOD, SAVED)).toEqual({ out: GOOD, fixes: [] })
  })

  test('a letter that names the skill and never its tool is fixed', async () => {
    const { out, fixes } = await run(letter('I built OpenShelf on PostgreSQL.'), SAVED)
    expect(fixes[0]).toContain('Names PostgreSQL without Supabase')
    expect(out).toBe(GOOD)
  })

  test('naming the tool in another paragraph is not enough', async () => {
    const draft = GOOD.replace("I'd be glad to talk", "I have years of PostgreSQL experience. I'd be glad to talk")
    expect((await run(draft, SAVED)).fixes[0]).toContain('Names PostgreSQL without Supabase')
  })

  test("the job's title and company may name the skill", async () => {
    const job = { ...JOB, title: 'Senior PostgreSQL Developer, Payments', company: 'PostgreSQL Partners' }
    const draft = GOOD.replace('the next Developer at Acme', 'the next PostgreSQL developer at PostgreSQL Partners')
    const fixes: string[] = []
    await writeLetter({ job, resumeText: RESUME, supplemental: SAVED }, async (blocks, step) => {
      if (step === 'fix') fixes.push(blocks[blocks.length - 1].text)
      return step === 'check' ? '{"unsupported": []}' : draft
    })
    expect(fixes.join('\n')).not.toContain('Names PostgreSQL')
  })

  test('an employer that makes the tool can be named as the tool', async () => {
    const steps: string[] = []
    await writeLetter({ job: { ...JOB, company: 'Supabase' }, resumeText: RESUME, supplemental: SAVED }, async (blocks, step) => { steps.push(blocks[blocks.length - 1].text); return step === 'check' ? '{"unsupported": []}' : GOOD.replace('Acme', 'Supabase') })
    expect(steps.join('\n')).not.toContain('Names PostgreSQL')
  })

  test('once the resume names the skill itself, the letter may too', async () => {
    const seen: string[] = []
    const draft = letter('I tuned PostgreSQL indexes.')
    await writeLetter({ job: JOB, resumeText: `${RESUME}\n- Tuned PostgreSQL indexes`, supplemental: SAVED }, async (blocks, step) => { seen.push(`${step} ${blocks.map((b) => b.text).join('\n')}`); return step === 'check' ? '{"unsupported": []}' : draft })
    expect(seen.join('\n')).not.toMatch(/via Y|Names PostgreSQL/)
  })

  test('a "(via X)" whose X is not on the resume is fixed', async () => {
    const { fixes } = await run(letter('I built OpenShelf with TypeScript (via Firebase).'))
    expect(fixes[0]).toContain('Credits a skill to "Firebase"')
  })

  test('the prompt explains a tie only when one is confirmed', () => {
    expect(prompt(SAVED)).toContain("Supabase's PostgreSQL database")
    expect(prompt('Has: PMP')).not.toContain('(via Y)')
  })

  test('a saved tie is left out once the resume no longer names its tool', async () => {
    let seen = ''
    await writeLetter({ job: JOB, resumeText: RESUME.replace('Supabase', 'Firebase'), supplemental: SAVED }, async (blocks) => { seen ||= blocks.map((b) => b.text).join('\n'); return '' })
    expect(seen).not.toContain('via Supabase')
  })

  test('the gaps under a letter count a confirmed tie as covered, until its tool leaves the resume', () => {
    expect(letterGaps(RESUME, JOB).gaps).toEqual(['PostgreSQL'])
    expect(letterGaps(RESUME, JOB, SAVED).gaps).toEqual([])
    expect(letterGaps(RESUME.replace('Supabase', 'Firebase'), JOB, SAVED).gaps).toEqual(['PostgreSQL'])
  })
})
