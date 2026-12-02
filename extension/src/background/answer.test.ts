import { afterEach, expect, test, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
})

async function fakeMenus(text: string) {
  const titles: string[] = []
  const data: Record<string, unknown> = { resume: { text, filename: 'r.pdf', updatedAt: '' } }
  let onChanged: (changes: Record<string, unknown>, area: string) => void = () => {}
  vi.stubGlobal('chrome', {
    runtime: { lastError: undefined },
    storage: {
      local: { get: async (key: string) => ({ [key]: data[key] }) },
      onChanged: { addListener: (listener: typeof onChanged) => { onChanged = listener } },
    },
    contextMenus: {
      removeAll: async () => { titles.length = 0 },
      create: (item: chrome.contextMenus.CreateProperties, done: () => void) => {
        titles.push(item.type === 'separator' ? '---' : item.title!)
        done()
      },
    },
  })
  const answer = await import('./answer')
  await answer.registerAnswerMenu()
  const change = async (key: string, value: unknown) => {
    data[key] = value
    onChanged({ [key]: { newValue: value } }, 'local')
    await answer.registerAnswerMenu()
  }
  return { titles, answer, change }
}

test('with no links the menu is the single answer item', async () => {
  expect((await fakeMenus('Pat Lee\npat@mail.com')).titles).toEqual(['Cover Me: write an answer'])
})

test('each link is its own item, labelled and showing the link', async () => {
  expect((await fakeMenus('Pat Lee\npat@mail.com | pat.dev | LinkedIn (https://www.linkedin.com/in/pat)')).titles).toEqual([
    'Write an answer', '---', 'LinkedIn: https://www.linkedin.com/in/pat', 'URL #1: pat.dev',
  ])
})

test('editing a link in Settings rebuilds the menu', async () => {
  const { titles, answer, change } = await fakeMenus('Pat Lee\npat@mail.com')
  answer.watchProfileLinks()
  await change('profileLinks', { url2: 'github.com/pat' })
  expect(titles).toEqual(['Write an answer', '---', 'URL #2: github.com/pat'])
})
