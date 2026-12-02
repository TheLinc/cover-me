import { describe, expect, test } from 'vitest'
import { inboxFor } from './inbox'

describe('inboxFor (#458)', () => {
  test('opens Gmail on the account that signed up, for people signed in to several', () => {
    const inbox = inboxFor('Sam.Lee@Gmail.com')
    expect(inbox?.name).toBe('Gmail')
    expect(inbox?.url).toBe('https://mail.google.com/mail/u/?authuser=Sam.Lee%40Gmail.com')
    expect(inboxFor('sam@googlemail.com')?.name).toBe('Gmail')
  })

  test('knows the other big providers, country domains included', () => {
    expect(inboxFor('sam@hotmail.co.uk')).toEqual({ name: 'Outlook', url: 'https://outlook.live.com/mail/' })
    expect(inboxFor('sam@outlook.com')?.name).toBe('Outlook')
    expect(inboxFor('sam@live.com')?.name).toBe('Outlook')
    expect(inboxFor('sam@yahoo.ca')).toEqual({ name: 'Yahoo Mail', url: 'https://mail.yahoo.com/' })
    expect(inboxFor('sam@icloud.com')).toEqual({ name: 'iCloud Mail', url: 'https://www.icloud.com/mail' })
    expect(inboxFor('sam@proton.me')).toEqual({ name: 'Proton Mail', url: 'https://mail.proton.me/' })
    expect(inboxFor('sam@aol.com')).toEqual({ name: 'AOL Mail', url: 'https://mail.aol.com/' })
  })

  test('has no link for a work address or anything else it can\'t be sure of', () => {
    expect(inboxFor('sam@acme.com')).toBeNull()
    expect(inboxFor('sam@gmail.com.evil.test')).toBeNull()
    expect(inboxFor('not an email')).toBeNull()
  })
})
