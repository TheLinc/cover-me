import { describe, expect, test } from 'vitest'
import { activeTies, confirmedTies, coverTies, sourceTies, suggestTies, tieLine, tieRule, withoutStaleTies } from './tool-ties'

const RESUME = 'Maya Chen\nBuilt OpenShelf on Supabase with row-level security\nSupabase, Next.js, Vercel'
const POSTING = 'We run PostgreSQL and React on AWS. Terraform is a plus.'
const reply = (...ties: Array<{ i: number; skill: string; via: string }>) => async () => JSON.stringify({ ties })

describe('suggestTies', () => {
  test('returns a tie whose tool is on the resume and whose skill the posting asks for', async () => {
    const ties = await suggestTies(['PostgreSQL', 'Terraform'], RESUME, POSTING, reply({ i: 0, skill: 'PostgreSQL', via: 'Supabase' }))
    expect(ties).toEqual([{ skill: 'PostgreSQL', via: 'Supabase' }])
  })

  test.each([
    ['a tool the resume never names', { i: 0, skill: 'PostgreSQL', via: 'Neon' }],
    ['a skill that is only part of the missing term', { i: 2, skill: 'Salesforce', via: 'Supabase' }],
    ['a skill other than the missing term', { i: 0, skill: 'React', via: 'Next.js' }],
    ['a term that was not asked about', { i: 9, skill: 'React', via: 'Next.js' }],
    ['a tool named as its own source', { i: 0, skill: 'PostgreSQL', via: 'PostgreSQL' }],
  ])('drops %s', async (_why, tie) => {
    expect(await suggestTies(['PostgreSQL', 'Terraform', 'Salesforce Apex'], RESUME, `${POSTING} Salesforce Apex`, reply(tie))).toEqual([])
  })

  test('reads the one option named in a missing term that lists several', async () => {
    expect(await suggestTies(['PostgreSQL or MySQL databases'], RESUME, POSTING, reply({ i: 0, skill: 'PostgreSQL', via: 'Supabase' })))
      .toEqual([{ skill: 'PostgreSQL', via: 'Supabase' }])
  })

  test('offers a product whose name sits inside its edition on the resume', async () => {
    expect(await suggestTies(['Salesforce'], 'Set up quoting in Salesforce CPQ', 'Salesforce admin', reply({ i: 0, skill: 'Salesforce', via: 'Salesforce CPQ' })))
      .toEqual([{ skill: 'Salesforce', via: 'Salesforce CPQ' }])
    const cpq = { experience: [], skills: 'Salesforce CPQ, Excel' }
    const ties = activeTies('Has: Salesforce (via Salesforce CPQ)', 'Salesforce CPQ, Excel')
    expect(sourceTies(cpq, cpq, ties, 'Salesforce CPQ, Excel').skills).toBe('Salesforce CPQ, Salesforce (via Salesforce CPQ), Excel')
  })

  test('does not ask the model when nothing is missing, and suggests nothing when the call fails', async () => {
    let calls = 0
    expect(await suggestTies([], RESUME, POSTING, async () => { calls++; return '{}' })).toEqual([])
    expect(calls).toBe(0)
    expect(await suggestTies(['PostgreSQL'], RESUME, POSTING, async () => { throw new Error('down') })).toEqual([])
    expect(await suggestTies(['PostgreSQL'], RESUME, POSTING, async () => 'I cannot say')).toEqual([])
  })
})

describe('saved ties', () => {
  const context = 'I led the chess club.\nHas: PostgreSQL (via Supabase)\nHas: PMP'

  test('a confirmed tie is one line of About you, and reads back', () => {
    expect(tieLine({ skill: 'PostgreSQL', via: 'Supabase' })).toBe('Has: PostgreSQL (via Supabase)')
    expect(confirmedTies(context)).toEqual([{ skill: 'PostgreSQL', via: 'Supabase' }])
    expect(confirmedTies(undefined)).toEqual([])
  })

  test('a tie is left out once the resume no longer names its tool', () => {
    expect(withoutStaleTies(context, RESUME)).toBe(context)
    expect(withoutStaleTies(context, 'Built a shop on Firebase')).toBe('I led the chess club.\nHas: PMP')
  })

  test('a tie does nothing when the resume already names the skill', () => {
    expect(activeTies(context, `${RESUME}\nPostgreSQL`)).toEqual([])
  })

  test('the prompt rule is empty without a confirmed tie, so the prompts stay as they were', () => {
    expect(tieRule('Has: PMP')).toBe('')
    expect(tieRule(context)).toContain('"X (via Y)"')
  })
})

