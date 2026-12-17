import { expect, test } from '@playwright/test'
import { jsPDF } from 'jspdf'

// A font change inside a word, like Google Docs' "ffi" ligature, makes pdf.js return the word as separate runs (#343).
function resumePdf(): Buffer {
  const doc = new jsPDF()
  const line = (y: number, runs: [string, string][]) =>
    runs.reduce((x, [run, style]) => (doc.setFont('helvetica', style), doc.text(run, x, y), x + doc.getTextWidth(run)), 20)
  line(20, [['Alex Example', 'normal']])
  line(30, [['Office manager, 8 years.', 'normal']])
  line(40, [['Scheduling, b', 'normal'], ['udg', 'bold'], ['eting, vendor management', 'normal']])
  line(50, [['and Q', 'normal'], ['uick', 'bold'], ['Books for a 40-person team.', 'normal']])
  return Buffer.from(doc.output('arraybuffer'))
}

test('a PDF resume with words stored in pieces reads whole, and its keywords are found', async ({ page }) => {
  await test.step('Paste a posting into the ATS checker', async () => {
    await page.route('**/functions/v1/ats-check', (route) => route.fulfill({ status: 403, body: '{"error":"bot check failed"}' }))
    await page.goto('/ats-checker')
    await page.getByRole('textbox', { name: 'Job posting' }).fill('Office manager. Requirements: scheduling, budgeting, vendor management, QuickBooks.')
  })

  await test.step('Upload a PDF resume that stores "budgeting" and "QuickBooks" in pieces', async () => {
    await page.locator('input[type=file]').setInputFiles({ name: 'resume.pdf', mimeType: 'application/pdf', buffer: resumePdf() })
    await expect(page.getByText('Read resume.pdf. Check its text under Your resume.')).toBeVisible()
  })

  await test.step('The resume text has the words whole, with their spaces kept', async () => {
    await expect(page.getByRole('textbox', { name: 'Your resume' })).toHaveValue(
      'Alex Example\nOffice manager, 8 years.\nScheduling, budgeting, vendor management\nand QuickBooks for a 40-person team.',
    )
  })

  await test.step('Click "Check my resume" and every keyword is on the resume', async () => {
    await page.getByRole('button', { name: 'Check my resume' }).click()
    await expect(page.getByRole('heading', { name: 'Must-haves on your resume: 4 of 4' })).toBeVisible()
    for (const name of ['budgeting', 'QuickBooks']) await expect(page.getByRole('button', { name: `${name} , on your resume. Show where.` })).toBeVisible()
  })
})
