export interface Notice {
  id: string
  label: string
  text: string
  href: string
  until: string
}

export const NOTICES: Notice[] = [
  {
    id: 'posting-saved',
    label: 'Privacy policy update',
    text: 'we now save the job description to your account when you make a letter or resume',
    href: '/privacy#data-collected',
    until: '2027-01-28',
  },
]

export const closedCookie = (id: string) => `cm-notice-closed-${id}`

export function openNotice(notices: Notice[], now: Date, isClosed: (id: string) => boolean): Notice | null {
  return notices.findLast((n) => now < new Date(n.until) && !isClosed(n.id)) ?? null
}
