'use client'

import { useEffect, useRef, useState } from 'react'
import { GoogleChromeLogoIcon } from '@phosphor-icons/react'
import { TailorScene, type TailorExample } from '@/components/landing/TailorScene'
import { EXAMPLE } from '@/components/landing/visuals'
import { Button } from '@/components/ui/button'
import { cn, storeUrl } from '@/lib/utils'

const [SOCIAL, BUDGET, BLOG] = EXAMPLE.bullets.map((b) => b.before)

// Every job rewrites the same three facts: the demo must not add experience, because the product never does (#610).
const JOBS: (TailorExample & { label: string })[] = [
  {
    label: 'Communications',
    company: 'Larkfield Health',
    role: 'Communications Manager',
    place: 'Chicago, IL',
    posting: [["You'll lead ", { k: 'multi-channel communications' }, ', keep ', { k: 'budget oversight' }, ' of our media spend and publish ', { k: 'editorial content' }, ' people read. You bring hands-on ', { k: 'Media relations', text: 'media relations' }]],
    bullets: [
      { before: SOCIAL, after: ['Led ', 'multi-channel communications', ' in email and social that grew leads 38%'] },
      { before: BUDGET, after: ['Held ', 'budget oversight', ' for $1.2M in paid media across four channels'] },
      { before: BLOG, after: ['Published ', 'editorial content', ' that grew organic traffic 64%'] },
    ],
    gaps: ['Media relations'],
    score: 83,
  },
  {
    label: 'Programs',
    company: 'Cedar Row',
    role: 'Program Manager',
    place: 'Austin, TX',
    posting: [["You'll run ", { k: 'cross-channel programs' }, ' from plan to launch, own a ', { k: 'program budget' }, ' and deliver ', { k: 'measurable results' }, '. Nice to have: ', { k: 'Salesforce' }]],
    bullets: [
      { before: SOCIAL, after: ['Ran ', 'cross-channel programs', ' in email and social that grew leads 38%'] },
      { before: BUDGET, after: ['Managed a $1.2M ', 'program budget', ' for paid media across four channels'] },
      { before: BLOG, after: ['Delivered ', 'measurable results', ' with blog posts: organic traffic up 64%'] },
    ],
    gaps: ['Salesforce'],
    score: 70,
  },
  { ...EXAMPLE, label: 'Marketing' },
]

export function JobDemo({ store }: { store?: string }) {
  const [picked, setPicked] = useState(0)
  const [seen, setSeen] = useState(false)
  const stage = useRef<HTMLDivElement>(null)
  const job = JOBS[picked]

  useEffect(() => {
    const seer = new IntersectionObserver(([entry]) => entry.isIntersecting && setSeen(true), { threshold: 0.35 })
    seer.observe(stage.current!)
    return () => seer.disconnect()
  }, [])

  return (
    <section aria-labelledby="job-demo" className="[container-type:inline-size]">
      <div className="grid grid-cols-1 items-center gap-x-12 gap-y-7 px-5 py-9 sm:px-8 [@container_(min-width:840px)]:grid-cols-[minmax(0,1fr)_minmax(0,440px)] [@container_(min-width:840px)]:px-12 [@container_(min-width:840px)]:py-12">
        <div className="flex flex-col items-start gap-5">
          <h2 id="job-demo" className="text-balance text-[clamp(28px,3.6vw,44px)] leading-[1.05] tracking-[-0.035em] text-on-night">
            Pick a job. Watch the resume change.
          </h2>
          <p className="max-w-[44ch] text-[16px] leading-[1.55] text-on-night-2">
            Cover Me puts the posting&apos;s words into your resume and scores the match. It never adds experience you don&apos;t have.
          </p>
          <div role="group" aria-label="Example jobs" className="flex flex-wrap gap-2 max-sm:gap-1.5">
            {JOBS.map(({ label }, i) => (
              <button
                key={label}
                type="button"
                aria-pressed={i === picked}
                onClick={() => { setPicked(i); setSeen(true); stage.current?.scrollIntoView({ block: 'nearest' }) }}
                className={cn(
                  'h-11 rounded-full border px-4 text-[14px] font-medium max-sm:px-3 max-sm:text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ext-soft focus-visible:ring-offset-2 focus-visible:ring-offset-night',
                  i === picked ? 'border-white bg-white text-ink' : 'border-ext-border bg-night-2 text-on-night hover:border-ext-border-hover',
                )}
              >
                {label}
              </button>
            ))}
          </div>
          {store && (
            <div className="mt-2 flex flex-col items-start gap-3 [@media(pointer:coarse)]:hidden">
              <Button asChild size="lg">
                <a href={storeUrl(store)} target="_blank" rel="noreferrer">
                  <GoogleChromeLogoIcon size={18} aria-hidden />
                  Add to Chrome, it&apos;s free
                </a>
              </Button>
              <p className="text-[14px] text-on-night-2">Already added it? Open a job posting and click the Cover Me icon.</p>
            </div>
          )}
        </div>
        <div ref={stage} className={cn('mx-auto w-full max-w-[440px] scroll-mb-4 scroll-mt-20', !seen && '[&_*]:![animation-play-state:paused]')}>
          <p role="status" className="sr-only">
            The example resume, tailored for {job.role} at {job.company}: match score {job.score}, with {job.gaps.join(', ')} missing.
          </p>
          <TailorScene key={picked} job={job} />
          <p className="mt-8 text-center text-[12.5px] text-on-night-2">Made-up jobs and resume, shown sped up.</p>
        </div>
      </div>
    </section>
  )
}
