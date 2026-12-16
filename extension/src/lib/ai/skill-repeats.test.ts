import { describe, expect, test } from 'vitest'
import { groundSkills } from './resume-grounding'

const tailored = async (own: string, skills: string[], posting = '', keepAll = true, resume = '') => {
  const claims = skills.map((skill) => ({ skill, evidence: skill }))
  return (await groundSkills(claims, `${own}\n${resume}\n${skills.join('\n')}`, undefined, own, posting, keepAll)).skills
}

describe('a skill is listed once (R10)', () => {
  test('a term beside a longer item that already says it', async () => {
    expect(await tailored('VFDs (PowerFlex), Fluke DMM, Fiix CMMS', ['VFDs', 'VFDs (PowerFlex)', 'Fluke DMM', 'DMM', 'CMMS', 'Fiix CMMS'], 'VFDs')).toBe('VFDs (PowerFlex), Fluke DMM, Fiix CMMS')
    expect(await tailored('React, Redux Toolkit', ['Redux', 'React', 'Redux Toolkit'], 'Redux')).toBe('Redux Toolkit, React')
  })

  test('one skill spelled two ways keeps the posting\'s spelling', async () => {
    expect(await tailored('root-cause analysis, welding', ['root cause analysis', 'welding'], 'Root cause analysis')).toBe('root cause analysis, welding')
    expect(await tailored('schematics, welding', ['electrical schematics', 'welding'], 'Electrical schematics')).toBe('electrical schematics, welding')
  })

  test('a longer wording the posting doesn\'t use gives way to the resume\'s own', async () => {
    expect(await tailored('Excel, SQL', ['Excel modeling', 'Excel', 'SQL'], 'Excel')).toBe('Excel, SQL')
  })

  test('keeps two items the resume lists itself, and details only one of them holds', async () => {
    expect(await tailored('SolidWorks, SolidWorks Simulation', ['SolidWorks', 'SolidWorks Simulation'])).toBe('SolidWorks, SolidWorks Simulation')
    expect(await tailored('Excel (VLOOKUP), Excel (pivot tables)', ['Excel (VLOOKUP)', 'Excel (pivot tables)'])).toBe('Excel (VLOOKUP), Excel (pivot tables)')
  })

  test('a skill the output also lists as half of a pair, or in the posting\'s spelling', async () => {
    const posting = 'Electrical schematics and ladder diagrams; preventative maintenance'
    expect(await tailored('schematics, preventive maintenance', ['Electrical schematics and ladder diagrams', 'preventative maintenance'], posting, true, 'read electrical schematics and ladder diagrams')).toBe('Electrical schematics and ladder diagrams, preventative maintenance')
    expect(await tailored('Word, Word and Excel', ['Word', 'Word and Excel'])).toBe('Word, Word and Excel')
  })

  test('a label in the middle of a product name stays', async () => {
    expect(await tailored('React Testing Library', ['React Testing Library', 'Testing'], 'Testing')).toBe('React Testing Library, Testing')
  })

  test('works across labelled groups', async () => {
    expect(await tailored('Frontend: React, Redux Toolkit\nTools: Git, Jest', ['Redux Toolkit', 'React', 'Git', 'Jest', 'Redux'], 'Redux')).toBe('Frontend: Redux Toolkit, React\nTools: Git, Jest')
  })
})

test('a rejected rewording gives back the skill it replaced (#558)', async () => {
  const own = 'Concur, travel planning'
  const claims = [{ skill: 'travel management', evidence: 'travel planning' }, { skill: 'budget oversight', evidence: 'Booked travel' }, { skill: 'Concur' }]
  const reject = async () => '{"verdicts": [{"i": 0, "ok": false}, {"i": 1, "ok": false}]}'
  const { skills } = await groundSkills(claims, `${own}\nBooked travel`, reject, own, '', false)
  expect(skills).toBe('travel planning, Concur')
  const cited = [{ skill: 'travel management', evidence: 'Booked travel' }, { skill: 'Concur' }]
  expect((await groundSkills(cited, `${own}\nBooked travel`, reject, own, '', false)).skills).toBe('travel planning, Concur')
})
