import { afterEach, describe, expect, test, vi } from 'vitest'
import { tabAccess } from './tab-access'

const NO_ACCESS = 'Cannot access contents of the page. Extension manifest must request permission to access the respective host.'

function fakeChrome(tab: { url?: string } | null, injectError = NO_ACCESS) {
  vi.stubGlobal('chrome', {
    tabs: { get: vi.fn(async () => { if (!tab) throw new Error('No tab with id: 9'); return tab }) },
    scripting: { executeScript: vi.fn(async () => { throw new Error(injectError) }) },
  })
}

afterEach(() => { vi.unstubAllGlobals() })

describe('whether the panel can read a tab (#522)', () => {
  test('a web page Chrome shows the address of can be read', async () => {
    fakeChrome({ url: 'https://www.linkedin.com/jobs/view/1' })
    expect(await tabAccess(9)).toBe('read')
  })

  test('a hidden address means Cover Me has no access to that site yet', async () => {
    fakeChrome({})
    expect(await tabAccess(9)).toBe('ask')
  })

  test('pages inside Cover Me are never asked about', async () => {
    fakeChrome({ url: 'chrome-extension://cover-me/src/editor/index.html' })
    expect(await tabAccess(9)).toBe('not_web')
  })

  test('the new tab page hides its address too, but is never asked about', async () => {
    fakeChrome({}, 'Cannot access a chrome:// URL')
    expect(await tabAccess(9)).toBe('not_web')
  })

  test('a closed tab is not readable', async () => {
    fakeChrome(null)
    expect(await tabAccess(9)).toBe('not_web')
  })
})
