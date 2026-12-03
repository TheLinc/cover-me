export type Inbox = { name: string; url: string }

const PROVIDERS: { name: string; url: string; domain: RegExp }[] = [
  { name: 'Gmail', url: 'https://mail.google.com/mail/u/', domain: /^(gmail|googlemail)\.com$/ },
  { name: 'Outlook', url: 'https://outlook.live.com/mail/', domain: /^(outlook|hotmail|live|msn)\.[a-z.]+$/ },
  { name: 'Yahoo Mail', url: 'https://mail.yahoo.com/', domain: /^(yahoo\.[a-z.]+|ymail\.com|rocketmail\.com)$/ },
  { name: 'iCloud Mail', url: 'https://www.icloud.com/mail', domain: /^(icloud|me|mac)\.com$/ },
  { name: 'Proton Mail', url: 'https://mail.proton.me/', domain: /^(proton\.me|protonmail\.com|pm\.me)$/ },
  { name: 'AOL Mail', url: 'https://mail.aol.com/', domain: /^aol\.com$/ },
]

// The sign-up notice links straight to the inbox the confirmation went to (#458).
// A work address may be on any of these, so it gets no link rather than a wrong one.
export function inboxFor(email: string): Inbox | null {
  const domain = email.split('@')[1]?.toLowerCase() ?? ''
  if (domain.split('.').length > 3) return null
  const provider = PROVIDERS.find((p) => p.domain.test(domain))
  if (!provider) return null
  const url = provider.name === 'Gmail' ? `${provider.url}?authuser=${encodeURIComponent(email)}` : provider.url
  return { name: provider.name, url }
}
