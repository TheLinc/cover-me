// Usage: node make-resumes.mjs <extension dir> <out dir>
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [extDir, outDir] = process.argv.slice(2)
const require = createRequire(join(extDir, 'package.json'))
const { Document, Packer, Paragraph, HeadingLevel, TextRun } = require('docx')
const { jsPDF } = require('jspdf')

const r = {
  name: 'Jordan Reyes',
  contact: 'Toronto, ON · 416-555-0142 · jordan.reyes@example.com',
  summary: 'Office manager with seven years running busy front offices for healthcare practices.',
  jobs: [
    { title: 'Office Manager', org: 'Brightway Dental, Toronto · 2019 - 2025', bullets: [
      'Ran scheduling for 6 dentists and 4 hygienists across 2,400 appointments a month',
      'Cut supply costs 12% by consolidating three vendors into one contract',
      'Trained 5 new front desk staff on billing and insurance claims',
      'Moved patient records from paper to Dentrix with no missed appointments',
    ] },
    { title: 'Administrative Assistant', org: 'Lakeview Physiotherapy, Toronto · 2016 - 2019', bullets: [
      'Answered 80+ calls a day and booked appointments for 3 clinics',
      'Processed insurance claims and followed up on 200 overdue accounts',
      'Kept inventory of treatment supplies and placed weekly orders',
    ] },
  ],
  education: 'Office Administration Diploma, Seneca College, 2016',
  skills: 'Scheduling, Insurance billing, Dentrix, Microsoft Office, Vendor management, Staff training',
}

const doc = new Document({ sections: [{ children: [
  new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun(r.name)] }),
  new Paragraph(r.contact),
  new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun('Summary')] }),
  new Paragraph(r.summary),
  new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun('Experience')] }),
  ...r.jobs.flatMap((j) => [
    new Paragraph({ children: [new TextRun({ text: j.title, bold: true })] }),
    new Paragraph(j.org),
    ...j.bullets.map((b) => new Paragraph({ text: b, bullet: { level: 0 } })),
  ]),
  new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun('Education')] }),
  new Paragraph(r.education),
  new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun('Skills')] }),
  new Paragraph(r.skills),
] }] })
writeFileSync(join(outDir, 'jordan-reyes-resume.docx'), await Packer.toBuffer(doc))

const pdf = new jsPDF({ unit: 'pt', format: 'letter' })
let y = 60
const line = (t, size = 10, bold = false) => {
  pdf.setFont('helvetica', bold ? 'bold' : 'normal'); pdf.setFontSize(size)
  for (const l of pdf.splitTextToSize(t, 500)) { pdf.text(l, 56, y); y += size + 5 }
}
line(r.name, 20, true); line(r.contact); y += 8
line('SUMMARY', 11, true); line(r.summary); y += 8
line('EXPERIENCE', 11, true)
for (const j of r.jobs) { line(j.title, 10, true); line(j.org); for (const b of j.bullets) line(`• ${b}`); y += 4 }
y += 4; line('EDUCATION', 11, true); line(r.education); y += 8
line('SKILLS', 11, true); line(r.skills)
writeFileSync(join(outDir, 'jordan-reyes-resume.pdf'), Buffer.from(pdf.output('arraybuffer')))
console.log('wrote docx and pdf')
