import { ensureValidSession } from '../lib/auth'
import { WEB_URL } from '../lib/config'
import { uploadDesignIfPro } from '../lib/design'
import { clearSavedLogin, getMode, getResume, saveResume, saveWhatsNew, settlePrivacyNews } from '../lib/storage'
import { clearPendingUpdate } from '../lib/update'

export const WELCOME_PATH = 'src/welcome/index.html'

export async function handleInstalled(details: { reason: string; previousVersion?: string }): Promise<void> {
  await clearSavedLogin()
  // The policy promises users who agreed to the old one a notice of the usage counts this build adds (#462).
  if (details.reason === 'install' || details.reason === 'update') await settlePrivacyNews(details.reason)
  if (details.reason === 'update') await clearPendingUpdate()
  // Only people who knew the popup are told it moved to the side panel (#522).
  if (details.reason === 'update' && /^1\.(?:\d|1[0-4])\./.test(details.previousVersion ?? '')) await chrome.storage.local.set({ sidePanelNews: 'pending' })
  if (details.reason === 'install') {
    await chrome.tabs.create({ url: chrome.runtime.getURL(WELCOME_PATH) })
  }
  // Patches don't light "What's new": most releases are patches, and a dot on
  // each would be ignored (#146).
  const version = chrome.runtime.getManifest().version
  const majorMinor = (v: string) => v.split('.').slice(0, 2).join('.')
  if (details.reason === 'update' && details.previousVersion && majorMinor(details.previousVersion) !== majorMinor(version)) {
    await saveWhatsNew(version)
  }
  // Builds before 1.3.0 parsed only the first 6,000 characters of the resume,
  // so a longer one lost its later sections in every tailored resume (#31).
  if (details.reason === 'update' && /^1\.[0-2]\./.test(details.previousVersion ?? '')) {
    const resume = await getResume()
    if (resume?.parsed && resume.text.length > 6000) {
      const { parsed: _truncated, ...rest } = resume
      await saveResume(rest)
    }
  }
  if (details.reason === 'update') await sendSkippedDesign()
}

// Builds up to 1.7.0 skipped sending a Pro account's Word file when the
// extension's copy of the plan was out of date (#181), so the dashboard
// couldn't download resumes in the user's design. Sent on update, with the
// plan checked with the server. Remove once those builds are gone (#187).
async function sendSkippedDesign(): Promise<void> {
  try {
    if ((await getMode()) !== 'hosted') return
    const session = await ensureValidSession()
    if (session) await uploadDesignIfPro(session, true)
  } catch { /* a failed send waits for the next tailor in the design, not a retry here (#181) */ }
}

// Nothing that identifies the user beyond the account id goes in the uninstall survey's URL (#106).
export function uninstallUrl(version: string, userId?: string): string {
  const params = new URLSearchParams({ v: version })
  if (userId) params.set('u', userId)
  return `${WEB_URL}/uninstalled?${params}`
}