describe('coverTies', () => {
  const ties = [{ skill: 'PostgreSQL', via: 'Supabase' }]

  test('moves the skill from missing to covered and clears its requirement', () => {
    expect(coverTies({ tier1Covered: ['TypeScript'], tier1Missing: ['PostgreSQL', 'AWS'], tier2Missing: ['Redis'], gatingGaps: ['PostgreSQL: candidate has none', 'Requires a degree'] }, ties))
      .toEqual({ tier1Covered: ['TypeScript', 'PostgreSQL'], tier1Missing: ['AWS'], tier2Covered: [], tier2Missing: ['Redis'], gatingGaps: ['Requires a degree'] })
  })

  test('leaves a longer name and a years requirement missing', () => {
    const km = { tier1Covered: [], tier1Missing: ['PostgreSQL administration'], tier2Covered: [], tier2Missing: [], gatingGaps: ['PostgreSQL: requires 5yr, candidate ~1yr'] }
    expect(coverTies(km, ties)).toEqual(km)
  })
})

describe('sourceTies', () => {
  const tie = { skill: 'PostgreSQL', via: 'Supabase' }
  const base = { experience: [{ bullets: ['Built OpenShelf on Supabase', 'Ran the help desk'] }], summary: '', skills: 'TypeScript, Supabase, Vercel' }
  const run = (resume: Partial<typeof base>, ties = [tie], resumeText = RESUME) => sourceTies({ ...base, ...resume }, base, ties, resumeText)

  test('puts a confirmed skill in the skills list, beside its tool', () => {
    expect(run({}).skills).toBe('TypeScript, Supabase, PostgreSQL (via Supabase), Vercel')
  })

  test('adds the source to a skill written without it, once', () => {
    expect(run({ skills: 'PostgreSQL, TypeScript, Supabase' }).skills).toBe('PostgreSQL (via Supabase), TypeScript, Supabase')
    expect(run({ skills: 'PostgreSQL (via Supabase), TypeScript, PostgreSQL' }).skills).toBe('PostgreSQL (via Supabase), TypeScript')
    expect(run({ skills: 'TypeScript, Supabase (PostgreSQL)' }).skills).toBe('TypeScript, Supabase (PostgreSQL)')
  })

  test('keeps grouped skills in their groups', () => {
    expect(run({ skills: 'Languages: TypeScript, SQL\nPlatforms: Vercel, Supabase' }).skills)
      .toBe('Languages: TypeScript, SQL\nPlatforms: Vercel, Supabase, PostgreSQL (via Supabase)')
  })

  test('a resume with no skills section names the skill in the bullet that shows the tool', () => {
    const { skills: _s, ...noSkills } = base
    const out = sourceTies(noSkills, noSkills, [tie], RESUME)
    expect(out).not.toHaveProperty('skills')
    expect(out.experience[0].bullets).toEqual(['Built OpenShelf on Supabase (PostgreSQL)', 'Ran the help desk'])
  })

  test('passes over a bullet that writes the tool as a possessive', () => {
    const { skills: _s, ...noSkills } = base
    const two = { ...noSkills, experience: [{ bullets: ["Moved Supabase's auth to SSO", 'Built OpenShelf on Supabase'] }] }
    expect(sourceTies(two, two, [tie], RESUME).experience[0].bullets).toEqual(["Moved Supabase's auth to SSO", 'Built OpenShelf on Supabase (PostgreSQL)'])
  })

  test('takes back a bullet or summary sentence that names the skill without its tool', () => {
    const out = run({ summary: 'Full-stack developer. Runs PostgreSQL in production.', experience: [{ bullets: ['Built OpenShelf on PostgreSQL', 'Ran the help desk'] }] })
    expect(out.summary).toBe('Full-stack developer.')
    expect(out.experience[0].bullets).toEqual(['Built OpenShelf on Supabase', 'Ran the help desk'])
    expect(run({ experience: [{ bullets: ["Built OpenShelf on Supabase's PostgreSQL database", 'Ran the help desk'] }] }).experience[0].bullets[0]).toBe("Built OpenShelf on Supabase's PostgreSQL database")
  })

  // The ticket's check: a "(via X)" needs X on the resume, confirmed or not (#455).
  test('removes a "(via X)" whose X is not on the resume', () => {
    const out = run({
      skills: 'TypeScript, Kafka (via Confluent), Vercel (via Netlify), React (via Next.js)',
      summary: 'Developer. Ran Kafka (via Confluent) daily.',
      experience: [{ bullets: ['Built OpenShelf with Kafka (via Confluent)', 'Ran the help desk'] }],
    }, [])
    expect(out.skills).toBe('TypeScript, Vercel, React (via Next.js)')
    expect(out.summary).toBe('Developer.')
    expect(out.experience[0].bullets[0]).toBe('Built OpenShelf on Supabase')
  })

  test('changes nothing without a tie or a "(via X)"', () => {
    const resume = { ...base, skills: 'PostgreSQL,TypeScript | Go\n\nJava' }
    expect(sourceTies(resume, base, [], RESUME)).toEqual(resume)
  })
})
