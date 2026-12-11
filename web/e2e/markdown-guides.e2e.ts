import { expect, test } from '@playwright/test'

const TITLE = 'How to follow up on a job application'

test('a markdown guide shows up like a hand-written one', async ({ page, request }) => {
  await test.step('The guides index has a card for the markdown guide', async () => {
    await page.goto('/guides')
    await page.getByRole('link', { name: new RegExp(TITLE) }).click()
    await expect(page).toHaveURL(/\/guides\/how-to-follow-up-on-a-job-application$/)
  })

  await test.step('The guide page shows its title, summary and sections', async () => {
    await expect(page.getByRole('heading', { level: 1, name: TITLE })).toBeVisible()
    await expect(page.getByText('When to send a follow-up after you apply').first()).toBeVisible()
    await expect(page.getByRole('heading', { level: 2, name: 'When to follow up' })).toBeVisible()
    await expect(page.getByRole('heading', { level: 2, name: 'What to send' })).toBeVisible()
    await expect(page.getByRole('cell', { name: 'Send one follow-up' })).toBeVisible()
  })

  await test.step('The contents list links to each section', async () => {
    const contents = page.getByRole('navigation', { name: 'Contents' }).first()
    await expect(contents.getByRole('link', { name: 'When to follow up' })).toBeVisible()
    await expect(contents.getByRole('link', { name: 'What to send' })).toBeVisible()
  })

  await test.step('A link in the guide opens another guide', async () => {
    await page.getByRole('link', { name: 'how an ATS scores your resume' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'What is an ATS score?' })).toBeVisible()
  })

  await test.step('The sitemap lists the guide', async () => {
    const sitemap = await (await request.get('/sitemap.xml')).text()
    expect(sitemap).toContain('/guides/how-to-follow-up-on-a-job-application</loc>')
  })
})

test('a hand-written guide keeps the gap above a heading that starts a section', async ({ page }) => {
  await page.goto('/guides/ats-friendly-resume-format')
  const heading = page.getByRole('heading', { level: 3, name: '1. A resume saved as a picture' })
  await expect(heading).toHaveCSS('margin-top', '42px')
})
