import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { DeviceMobileIcon, GoogleChromeLogoIcon, StarIcon } from '@phosphor-icons/react/dist/ssr'
import { Button, buttonVariants } from '@/components/ui/button'
import { Eyebrow } from '@/components/site/Eyebrow'
import { InstallCta } from '@/components/site/InstallCta'
import { SendToComputer } from '@/components/site/SendToComputer'
import { SiteFooter } from '@/components/site/SiteFooter'
import { SiteNav } from '@/components/site/SiteNav'
import { Faq } from '@/components/landing/Faq'
import { RealRecordings } from '@/components/landing/RealRecordings'
import { FAQ_ITEMS } from '@/components/landing/content'
import { SUPPORTED_SITES } from '@/lib/boards'
import { getLatestVersion } from '@/lib/changelog'
import { BASE, OG_IMAGE, STORE_RATING, jsonLdApp } from '@/lib/structured-data'
import { storeUrl } from '@/lib/utils'

// JSON-LD softwareVersion is the latest extension version, as on the homepage (#154).
export const revalidate = 3600

const PAGE_URL = `${BASE}/chrome-extension`
const TITLE = 'Resume Tailor Chrome Extension'
const DESCRIPTION = 'A free Chrome extension that tailors your resume to the job posting you have open, with an ATS score and a cover letter. See where it works and what it reads.'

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
    { '@type': 'ListItem', position: 2, name: 'Chrome extension', item: PAGE_URL },
  ],
}

const STEPS = [
  { title: 'Open the job posting', body: 'On LinkedIn, Indeed, a company’s careers page or any of the job sites below.' },
  { title: 'Click the Cover Me icon', body: 'Cover Me opens on top of the page. On a site it can’t read, you can paste the job description instead.' },
  { title: 'Click Tailor Resume to Job', body: 'Cover Me reads the posting and rewrites your resume in its words. Your job titles, employers and dates stay as they are, and any skill your resume doesn’t support is removed. Download it as a PDF or Word file.' },
  { title: 'Check your ATS match score', body: 'A score out of 100 for how well the tailored resume covers what the posting asks for, with every keyword you match and miss. An ATS (“applicant tracking system”) is the software many employers use to sort applications.' },
  { title: 'Click Generate Cover Letter', body: 'A cover letter for the same job, written from your resume. Edit it, copy it or download it as a PDF.' },
  { title: 'Answer the application’s questions', body: 'Right-click a question box on the application and choose “Cover Me: write an answer”. It types an answer from your resume and the posting into the box, for you to edit.' },
]

const READS = [
  {
    title: 'The page you’re on, when you click',
    body: 'Cover Me reads only the page you’re on, and only when you click Tailor Resume to Job or Generate Cover Letter, or choose “Cover Me: write an answer”. It doesn’t read your other tabs, your browsing history or your saved sign-ins (“cookies”).',
  },
  {
    title: 'Job postings other job sites show inside a company’s page',
    body: 'Many careers pages show their postings from Greenhouse, Lever, Workday, Ashby, BambooHR or Workable. Reading those, and reaching the AI that writes your documents, is why Chrome shows one warning when you install: “Read and change your data on a number of websites.” The only change Cover Me makes to a page is an answer you ask for, typed into the box you chose.',
  },
  {
    title: 'One item in your right-click menu',
    body: '“Cover Me: write an answer” shows only when you right-click a text box. Nothing happens until you choose it.',
  },
  {
    title: 'Your resume and settings, on this computer',
    body: 'They’re saved in Chrome on this computer, so you don’t upload your resume for every job. If you add your own AI key, it’s stored scrambled (“encrypted”).',
  },
  {
    title: 'Your Google account, only if you sign in with it',
    body: 'Chrome’s own sign-in window opens, and Cover Me receives the name, email address, profile picture and account ID Google shares. It reads nothing else from your Google account.',
  },
]

const QUESTIONS = [
  {
    q: 'How do I install the Cover Me extension?',
    a: 'On a computer, click Add to Chrome on this page. The Chrome Web Store opens: click Add to Chrome, then Add extension. To keep the icon in view, click the puzzle piece at the top right of Chrome and pin Cover Me. Then open Cover Me, upload your resume, and either create a free account or add your own Claude or OpenAI key.',
  },
  {
    q: 'Does it work on my phone?',
    a: 'No. Chrome on phones and tablets doesn’t run extensions, so Cover Me works in Chrome on a Windows, Mac, Linux or Chromebook computer. On a phone, Send this to my computer lets you send yourself the link to open later.',
  },
  {
    q: 'Does Cover Me fill in or submit my application?',
    a: 'No. It tailors your resume, writes the cover letter and drafts answers, and you attach, paste and submit them yourself. An answer is typed only into the box you right-clicked, where you can edit it or undo it with Ctrl+Z. Cover Me never submits a form.',
  },
  ...FAQ_ITEMS.filter((f) => ['Is Cover Me free to use?', 'Do I need an account to use Cover Me?'].includes(f.q)),
]

