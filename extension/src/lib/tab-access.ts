export const ALL_SITES = ['https://*/*', 'http://*/*']

export type TabAccess = 'read' | 'ask' | 'not_web'

// Chrome hides a tab's address until Cover Me may read that site (activeTab
// from an icon click, a granted site, or all sites), so a hidden address is
// the sign that access is missing (#522).
export async function tabAccess(tabId: number): Promise<TabAccess> {
  const tab = await chrome.tabs.get(tabId).catch(() => null)
  if (!tab) return 'not_web'
  if (tab.url) return /^https?:/.test(tab.url) ? 'read' : 'not_web'
  if (await chrome.permissions.contains({ origins: ALL_SITES })) return 'not_web'
  // Chrome hides the new tab page's address too; only its refusal to inject says
  // which it is ("Cannot access a chrome:// URL") (#522).
  const refused = await chrome.scripting.executeScript({ target: { tabId }, func: () => 0 }).then(() => '', (err: Error) => err.message)
  if (!refused) return 'read'
  return /Cannot access a .*:\/\/ URL|cannot be scripted/i.test(refused) ? 'not_web' : 'ask'
}
