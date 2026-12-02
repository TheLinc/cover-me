import { urlCore } from './ai/resume-parse'
import { getResume } from './storage'
import type { ResumeData } from '../types'

export const LINK_SLOTS = ['linkedin', 'url1', 'url2'] as const
export type LinkSlot = (typeof LINK_SLOTS)[number]
export type ProfileLinks = Record<LinkSlot, string>
export const LINK_LABELS: ProfileLinks = { linkedin: 'LinkedIn', url1: 'URL #1', url2: 'URL #2' }

const HEADER_CHARS = 800
const URL_LIKE = /(?:https?:\/\/|www\.)[^\s,;|()<>"•·—–…]+|(?<![@\w.-])[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}(?:\/[^\s,;|()<>"•·—–…]*|(?![\w@-]|\.\w))/gi
// Tech names like "Node.js/Express", "socket.io" or "ASP.NET/MVC" and employers like
// "Amazon.com" sit in the resume's top lines, so a link without www or a scheme needs a
// lowercase personal-site ending, and one with no path an all-lowercase name (#473, #474).
const SITE_ENDING = /(?:\.(?:com|ca|co|uk|us|au|nz|ie|de|fr|dev|me|net|org|app|site|page|blog|info|online|design|art|studio|xyz)|\.github\.io)$/
const LINKEDIN = /^(?:https?:\/\/)?(?:[a-z0-9-]+\.)*linkedin\.com(?:\/|$)/i
// A two-column PDF can put its contact sidebar after the first section, so a LinkedIn
// profile is found anywhere; a referee's could be offered, which Settings can fix (#236, #473).
const LINKEDIN_PROFILE = /(?<![\w.-])(?:https?:\/\/)?(?:[a-z0-9-]+\.)*linkedin\.com\/in\/[^\s,;|()<>"•·—–…]+/i

function looksLikeLink(link: string): boolean {
  if (/^(?:https?:\/\/|www\.)/i.test(link) || LINKEDIN.test(link)) return true
  const [host, ...path] = link.split('/')
  return SITE_ENDING.test(host!) && (path.length > 0 || host === host!.toLowerCase())
}

export function linksInText(text: string): string[] {
  const found = new Map<string, string>()
  for (const match of text.matchAll(URL_LIKE)) {
    if (match.index >= HEADER_CHARS) break
    const link = match[0].replace(/[.)\]]+$/, '')
    if (!looksLikeLink(link)) continue
    const core = urlCore(link)
    const seen = found.get(core)
    if (!seen || (!/^https?:/i.test(seen) && /^https?:/i.test(link))) found.set(core, link)
  }
  const links = [...found.values()]
  const profile = links.some((l) => LINKEDIN.test(l)) ? undefined : text.match(LINKEDIN_PROFILE)?.[0]
  return profile ? [...links, profile.replace(/[.)\]]+$/, '')] : links
}

export function resumeLinks(resume: ResumeData | null): string[] {
  if (!resume) return []
  // A parse's empty list means its contact lines have no links: a URL up top is a project's (#236, #474).
  return Array.isArray(resume.parsed?.links) ? resume.parsed.links : linksInText(resume.text ?? '')
}

export function slotsFromLinks(links: string[]): ProfileLinks {
  const urls = links.filter((l) => !LINKEDIN.test(l))
  return { linkedin: links.find((l) => LINKEDIN.test(l)) ?? '', url1: urls[0] ?? '', url2: urls[1] ?? '' }
}

async function savedLinks(): Promise<Partial<ProfileLinks>> {
  const { profileLinks } = await chrome.storage.local.get('profileLinks')
  return profileLinks && typeof profileLinks === 'object' && !Array.isArray(profileLinks) ? profileLinks as Partial<ProfileLinks> : {}
}

export async function getProfileLinks(): Promise<{ links: ProfileLinks; edited: boolean }> {
  const saved = await savedLinks()
  const fromResume = slotsFromLinks(resumeLinks(await getResume()))
  const links = Object.fromEntries(LINK_SLOTS.map((s) => [s, saved[s] ?? fromResume[s]])) as ProfileLinks
  return { links, edited: LINK_SLOTS.some((s) => typeof saved[s] === 'string') }
}

export async function saveProfileLink(slot: LinkSlot, value: string): Promise<void> {
  await chrome.storage.local.set({ profileLinks: { ...(await savedLinks()), [slot]: value.trim() } })
}

export async function resetProfileLinks(): Promise<void> {
  await chrome.storage.local.remove('profileLinks')
}
