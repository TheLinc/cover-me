import { jsPDF } from 'jspdf'
import { expect, test } from 'vitest'
import type { TailoredResume } from '../../types'
import { contactLines, pageCounter, resumePages } from './layout'
import { type Doc, Measure } from './measure'
import { RESUME_TEMPLATES, tailoredResumePdf } from './resume'

const WORDS = 'Ran payroll for 1,450 people across 9 states (ADP Workforce Now) — “on time”, café; https://example.com/a-very-long-path/that/never/breaks W-2 AV To 100% and'.split(' ')
const made = (seed: number) => {
  let n = seed
  const next = (max: number) => (n = (n * 48271) % 2147483647) % max
  const line = (max: number) => Array.from({ length: 3 + next(max) }, () => WORDS[next(WORDS.length)]).join(' ')
  const lines = (max: number) => Array.from({ length: next(max) }, () => line(28))
  return {
    line,
    resume: {
      name: line(3), email: 'ana@example.com', phone: '555 0100', location: 'Austin, TX', website: 'https://example.com/ana', summary: line(60), skills: `Tools: ${line(20)}\nOffice: ${line(30)}`,
      experience: Array.from({ length: 1 + next(4) }, () => ({ title: line(6), company: line(5), location: 'Austin, TX', dates: 'Jan 2020 – Dec 2022', bullets: lines(12), groups: [{ heading: 'Payroll', at: 0 }] })),
      projects: [{ name: line(4), tech: line(20), link: 'https://example.com/project', bullets: lines(5) }],
      education: [{ institution: line(5), degree: line(6), location: '', dates: '2018', bullets: lines(3) }],
      certifications: lines(4), otherSections: [{ heading: 'Awards', lines: lines(4) }],
    } as unknown as TailoredResume,
  }
}

test('pages counted without jsPDF are the pages the PDF has (R14, #653)', () => {
  const counts = new Set<number>()
  const count = pageCounter()
  for (let seed = 1; seed <= 60; seed++) {
    for (const template of RESUME_TEMPLATES) {
      const resume = { ...made(seed * 7919).resume, template }
      const pages = count(resume)
      counts.add(pages)
      expect(pages, `${template} ${seed}`).toBe(tailoredResumePdf(resume).getNumberOfPages())
    }
  }
  expect(counts.size).toBeGreaterThan(1)
})

test('lines wrap where jsPDF wraps them, a word wider than the line too', () => {
  const [real, measured] = [new jsPDF({ unit: 'pt' }) as jsPDF & Doc, new Measure()]
  contactLines(made(3).resume, real)
  contactLines(made(3).resume, measured)
  for (const doc of [real, measured] as Doc[]) {
    doc.setFont('times', 'normal')
    doc.setFontSize(10)
  }
  tailoredResumePdf(made(3).resume)
  resumePages(made(3).resume)
  for (let seed = 1; seed <= 200; seed++) {
    const text = made(seed * 104729).line(60)
    for (const width of [90, 240, 490]) expect(measured.splitTextToSize(text, width)).toEqual(real.splitTextToSize(text, width))
  }
})
