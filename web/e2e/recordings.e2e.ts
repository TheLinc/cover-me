import { expect, test } from '@playwright/test'

const VIDEOS = [
  ['Keep your own Word design', 'jDhQBYSeUUI'],
  ['Do several jobs at once', 'MItJZ1EA6ZU'],
  ['Letters and written questions', '4aflQ9h_9Qo'],
  ['Edit it before you send', 'nXOF-v97SNw'],
  ['Add a skill you really have', '-lSmJUmcg8U'],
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
  for (const [name, width, height] of [['held upright', 390, 844], ['held sideways', 844, 390]] as const) {
    await test.step(`On a phone ${name}, Close is on screen and Escape closes the video`, async () => {
      await page.setViewportSize({ width, height })
      await cards.getByRole('button', { name: VIDEOS[0][0] }).click()
      const player = page.getByRole('dialog', { name: VIDEOS[0][0] })
      await expect(player.getByRole('button', { name: 'Close' })).toBeInViewport({ ratio: 1 })
      await page.keyboard.press('Escape')
      await expect(player).toBeHidden()
    })
  }
  await test.step('The footer links our YouTube, TikTok, Instagram and LinkedIn', async () => {
    const footer = page.getByRole('contentinfo')
    await expect(footer.getByRole('link', { name: 'Cover Me on YouTube' })).toHaveAttribute('href', 'https://www.youtube.com/@cover-me-dev')
    await expect(footer.getByRole('link', { name: 'Cover Me on TikTok' })).toHaveAttribute('href', 'https://www.tiktok.com/@cover.me.resume')
    await expect(footer.getByRole('link', { name: 'Cover Me on Instagram' })).toHaveAttribute('href', 'https://www.instagram.com/cover.me.resume/')
    await expect(footer.getByRole('link', { name: 'Cover Me on LinkedIn' })).toHaveAttribute('href', 'https://www.linkedin.com/company/cover-me-dev/')
  })
})
