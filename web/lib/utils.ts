import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
export const month = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })

const STORE_EXTENSION_ID = 'bpbnopjgjbimdjjdolhkgimllbgamgpi'

export const CHROME_STORE_URL =
  `https://chromewebstore.google.com/detail/cover-me-ai-resume-tailor/${STORE_EXTENSION_ID}`

// A local unpacked build has its own ID, so it's set in .env.localdb (#463).
export const EXTENSION_ID = process.env.NEXT_PUBLIC_EXTENSION_ID || STORE_EXTENSION_ID

// The store dashboard splits views by these tags; campaign names the placement (#280).
export function storeUrl(campaign: string): string {
  return `${CHROME_STORE_URL}?${new URLSearchParams({ utm_source: 'cover-me.dev', utm_medium: 'site', utm_campaign: campaign })}`
}

// The listing's reviews tab, tagged apart from installs (#543).
export function reviewUrl(campaign: string): string {
  return `${CHROME_STORE_URL}/reviews?${new URLSearchParams({ utm_source: 'cover-me.dev', utm_medium: 'rating-ask', utm_campaign: campaign })}`
}
