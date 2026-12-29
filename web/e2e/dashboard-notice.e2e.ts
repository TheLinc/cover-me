import { expect, test } from '@playwright/test'
import { NOTICES, openNotice } from '../lib/notices'
import { fakeProAccount, type FakeAccount } from './fixtures/account'
import { addSessionCookie } from './fixtures/session'

const notice = openNotice(NOTICES, new Date(), () => false)
let account: FakeAccount
test.afterEach(() => account?.close())

test('a dashboard notice is there from the first paint, so nothing moves under a click, and stays closed', async ({ page, baseURL }) => {
  test.skip(!notice, 'No notice is running')
  account = await fakeProAccount('2027-01-16T15:00:00Z')
  await addSessionCookie(page.context(), baseURL!)
  const link = page.getByRole('link', { name: notice!.text })

  await test.step('The notice is in the page the server sends', async () => {
    const response = await page.goto('/dashboard')
    expect(await response!.text()).toContain(`>${notice!.text}</a>`)
    await expect(link).toHaveAttribute('href', notice!.href)
  })

  await test.step('Closing it removes it, and it stays away after a reload', async () => {
    await page.getByRole('button', { name: 'Close' }).click()
    await expect(link).toHaveCount(0)
    const response = await page.reload()
    expect(await response!.text()).not.toContain(`>${notice!.text}</a>`)
    await expect(page.getByRole('region', { name: 'Plan and usage' })).toBeVisible()
    await expect(link).toHaveCount(0)
  })
})
