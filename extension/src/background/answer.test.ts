import { afterEach, expect, test, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
})

async function fakeMenus(text: string) {
  const titles: string[] = []
  const sent: { tabId: number; message: unknown; frameId: number }[] = []
  const blocked = new Set<number>()
  const data: Record<string, unknown> = { resume: { text, filename: 'r.pdf', updatedAt: '' } }
  let onChanged: (changes: Record<string, unknown>, area: string) => void = () => {}
  vi.stubGlobal('chrome', {
    runtime: { lastError: undefined },
    storage: {
      local: { get: async (key: string) => ({ [key]: data[key] }) },
      onChanged: { addListener: (listener: typeof onChanged) => { onChanged = listener } },
    },
    scripting: {
      executeScript: async ({ target }: { target: { frameIds: number[] } }) => {
        if (blocked.has(target.frameIds[0]!)) throw new Error('Cannot access contents of the page')
      },
    },
    tabs: {
      sendMessage: async (tabId: number, message: unknown, { frameId }: { frameId: number }) => { sent.push({ tabId, message, frameId }) },
    },
    contextMenus: {
      removeAll: async () => { titles.length = 0 },
      create: (item: chrome.contextMenus.CreateProperties, done: () => void) => {
        titles.push(`${item.parentId ? `${item.parentId} > ` : ''}${item.type === 'separator' ? '---' : item.title!}`)
        done()
      },
    },
  })
  const answer = await import('./answer')
  await answer.registerAnswerMenu()
  const change = (key: string, value: unknown) => {
    data[key] = value
    onChanged({ [key]: { newValue: value } }, 'local')
  }
  return { titles, answer, change, sent, blocked }
}

test('with no links the menu is the single answer item', async () => {
  expect((await fakeMenus('Pat Lee\npat@mail.com')).titles).toEqual(['Cover Me: write an answer'])
})

test('each link is its own item under one "Cover Me" item, labelled and showing the link', async () => {
  expect((await fakeMenus('Pat Lee\npat@mail.com | pat.dev | LinkedIn (https://www.linkedin.com/in/pat)')).titles).toEqual([
    'Cover Me', 'cover-me > Write an answer', 'cover-me > ---', 'cover-me > LinkedIn: https://www.linkedin.com/in/pat', 'cover-me > URL #1: pat.dev',
  ])
})

test('an "&" in a link shows as one "&" in the menu', async () => {
  expect((await fakeMenus('Pat Lee\npat.github.io/?tab=work&view=all')).titles).toContain('cover-me > URL #1: pat.github.io/?tab=work&&view=all')
})

test('editing a link in Settings rebuilds the menu', async () => {
  const { titles, answer, change } = await fakeMenus('Pat Lee\npat@mail.com')
  answer.watchProfileLinks()
  change('profileLinks', { url2: 'github.com/pat' })
  await vi.waitFor(() => expect(titles).toEqual(['Cover Me', 'cover-me > Write an answer', 'cover-me > ---', 'cover-me > URL #2: github.com/pat']))
})

test('a link item types its link into the frame that was right-clicked', async () => {
  const { answer, sent } = await fakeMenus('Pat Lee\nlinkedin.com/in/pat')
  await answer.handleLinkClick({ menuItemId: 'cover-me-link:linkedin', frameId: 3 } as never, { id: 7 } as never, 'content.js')
  expect(sent).toEqual([{ tabId: 7, message: { type: 'ANSWER_LINK', link: 'linkedin.com/in/pat' }, frameId: 3 }])
})

test('an empty link or the answer item types no link', async () => {
  const { answer, sent } = await fakeMenus('Pat Lee\nlinkedin.com/in/pat')
  await answer.handleLinkClick({ menuItemId: 'cover-me-link:url1', frameId: 0 } as never, { id: 7 } as never, 'content.js')
  await answer.handleLinkClick({ menuItemId: answer.ANSWER_MENU_ID, frameId: 0 } as never, { id: 7 } as never, 'content.js')
  expect(sent).toEqual([])
})

test("a box in a frame Cover Me can't reach gets the notice in the page", async () => {
  const { answer, sent, blocked } = await fakeMenus('Pat Lee\nlinkedin.com/in/pat')
  blocked.add(3)
  await answer.handleLinkClick({ menuItemId: 'cover-me-link:linkedin', frameId: 3 } as never, { id: 7 } as never, 'content.js')
  expect(sent).toEqual([{ tabId: 7, message: { type: 'ANSWER_ERROR', error: expect.stringContaining("can't reach this box") }, frameId: 0 }])
})

test("an answer on the employer's own site uses the resume the job's letter was made from (#650)", async () => {
  const saved = ['a', 'b'].map((id) => ({ id, text: id, filename: `${id}.pdf`, updatedAt: '2026-12-01T00:00:00Z' }))
  const job = { title: 'Office Manager', company: 'Harbor & Pine', description: '', url: 'https://jobs.example/1' }
  const data: Record<string, unknown> = {
    resume: saved[1], otherResumes: [saved[0]],
    history: [{ id: 'l', job, letter: 'x', createdAt: '2026-12-02T00:00:00Z', source: { filename: 'a.pdf', uploadedAt: '', resumeId: 'a' } }],
  }
  vi.stubGlobal('chrome', { storage: { local: { get: async (k: string | string[]) => Object.fromEntries([k].flat().map((x) => [x, data[x]])) } } })
  const { resumeForJob } = await import('./answer')
  expect((await resumeForJob({ ...job, url: 'https://harborpine.example/careers/7' }))?.id).toBe('a')
  expect((await resumeForJob({ ...job, title: 'Driver', url: 'https://jobs.example/2' }))?.id).toBe('b')
})
