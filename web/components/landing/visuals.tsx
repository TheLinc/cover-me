import type { CSSProperties, ReactNode } from 'react'
import { cn } from '@/lib/utils'

// A role most job seekers recognise, not a tech job. https://github.com/TheLinc/cover-me/commit/c2aba19f
export const EXAMPLE = {
  company: 'Harbor & Pine',
  role: 'Marketing Manager',
  place: 'Denver, CO',
  keywords: ['SEO', 'Campaign strategy', 'Google Analytics', 'Budget management', 'Team leadership', 'HubSpot'],
  gaps: ['HubSpot'],
  matchedLines: ['SEO, Campaign strategy, Google Analytics', 'Budget management, Team leadership'],
  candidate: 'Alex Rivera',
  mustHave: ['SEO', 'Campaign strategy', 'Google Analytics', 'Budget management', 'HubSpot'],
  niceToHave: ['Team leadership', 'A/B testing', 'Copywriting'],
  posting: [
    ["You'll own our ", { k: 'Campaign strategy', text: 'campaign strategy' }, ' across email and social, manage a $1.2M ', { k: 'Budget management', text: 'budget' }, ' and report results in ', { k: 'Google Analytics' }, '.'],
    ['You bring strong ', { k: 'SEO' }, ' skills, hands-on ', { k: 'HubSpot' }, ' experience and a record of ', { k: 'Team leadership', text: 'team leadership' }, '. ', { k: 'A/B testing' }, ' and ', { k: 'Copywriting', text: 'copywriting' }, ' are a plus.'],
  ] as PostingLine[],
  // Rewrites keep the facts and only borrow the posting's words, as the product does. https://github.com/TheLinc/cover-me/commit/c2aba19f
  bullets: [
    { before: 'Handled social media and email marketing that grew leads 38%', after: ['Owned ', 'campaign strategy', ' for email and social, growing qualified leads 38%'] },
    { before: 'Managed $1.2M in paid media spend across four channels', after: ['Owned a $1.2M paid media ', 'budget', ' across four channels'] },
    { before: 'Wrote blog posts that grew organic traffic 64%', after: ['Grew organic traffic 64% with an ', 'SEO', ' content program'] },
  ] as { before: string; after: [string, string, string] }[],
  skillsBefore: 'Analytics, copy, testing, managed a team of 4',
  skillsAfter: ['Google Analytics', 'A/B testing', 'Copywriting', 'Team leadership'],
  letterOpening:
    'Your posting asks for someone who can grow demand without growing the budget. At Brightline I grew qualified leads 38% on a flat spend…',
  letter: [
    'Your posting asks for someone who can grow demand without growing the budget. At Brightline I grew qualified leads 38% on a flat spend by rebuilding our campaign strategy around email and social.',
    'I also own a $1.2M paid media budget across four channels, and the SEO program I started lifted organic traffic 64%.',
  ],
  // No before score anywhere: the product only scores the tailored resume. https://github.com/TheLinc/cover-me/commit/c2aba19f
  score: 86,
}

export type PostingLine = (string | { k: string; text?: string })[]

// Must match scoreFromMatch in backend/supabase/functions/tailor. https://github.com/TheLinc/cover-me/commit/645b50e3
export const TIERS = [
  { label: 'Must-have', points: 70, keywords: EXAMPLE.mustHave },
  { label: 'Nice to have', points: 30, keywords: EXAMPLE.niceToHave },
]
export const CELLS = TIERS.flatMap((t) =>
  t.keywords.map((k) => ({ k, pts: t.points / t.keywords.length, gap: EXAMPLE.gaps.includes(k) })),
)
export const SCORE = Math.round(CELLS.reduce((sum, c) => sum + (c.gap ? 0 : c.pts), 0))

export function Line({ w, className }: { w: string; className?: string }) {
  return <div className={cn('h-[7px] rounded-full bg-[#EFEDEA]', className)} style={{ width: w }} />
}

export function Label({ children }: { children: ReactNode }) {
  return <div className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-subtle">{children}</div>
}

export function Hl({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('rounded bg-brand-tint px-1 text-brand-ink', className)}>{children}</span>
}

export function ResumeDoc({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <div style={style} className={cn('flex flex-col gap-2.5 rounded-[16px] bg-white p-6 shadow-[0_24px_60px_-24px_rgba(30,27,75,0.35)]', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label>Your resume</Label>
        <span className="whitespace-nowrap rounded-full bg-brand-tint px-2.5 py-1 text-[11px] text-brand-ink">Tailored for {EXAMPLE.company}</span>
      </div>
      <div className="text-[16px] font-semibold text-ink">{EXAMPLE.candidate}</div>
      <Line w="55%" />
      <div className="mt-2 text-[11px] font-semibold text-ink-2">Experience</div>
      {EXAMPLE.bullets.map(({ after: [a, k, b] }) => (
        <p key={k} className="text-[12px] leading-[1.55] text-body">{a}<Hl>{k}</Hl>{b}</p>
      ))}
      <div className="mt-1 flex flex-col gap-2">
        <Line w="92%" />
        <Line w="76%" />
      </div>
    </div>
  )
}

export function LetterDoc({ className }: { className?: string }) {
  return (
    <div className={cn('flex flex-col gap-2.5 rounded-[16px] bg-white p-6 shadow-[0_24px_60px_-24px_rgba(30,27,75,0.35)]', className)}>
      <Label>Cover letter</Label>
      <div className="text-[13px] font-semibold text-ink">Dear {EXAMPLE.company} team,</div>
      <p className="text-[12px] leading-[1.6] text-body">
        {EXAMPLE.letterOpening}
      </p>
      <div className="flex flex-col gap-2">
        <Line w="96%" />
        <Line w="88%" />
        <Line w="70%" />
      </div>
    </div>
  )
}

// The page clips, not the frame, so the toolbar click burst can spill past the edge. https://github.com/TheLinc/cover-me/commit/c2aba19f
export function BrowserFrame({
  url,
  toolbar,
  side,
  children,
  className,
}: {
  url: string
  toolbar?: ReactNode
  side?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col rounded-[16px] bg-white shadow-[0_20px_50px_-24px_rgba(30,27,75,0.25)]', className)}>
      <div className="relative z-20 flex h-9 items-center gap-1.5 rounded-t-[16px] bg-[#F2F0ED] px-3.5">
        <span className="size-2.5 rounded-full bg-[#E0DCD7]" />
        <span className="size-2.5 rounded-full bg-[#E0DCD7]" />
        <span className="size-2.5 rounded-full bg-[#E0DCD7]" />
        <div className="ml-3 flex h-5 flex-1 items-center truncate rounded-full bg-white px-2.5 text-[11px] text-subtle">{url}</div>
        {toolbar}
      </div>
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-b-[16px]">
        {children}
        {side && <div className="absolute inset-y-0 right-0 z-10 flex">{side}</div>}
      </div>
    </div>
  )
}
