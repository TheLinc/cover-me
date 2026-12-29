import { describe, expect, it } from 'vitest'
import { closedCookie, NOTICES, openNotice, type Notice } from './notices'

const notice = (id: string, until = '2027-01-01'): Notice => ({ id, label: 'Update', text: 'read what changed', href: '/privacy', until })

const closed = (...ids: string[]) => (id: string) => ids.includes(id)

const now = new Date('2026-12-01T12:00:00Z')

describe('openNotice', () => {
  it('shows nothing when the list is empty', () => {
    expect(openNotice([], now, closed())).toBeNull()
  })

  it('shows the newest entry, the last one in the list', () => {
    expect(openNotice([notice('a'), notice('b')], now, closed())?.id).toBe('b')
  })

  it('stays hidden once closed, and a new ID shows again', () => {
    expect(openNotice([notice('a')], now, closed('a'))).toBeNull()
    expect(openNotice([notice('a'), notice('b')], now, closed('a'))?.id).toBe('b')
  })

  it('falls back to an older entry when the newest is closed', () => {
    expect(openNotice([notice('a'), notice('b')], now, closed('b'))?.id).toBe('a')
  })

  it('stops showing from its end date', () => {
    expect(openNotice([notice('a', '2026-12-02')], now, closed())?.id).toBe('a')
    expect(openNotice([notice('a', '2026-12-01T12:00:00Z')], now, closed())).toBeNull()
    expect(openNotice([notice('a', '2026-11-30')], now, closed())).toBeNull()
  })
})

describe('NOTICES', () => {
  it('has a unique ID and a real YYYY-MM-DD end date on every entry', () => {
    expect(new Set(NOTICES.map((n) => n.id)).size).toBe(NOTICES.length)
    for (const n of NOTICES) {
      expect(closedCookie(n.id)).toMatch(/^[\w-]+$/)
      expect(n.until).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(new Date(n.until).toISOString().slice(0, 10)).toBe(n.until)
    }
  })
})
