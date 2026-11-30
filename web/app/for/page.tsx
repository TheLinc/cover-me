import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { Card, CardContent } from '@/components/ui/card'
import { SendToComputer } from '@/components/site/SendToComputer'
import { SiteFooter } from '@/components/site/SiteFooter'
import { SiteNav } from '@/components/site/SiteNav'
import { SUPPORTED_SITES } from '@/lib/boards'
import { PLAN_LIMITS as L } from '@/lib/limits'
import { BASE, OG_IMAGE } from '@/lib/structured-data'
import { cn, storeUrl } from '@/lib/utils'

const PAGE_URL = `${BASE}/for`
const TITLE = 'Job Sites Cover Me Works On'
const DESCRIPTION =
  'Cover Me reads job postings on LinkedIn, Indeed, Greenhouse, Lever, Workday, Ashby, BambooHR and Workable. On any other site, paste the job description.'

const INSTALL = 'inline-flex items-center gap-2 bg-brand-strong text-white font-semibold text-[14px] px-5 py-2.5 rounded-[8px] hover:bg-brand-deep transition-colors'

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: PAGE_URL },
  openGraph: { title: `${TITLE} | Cover Me`, description: DESCRIPTION, url: PAGE_URL, siteName: 'Cover Me', type: 'website', images: [OG_IMAGE] },
  twitter: { card: 'summary_large_image', title: `${TITLE} | Cover Me`, description: DESCRIPTION, images: [OG_IMAGE.url] },
}

const breadcrumbJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: BASE },
    { '@type': 'ListItem', position: 2, name: 'Supported job sites', item: PAGE_URL },
  ],
}

const names = SUPPORTED_SITES.map((s) => s.name)
const nameList = `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`

export default function SupportedSitesPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />
      <SiteNav />

      <main className="max-w-[900px] mx-auto px-8 py-20 max-md:px-5">
        <div className="mb-12 max-w-[680px]">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-2 mb-4">Supported job sites</p>
          <h1 className="text-[clamp(32px,5vw,52px)] text-foreground leading-[0.98] mb-5">Job sites Cover Me works on</h1>
          <p className="text-[17px] text-foreground leading-[1.7] mb-5 font-medium">
            Cover Me reads the job description when you click, on {nameList}. That includes postings that company careers pages embed from those
            systems. On any other site, paste the job description into Cover Me.
          </p>
          <p className="text-[15px] text-muted-foreground leading-[1.85]">
            LinkedIn and Indeed are job boards. The others are applicant tracking systems, the software behind many companies&apos; own careers pages,
            so a job on a company&apos;s site often runs on one of them.
          </p>
        </div>

        <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 mb-16">
          {SUPPORTED_SITES.map(({ name, logo, href }) => {
            const body = (
              <Card className={cn('h-full rounded-[16px] transition-colors', href && 'group-hover:border-brand')}>
                <CardContent className="flex items-center gap-4 p-6 max-sm:p-5">
                  <Image src={logo} width={32} height={32} alt="" className="rounded-[7px] object-contain" />
                  <div>
                    <h2 className={cn('text-[20px] text-ink', href && 'group-hover:text-brand-strong transition-colors')}>{name}</h2>
                    <p className="text-[14px] text-ink-2">{href ? `How Cover Me works on ${name}` : 'Reads postings when you click'}</p>
                  </div>
                </CardContent>
              </Card>
            )
            return (
              <li key={name}>
                {href ? (
                  <Link href={href} className="group block h-full rounded-[16px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    {body}
                  </Link>
                ) : body}
              </li>
            )
          })}
        </ul>

        <div className="soft-card p-10 text-center">
          <h2 className="text-[22px] text-foreground mb-3">Try it on your next application</h2>
          <p className="text-[15px] text-muted-foreground mb-6 max-w-[460px] mx-auto leading-[1.7]">
            Free forever with your own API key, or {L.free_starter} hosted generations to start, then {L.free_weekly} a week. No credit card required.
          </p>
          <div className="flex gap-3 justify-center flex-wrap">
            <a href={storeUrl('for-index')} target="_blank" rel="noreferrer" className={cn(INSTALL, '[@media(pointer:coarse)]:hidden')}>
              Install free · Chrome
            </a>
            <SendToComputer placement="for-index" className={cn(INSTALL, '[@media(pointer:fine)]:hidden')}>
              Send this to my computer
            </SendToComputer>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  )
}
