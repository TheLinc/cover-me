import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { Card, CardContent } from '@/components/ui/card'
import { InstallCta } from '@/components/site/InstallCta'
import { SiteFooter } from '@/components/site/SiteFooter'
import { SiteNav } from '@/components/site/SiteNav'
import { SUPPORTED_SITES } from '@/lib/boards'
import { BASE, OG_IMAGE } from '@/lib/structured-data'

const PAGE_URL = `${BASE}/for`
const TITLE = 'Job Sites Cover Me Works On'
const names = SUPPORTED_SITES.map((s) => s.name)
const nameList = `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
const HOSTS = [
  ['greenhouse.io', 'Greenhouse'],
  ['lever.co', 'Lever'],
  ['myworkdayjobs.com', 'Workday'],
  ['ashbyhq.com', 'Ashby'],
  ['bamboohr.com', 'BambooHR'],
  ['workable.com', 'Workable'],
]
const DESCRIPTION = `Cover Me reads job postings on ${names.slice(0, 5).join(', ')} and ${names.length - 5} more job sites. On any other site, paste the job description.`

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
            The Cover Me <Link href="/chrome-extension" className="text-brand-strong underline underline-offset-2 hover:text-brand-deep">resume tailor Chrome extension</Link>{' '}
            reads the job description when you click, on {nameList}. That includes postings that company careers pages embed from
            Greenhouse, Lever, Workday, Ashby, BambooHR and Workable. On any other site, paste the job description into Cover Me.
          </p>
          <p className="text-[15px] text-muted-foreground leading-[1.85]">
            LinkedIn and Indeed are job boards, and Terminal lists remote engineering jobs. The others are applicant tracking systems, the software behind many companies&apos; own careers pages,
            so a job on a company&apos;s site often runs on one of them.
          </p>
        </div>

        <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 mb-16">
          {SUPPORTED_SITES.map(({ name, logo, href }) => {
            const body = (
              <Card className="h-full rounded-[16px] transition-colors group-hover:border-brand">
                <CardContent className="flex items-center gap-4 p-6 max-sm:p-5">
                  <Image src={logo} width={32} height={32} alt="" className="rounded-[7px] object-contain" />
                  <div>
                    <h2 className="text-[20px] text-ink transition-colors group-hover:text-brand-strong">{name}</h2>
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

        <section className="mb-16 max-w-[680px]">
          <h2 className="mb-4 text-[26px] text-ink">Which system is my job on?</h2>
          <p className="mb-4 text-[15px] leading-[1.85] text-muted-foreground">
            Look at the address of the page where you apply. If the job runs on an applicant tracking system, the address usually names it:
          </p>
          <ul className="mb-4 space-y-1.5 text-[15px] leading-[1.7] text-ink-2">
            {HOSTS.map(([host, name]) => (
              <li key={host}>
                <code className="font-mono text-[13.5px] text-ink">{host}</code> is {name}
              </li>
            ))}
          </ul>
          <p className="text-[15px] leading-[1.85] text-muted-foreground">
            A company&apos;s own careers page can show a posting from one of these inside its page, and Cover Me reads those too. If the address names none of
            them and the site isn&apos;t listed above, copy the job description and paste it into Cover Me. It works from the description text, so the
            tailored resume, ATS score and cover letter come out the same way.
          </p>
        </section>

        <InstallCta heading="Try it on your next application" placement="for-index" />
      </main>

      <SiteFooter />
    </div>
  )
}
