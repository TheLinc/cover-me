import { expect, test, type Page } from '@playwright/test'

async function answer(page: Page, reason: string) {
  await page.goto('/uninstalled')
  await page.getByRole('radio', { name: reason }).check()
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(page.getByRole('heading', { name: 'Thanks for telling us' })).toBeVisible()
}

test('the uninstall survey asks about resumes and cover letters separately', async ({ page }) => {
  // The page shows "We already have your answer" for a day after one is sent (#143)
  await page.addInitScript(() => localStorage.removeItem('uninstall-survey-sent-at'))

  await test.step('Resumes and cover letters are two reasons', async () => {
    await page.goto('/uninstalled')
    await expect(page.getByRole('radio', { name: "The resumes weren't good enough" })).toBeVisible()
    await expect(page.getByRole('radio', { name: "The cover letters weren't good enough" })).toBeVisible()
    await expect(page.getByRole('radio', { name: "The resumes or cover letters weren't good enough" })).toHaveCount(0)
  })

  await test.step('Picking cover letters asks what was wrong with them', async () => {
    await answer(page, "The cover letters weren't good enough")
    await page.getByRole('radio', { name: 'The wording sounded generic or not like me' }).check()
    await page.getByRole('button', { name: 'Send' }).click()
    await expect(page.getByText('Thanks, that helps.')).toBeVisible()
  })

  await test.step('Picking resumes asks the same question', async () => {
    await answer(page, "The resumes weren't good enough")
    await expect(page.getByText('What was wrong with it?')).toBeVisible()
    await page.getByRole('radio', { name: 'The design or layout looked wrong' }).check()
    await page.getByRole('button', { name: 'Send' }).click()
    await expect(page.getByText('Thanks, that helps.')).toBeVisible()
  })
})
