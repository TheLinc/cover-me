export const PRIVACY_EFFECTIVE = '2026-12-07'
export const TERMS_EFFECTIVE = '2026-11-06'

export const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
