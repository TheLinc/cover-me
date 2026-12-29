import { describe, expect, test } from 'vitest'
import { groundSkills } from './resume-grounding'
import { finishTailored } from './resume-writer'
import { resumePages } from '../pdf/layout'

const tailored = async (own: string, skills: string[], posting = '', keepAll = true, resume = '') => {
  const claims = skills.map((s) => s.split(' < ')).map(([skill, evidence = skill]) => ({ skill, evidence }))
  return (await groundSkills(claims, `${own}\n${resume}`, own, posting, keepAll)).skills
}

describe('a skill is listed once (R10)', () => {
  test('a term beside a longer item that already says it', async () => {
    expect(await tailored('VFDs (PowerFlex), Fluke DMM, Fiix CMMS', ['VFDs', 'VFDs (PowerFlex)', 'Fluke DMM', 'DMM', 'CMMS', 'Fiix CMMS'], 'VFDs')).toBe('VFDs (PowerFlex), Fluke DMM, Fiix CMMS')
    expect(await tailored('React, Redux Toolkit', ['Redux', 'React', 'Redux Toolkit'], 'Redux')).toBe('Redux Toolkit, React')
  })

  test('one skill spelled two ways keeps the posting\'s spelling', async () => {
    expect(await tailored('root-cause analysis, welding', ['root cause analysis < root-cause analysis', 'welding'], 'Root cause analysis')).toBe('root cause analysis, welding')
    expect(await tailored('schematics, welding', ['electrical schematics < schematics', 'welding'], 'Electrical schematics')).toBe('electrical schematics, welding')
  })

  test('a longer wording the posting doesn\'t use gives way to the resume\'s own', async () => {
    expect(await tailored('Excel, SQL', ['Excel modeling < Excel', 'Excel', 'SQL'], 'Excel')).toBe('Excel, SQL')
  })

  test('keeps two items the resume lists itself, and details only one of them holds', async () => {
    expect(await tailored('SolidWorks, SolidWorks Simulation', ['SolidWorks', 'SolidWorks Simulation'])).toBe('SolidWorks, SolidWorks Simulation')
    expect(await tailored('Excel (VLOOKUP), Excel (pivot tables)', ['Excel (VLOOKUP)', 'Excel (pivot tables)'])).toBe('Excel (VLOOKUP), Excel (pivot tables)')
  })

  test('a skill the output also lists as half of a pair, or in the posting\'s spelling', async () => {
    const posting = 'Electrical schematics and ladder diagrams; preventative maintenance'
    expect(await tailored('schematics, preventive maintenance', ['Electrical schematics and ladder diagrams < schematics and ladder diagrams', 'preventative maintenance < preventive maintenance'], posting, true, 'read schematics and ladder diagrams')).toBe('Electrical schematics and ladder diagrams, preventative maintenance')
    expect(await tailored('Word, Word and Excel', ['Word', 'Word and Excel'])).toBe('Word, Word and Excel')
  })

  test('different skills that share words all stay', async () => {
    expect(await tailored('Series 7, Excel', ['Series 7', 'Series 66', 'Excel'], '', true, 'Passed Series 66')).toBe('Series 7, Series 66, Excel')
    expect(await tailored('Class A CDL', ['Class A CDL', 'Class B CDL'], '', true, 'Class B CDL')).toBe('Class A CDL, Class B CDL')
    expect(await tailored('Phonics', ['Phonics', 'Grade 3', 'Grade 4'], '', true, 'Grade 3 and Grade 4')).toBe('Phonics, Grade 3, Grade 4')
    expect(await tailored('Azure, C#', ['Azure DevOps', 'C#'], 'Azure, Azure DevOps', true, 'Shipped through Azure DevOps')).toBe('Azure DevOps, C#, Azure')
    expect(await tailored('Critical care', ['Pediatric critical care', 'Critical care'], 'Pediatric critical care', true, 'Pediatric critical care nurse')).toBe('Pediatric critical care, Critical care')
    expect(await tailored('Research', ['Research and development', 'Research'], 'Research and development', true, 'Research and development')).toBe('Research and development, Research')
  })

  test('a label in the middle of a product name stays', async () => {
    expect(await tailored('React Testing Library', ['React Testing Library', 'Testing'], 'Testing')).toBe('React Testing Library, Testing')
  })

  test('works across labelled groups', async () => {
    expect(await tailored('Frontend: React, Redux Toolkit\nTools: Git, Jest', ['Redux Toolkit', 'React', 'Git', 'Jest', 'Redux'], 'Redux')).toBe('Frontend: Redux Toolkit, React\nTools: Git, Jest')
  })
})

test('a rejected rewording gives back the skill it replaced (#558)', async () => {
  const upload = { experience: [{ title: 'Assistant', company: 'Acme', bullets: ['Booked travel'] }], skills: 'Concur, travel planning' }
  const run = async (...skills: object[]) => (await finishTailored({ job: { title: '', company: '', description: '' }, resumeText: '', upload }, JSON.stringify({ experience: [{ job: 0, text: 'Booked travel', from: [0] }], skills }), { pages: resumePages, ask: async () => '{"fixes": [], "dropSkills": ["travel management", "budget oversight"]}' })).resume.skills
  expect(await run({ skill: 'travel management', evidence: 'travel planning' }, { skill: 'budget oversight', evidence: 'Booked travel' }, { skill: 'Concur' })).toBe('travel planning, Concur')
  expect(await run({ skill: 'travel management', evidence: 'Booked travel' }, { skill: 'Concur' })).toBe('travel planning, Concur')
})
