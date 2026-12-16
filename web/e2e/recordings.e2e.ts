import { expect, test } from '@playwright/test'

const VIDEOS = [
  ['Keep your own Word design', 'b3Fxv7J0R6c'],
  ['Do several jobs at once', 'LIkByK_JIZE'],
  ['Letters and written questions', '2F0KBwkafEQ'],
  ['Edit it before you send', '4JmQd4hl34I'],
  ['Add a skill you really have', 'Ja3t7HUxXss'],
] as const

test('a visitor can play each how-to recording and find our social accounts', async ({ page }) => {
  const asked: string[] = []
  await page.route(/youtube|ytimg/, (route) => {
    asked.push(route.request().url())
    return route.fulfill({ contentType: 'text/html', body: '' })
  })
  await page.goto('/')
  const cards = page.locator('#recordings')

  await test.step('Five recordings are listed and nothing has loaded from YouTube', async () => {
    await cards.scrollIntoViewIfNeeded()
    await expect(cards.getByRole('button')).toHaveCount(VIDEOS.length)
    expect(asked).toEqual([])
  })
  for (const [title, id] of VIDEOS) {
    await test.step(`"${title}" opens its own video and gives the focus back`, async () => {
      await cards.getByRole('button', { name: title }).click()
      const player = page.getByRole('dialog', { name: title })
      await expect(player.locator('iframe')).toHaveAttribute('src', new RegExp(`^https://www\\.youtube-nocookie\\.com/embed/${id}\\?`))
      await player.getByRole('button', { name: 'Close' }).click()
      await expect(player).toBeHidden()
      await expect(cards.getByRole('button', { name: title })).toBeFocused()
    })
  }
  await test.step('The footer links our YouTube, TikTok and Instagram', async () => {
    const footer = page.getByRole('contentinfo')
    await expect(footer.getByRole('link', { name: 'Cover Me on YouTube' })).toHaveAttribute('href', 'https://www.youtube.com/@cover-me-dev')
    await expect(footer.getByRole('link', { name: 'Cover Me on TikTok' })).toHaveAttribute('href', 'https://www.tiktok.com/@cover.me.resume')
    await expect(footer.getByRole('link', { name: 'Cover Me on Instagram' })).toHaveAttribute('href', 'https://www.instagram.com/cover.me.resume/')
  })
})