const LINK = 'font-medium text-brand-strong underline underline-offset-2 hover:text-brand-deep'

export default async function ChromeExtensionPage() {
  const version = await getLatestVersion()
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdApp(version)) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />
      <SiteNav />
      <main>
        <header className="container flex flex-col gap-6 pb-4 pt-20 max-md:pt-14">
          <Eyebrow>Chrome extension</Eyebrow>
          <h1 className="text-balance max-w-[760px] text-[clamp(34px,4.1vw,58px)] leading-[1.02] tracking-[-0.035em]">
            The resume tailor Chrome extension that works on the job posting
          </h1>
          <p className="max-w-[640px] text-[18px] leading-[1.55] text-ink-2 max-md:text-[16px]">
            Cover Me is a free Chrome extension. Open a job posting and click Tailor Resume to Job: it rewrites your resume for that job and
            scores the match. Click Generate Cover Letter for a letter to match. Together they take about 30 seconds. It also writes answers to
            the application&apos;s written questions.
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <Button asChild size="lg" className="[@media(pointer:coarse)]:hidden">
              <a href={storeUrl('chrome-extension')} target="_blank" rel="noreferrer">
                <GoogleChromeLogoIcon size={18} />
                Add to Chrome, it&apos;s free
              </a>
            </Button>
            <SendToComputer placement="chrome-extension" className={buttonVariants({ size: 'lg', className: '[@media(pointer:fine)]:hidden' })}>
              <DeviceMobileIcon size={18} aria-hidden />
              Send this to my computer
            </SendToComputer>
            <a href={storeUrl('chrome-extension-rating')} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[13px] text-subtle underline underline-offset-2">
              <StarIcon size={14} weight="fill" className="text-brand-strong" aria-hidden />
              {STORE_RATING.value.toFixed(1)} on the Chrome Web Store
            </a>
          </div>
        </header>

        <section aria-labelledby="on-a-posting" className="container py-16">
          <h2 id="on-a-posting" className="text-[clamp(28px,3.2vw,40px)] leading-[1.05]">What it does on a job posting</h2>
          <ol aria-label="On a job posting" className="mt-10 grid list-none gap-x-10 gap-y-8 md:grid-cols-2 lg:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex flex-col gap-2">
                <span className="font-mono text-[12px] text-brand-strong">{String(i + 1).padStart(2, '0')}</span>
                <h3 className="text-[18px] font-medium tracking-[-0.01em]">{s.title}</h3>
                <p className="text-[15px] leading-[1.6] text-ink-2">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <RealRecordings />

        <section aria-label="Where it works" className="container py-16">
          <h2 className="text-[clamp(28px,3.2vw,40px)] leading-[1.05]">Job sites it reads</h2>
          <p className="mt-4 max-w-[640px] text-[16px] leading-[1.6] text-ink-2">
            Cover Me reads the posting when you click on these sites, including postings a company&apos;s careers page shows from them. On any
            other site, paste the job description.
          </p>
          <ul className="mt-8 flex flex-wrap gap-3">
            {SUPPORTED_SITES.map(({ name, logo, href }) => {
              const chip = (
                <>
                  <Image src={logo} width={20} height={20} alt="" className="rounded-[5px] object-contain" />
                  {name}
                </>
              )
              const cls = 'inline-flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2 text-[15px] text-ink'
              return (
                <li key={name}>
                  {href ? <Link href={href} className={`${cls} transition-colors hover:border-brand hover:text-brand-strong`}>{chip}</Link> : <span className={cls}>{chip}</span>}
                </li>
              )
            })}
          </ul>
          <p className="mt-6 text-[15px]">
            <Link href="/for" className={LINK}>See every supported job site</Link>
          </p>
        </section>

        <section aria-label="What it can read" className="container py-16">
          <h2 className="text-[clamp(28px,3.2vw,40px)] leading-[1.05]">What it can read, in plain words</h2>
          <div className="mt-10 grid gap-5 md:grid-cols-2">
            {READS.map((r) => (
              <div key={r.title} className="soft-card flex flex-col gap-2 p-7">
                <h3 className="text-[17px] font-medium tracking-[-0.01em]">{r.title}</h3>
                <p className="text-[15px] leading-[1.6] text-ink-2">{r.body}</p>
              </div>
            ))}
          </div>
          <p className="mt-6 text-[15px] text-ink-2">
            Every permission the extension asks for, and exactly how each one is used, is in our{' '}
            <Link href="/privacy#permissions" className={LINK}>privacy policy</Link>.
          </p>
        </section>

        <div className="container py-10">
          <InstallCta heading="Install Cover Me free" placement="chrome-extension">
            <Link href="/#pricing" className="inline-flex items-center gap-2 rounded-[8px] border border-border px-5 py-2.5 text-[14px] font-semibold text-foreground transition-colors hover:bg-elevated">
              See plans
            </Link>
          </InstallCta>
        </div>

        <Faq items={QUESTIONS} heading="Questions about the extension" />
      </main>
      <SiteFooter />
    </>
  )
}
