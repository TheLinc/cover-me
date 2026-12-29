import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { NO_PLAN } from '@/lib/stripe-tier'

vi.mock('@/lib/supabase', () => ({ createClient: () => ({ auth: {} }) }))

const { default: DashboardClient } = await import('./DashboardClient')

const upgradeTile = (tier: string, giftTrialEnd: string | null) => renderToStaticMarkup(h(DashboardClient, {
  email: 'pat@example.com', avatar: null, greeting: 'Hi there.', tier, plan: { ...NO_PLAN, giftTrialEnd }, hasBilling: false,
  allowance: null, answers: null, history: null, notice: null, installEmail: null, hideUpgradeOnPhone: true,
})).match(/<div id="upgrade" class="([^"]*)"/)![1]

it('hides Go Pro on a phone, but never when a gift trial ends', () => {
  expect(upgradeTile('hosted_free', null)).toContain('[@media(pointer:coarse)]:hidden')
  expect(upgradeTile('hosted_pro', '2026-12-30T00:00:00Z')).not.toContain(':hidden')
})
