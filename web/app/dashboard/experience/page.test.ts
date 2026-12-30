import { afterEach, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase-server', () => ({ getServerUser: vi.fn() }))
vi.mock('@/components/site/SiteNav', () => ({ SiteNav: () => null }))
vi.mock('@/components/site/AccountMenu', () => ({ AccountMenu: () => null }))
vi.mock('./ExperienceClient', () => ({ ExperienceClient: () => null }))

afterEach(() => {
  vi.unstubAllEnvs()
})

it('does not exist in production', async () => {
  vi.stubEnv('NEXT_PUBLIC_VERCEL_ENV', 'production')
  const { default: Page } = await import('./page')
  await expect(Page()).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404')
}, 20_000)
