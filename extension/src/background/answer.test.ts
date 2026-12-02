import { afterEach, expect, test, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
})

async function menuTitles(text: string): Promise<string[]> {
  const titles: string[] = []
  vi.stubGlobal('chrome', {
    runtime: { lastError: undefined },
    storage: { local: { get: async (key: string) => (key === 'resume' ? { resume: { text, filename: 'r.pdf', updatedAt: '' } } : {}) } },
    contextMenus: {
      removeAll: async () => { titles.length = 0 },
      create: (item: chrome.contextMenus.CreateProperties, done: () => void) => {
        titles.push(item.type === 'separator' ? '---' : item.title!)
        done()
      },
    },
  })
  const { registerAnswerMenu } = await import('./answer')
  await registerAnswerMenu()
  return titles
}

test('with no links the menu is the single answer item', async () => {
  expect(await menuTitles('Pat Lee\npat@mail.com')).toEqual(['Cover Me: write an answer'])
})

test('each link is its own item, labelled and showing the link', async () => {
  expect(await menuTitles('Pat Lee\npat@mail.com | pat.dev | LinkedIn (https://www.linkedin.com/in/pat)')).toEqual([
    'Write an answer', '---', 'LinkedIn: https://www.linkedin.com/in/pat', 'URL #1: pat.dev',
  ])
})
