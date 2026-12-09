import { afterEach, describe, expect, test, vi } from 'vitest'
import { tabAccess } from './tab-access'

function fakeChrome(tab: { url?: string } | null, allSites: boolean) {
  vi.stubGlobal('chrome', {
    tabs: { get: vi.fn(async () => { if (!tab) throw new Error('No tab with id: 9'); return tab }) },
    permissions: { contains: vi.fn(async () => allSites) },
  })
}

afterEach(() => { vi.unstubAllGlobals() })

describe('whether the panel can read a tab (#522)', () => {
  test('a web page Chrome shows the address of can be read', async () => {
    fakeChrome({ url: 'https://www.linkedin.com/jobs/view/1' }, false)
    expect(await tabAccess(9)).toBe('read')
  })

  test('a hidden address means Cover Me has no access to that site yet', async () => {
    fakeChrome({}, false)
    expect(await tabAccess(9)).toBe('ask')
  })

  test('with every site allowed, a hidden address is a browser page, not a posting', async () => {
    fakeChrome({}, true)
    expect(await tabAccess(9)).toBe('not_web')
  })

  test('a browser or extension page is never asked about', async () => {
    fakeChrome({ url: 'chrome://extensions/' }, false)
    expect(await tabAccess(9)).toBe('not_web')
  })

  test('a closed tab is not readable', async () => {
    fakeChrome(null, false)
    expect(await tabAccess(9)).toBe('not_web')
  })
})
