import { webSignInToken } from '../lib/auth'
import { WEB_URL } from '../lib/config'

const WEB_ORIGIN = new URL(WEB_URL).origin
const TOKEN_LIFETIME_MS = 60_000

// Kept in the worker's memory only: the token never reaches a URL or storage (#463).
let pending: { token: string; tabId: Promise<number | undefined>; expires: number } | null = null

export async function openWebsite(path: string): Promise<void> {
  const token = await webSignInToken()
  const tab = chrome.tabs.create({ url: token ? `${WEB_URL}/auth/extension?next=${encodeURIComponent(path)}` : `${WEB_URL}${path}` })
  const mine = token ? { token, tabId: tab.then((t) => t.id, () => undefined), expires: Date.now() + TOKEN_LIFETIME_MS } : null
  pending = mine
  await tab.catch((err) => {
    if (pending === mine) pending = null
    throw err
  })
}

export async function takeWebSignIn(sender: chrome.runtime.MessageSender): Promise<string | null> {
  const p = pending
  if (!p || sender.origin !== WEB_ORIGIN || sender.tab?.id === undefined) return null
  if (Date.now() > p.expires) {
    pending = null
    return null
  }
  if ((await p.tabId) !== sender.tab.id || pending !== p) return null
  pending = null
  return p.token
}
