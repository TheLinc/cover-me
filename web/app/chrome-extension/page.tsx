import type { Metadata } from 'next'
import Link from 'next/link'
import { GoogleChromeLogoIcon, StarIcon } from '@phosphor-icons/react/dist/ssr'
import { Button, buttonVariants } from '@/components/ui/button'
import { Eyebrow } from '@/components/site/Eyebrow'
import { InstallCta } from '@/components/site/InstallCta'
import { PhoneSignUp } from '@/components/site/SendToComputer'
import { SiteFooter } from '@/components/site/SiteFooter'
import { SiteNav } from '@/components/site/SiteNav'
import { Board } from '@/components/landing/BoardsStrip'
import { Faq } from '@/components/landing/Faq'
import { RealRecordings } from '@/components/landing/RealRecordings'
import { FAQ_ITEMS } from '@/components/landing/content'
import { SUPPORTED_SITES } from '@/lib/boards'
import { getLatestVersion } from '@/lib/changelog'
import { PLAN_LIMITS as L } from '@/lib/limits'
import { BASE, CHROME_EXTENSION_PAGE_UPDATED as UPDATED, OG_IMAGE, STORE_RATING, jsonLdApp } from '@/lib/structured-data'
import { longDate, storeUrl } from '@/lib/utils'

// JSON-LD softwareVersion is the latest extension version; revalidating hourly picks up a release without a deploy (#154).
export const revalidate = 3600

const PAGE_URL = `${BASE}/chrome-extension`
const TITLE = 'Resume Tailor Chrome Extension'
const DESCRIPTION = 'Tailor your resume to the job posting you have open in Chrome, with an ATS match score, a matching cover letter and application answers. Free plan to start.'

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
  { title: 'Click the Cover Me icon', body: 'Cover Me opens in a panel beside the page and shows the job it found. Each tab gets its own panel, so you can tailor for several jobs at once. On a site it can’t read, you can paste the job description instead.' },
  { title: 'Click Tailor Resume to Job', body: 'Cover Me reads the posting and rewrites your resume in its words. Your job titles, employers and dates stay as they are, and any skill your resume doesn’t support is removed. Download it as a PDF or Word file.' },
  { title: 'Check your ATS match score', body: 'A score out of 100 for how well the tailored resume covers what the posting asks for, and the keywords you’re missing. An ATS (“applicant tracking system”) is the software many employers use to sort applications.' },
  { title: 'Click Generate Cover Letter', body: 'A cover letter for the same job, written from your resume. Edit it, copy it or download it as a PDF.' },
  { title: 'Answer the application’s questions', body: 'Right-click a question box on the application and choose Cover Me’s “write an answer”. It types an answer from your resume and the posting into the box, for you to edit.' },
]

const FACTS = [
  { term: 'Free plan', detail: `${L.free_starter} tailored resumes or cover letters to start, then ${L.free_weekly} a week. No credit card.` },
  { term: 'Job sites it reads', detail: `${SUPPORTED_SITES.map((s) => s.name).join(', ')}. On any other site, paste the job description.` },
  { term: 'What you get', detail: 'A tailored resume as a PDF or Word file, an ATS match score out of 100, a cover letter, and answers to application questions.' },
  { term: 'What stays the same', detail: 'Your job titles, employers and dates. It never submits an application for you.' },
]

const READS = [
  {
    title: 'The page you’re on, when you click',
    body: 'Cover Me reads only the page you’re on (and, on a Lever application page, the posting it belongs to), and only after you click the Cover Me icon or choose to write an answer from your right-click menu. It reads the posting on your device to show it, and sends nothing to Cover Me until you click Generate or Tailor Resume, or ask for an answer. Then, if you agree to it, a copy of that page goes to Cover Me’s server to read the posting, and the server deletes it once it’s read. The copy can include parts not on screen, like your name if you’re signed in to the site. It doesn’t read your other tabs, your browsing history or your saved sign-ins (“cookies”).',
  },
  {
    title: 'Job postings other job sites show inside a company’s page',
    body: 'Many careers pages show their postings from Greenhouse, Lever, Workday, Ashby, BambooHR or Workable. Reading those, and reaching Cover Me’s server and the AI that writes your documents, is why Chrome shows one warning when you install: “Read and change your data on a number of websites.” Cover Me types the text you ask for into the box you chose, with a small Cover Me box beside it that you can close. The only other change it makes is on a Lever application page, which leaves out the job description: Cover Me gets the posting from Lever and adds a hidden copy to the page.',
  },
  {
    title: 'Cover Me in your right-click menu',
    body: 'Cover Me’s option to write an answer shows only when you right-click a text box. Nothing happens until you choose it.',
  },
  {
    title: 'Your resume and settings, on this computer',
    body: 'They’re saved in Chrome on this computer, so you don’t upload your resume for every job. If you add your own key from Claude or OpenAI (an “API key”, the code that lets Cover Me use your account with them), it’s stored scrambled (“encrypted”). With a Cover Me account, your resume is also stored on Cover Me’s server, encrypted.',
  },
  {
    title: 'Your Google account, only if you sign in with it',
    body: 'Chrome’s own sign-in window opens, and Cover Me receives the name, email address, profile picture and account ID Google shares. It reads nothing else from your Google account.',
  },
]

const QUESTIONS = [
  {
    q: 'What is the best Chrome extension to tailor a resume to a job posting?',
    a: 'It depends on what else you need. Cover Me is built for tailoring: it rewrites your resume for the posting you have open, scores the match and writes the cover letter. If you mainly want forms filled in, use an autofill extension such as Simplify Copilot alongside it. Our guide to the best Chrome extensions for job applications compares nine of them.',
  },
  {
    q: 'How do I install the Cover Me extension?',
    a: 'On a computer, click Add to Chrome on this page. The Chrome Web Store opens: click Add to Chrome, then Add extension. To keep the icon in view, click the puzzle piece at the top right of Chrome and pin Cover Me. Then open Cover Me, upload your resume, and either create a free account or add your own Claude or OpenAI key.',
  },
  {
    q: 'Does it work on my phone?',
    a: 'No. Chrome on phones and tablets doesn’t run extensions, so Cover Me works in Chrome on a Windows, Mac, Linux or Chromebook computer. On a phone, create a free account and we’ll email you the link to install it on your computer.',
  },
  {
    q: 'Does Cover Me fill in or submit my application?',
    a: 'It never submits it, and it fills in only the box you ask it to. It tailors your resume, writes the cover letter and drafts answers, and you attach, paste and submit them yourself. An answer is typed only into the box you right-clicked, where you can edit it or undo it. Cover Me never submits a form.',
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
            Cover Me: the resume tailor Chrome extension
          </h1>
          <p className="max-w-[640px] text-[18px] leading-[1.55] text-ink-2 max-md:text-[16px]">
            Cover Me is a Chrome extension that tailors your resume to the job posting you have open and writes a matching cover letter. It
            takes about 30 seconds, and a check removes any skill your resume doesn&apos;t support.
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <Button asChild size="lg" className="[@media(pointer:coarse)]:hidden">
              <a href={storeUrl('chrome-extension-hero')} target="_blank" rel="noreferrer">
                <GoogleChromeLogoIcon size={18} />
                Add to Chrome, it&apos;s free
              </a>
            </Button>
            <PhoneSignUp placement="chrome-extension-hero" className={buttonVariants({ size: 'lg', className: '[@media(pointer:fine)]:hidden' })}>
              Create a free account
            </PhoneSignUp>
            <a href={storeUrl('chrome-extension-rating')} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[13px] text-subtle underline underline-offset-2">
              <StarIcon size={14} weight="fill" className="text-brand-strong" aria-hidden />
              {STORE_RATING.value.toFixed(1)} on the Chrome Web Store
            </a>
          </div>
          <dl className="grid max-w-[860px] gap-x-10 gap-y-5 border-y border-line py-6 sm:grid-cols-2">
            {FACTS.map((f) => (
              <div key={f.term} className="flex flex-col gap-1">
                <dt className="text-[14px] font-medium">{f.term}</dt>
                <dd className="text-[15px] leading-[1.55] text-ink-2">{f.detail}</dd>
              </div>
            ))}
          </dl>
          <p className="max-w-[640px] text-[16px] leading-[1.6] text-ink-2">
            It&apos;s built for experienced job seekers who already have a resume and send a lot of applications, often months into a search, in
            roles like marketing, operations, project coordination, finance, HR and sales, or as an executive assistant.
          </p>
          <p className="font-mono text-[12px] text-subtle">
            <time dateTime={UPDATED}>Updated {longDate(UPDATED)}</time>
            {version && ` · Extension version ${version}`}
          </p>
        </header>

        <section aria-labelledby="on-a-posting" className="container py-16">
          <h2 id="on-a-posting" className="text-[clamp(28px,3.2vw,40px)] leading-[1.05]">What does the extension do on a job posting?</h2>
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

        <section aria-labelledby="vs-chatgpt" className="container py-16">
          <h2 id="vs-chatgpt" className="text-[clamp(28px,3.2vw,40px)] leading-[1.05]">Why not just paste it into ChatGPT?</h2>
          <div className="mt-6 flex max-w-[680px] flex-col gap-4 text-[16px] leading-[1.6] text-ink-2">
            <p>
              ChatGPT can write a good cover letter if you give it the job description, your resume and a careful prompt, and repeat that for
              every application. Cover Me does that work for you:
            </p>
            <ul className="flex list-disc flex-col gap-2 pl-5">
              <li>It reads the posting when you click, so there&apos;s nothing to copy and paste, and it uses the resume you uploaded once.</li>
              <li>It keeps your job titles, employers and dates as they are.</li>
              <li>
                It removes any skill or claim your original resume doesn&apos;t support before you see the result. A chatbot often adds the
                skills a posting asks for, so you have to check every line yourself.
              </li>
              <li>
                It works out the ATS match score by set rules from the keywords your resume covers, not by the AI&apos;s guess, so the same
                keyword coverage always gets the same score.
              </li>
            </ul>
            <p>
              <Link href="/guides/cover-me-vs-chatgpt" className={LINK}>ChatGPT vs Cover Me</Link> compares the two in detail, including when
              ChatGPT is the better choice.
            </p>
          </div>
        </section>

        <section aria-labelledby="made-up-skills" className="container py-16">
          <h2 id="made-up-skills" className="text-[clamp(28px,3.2vw,40px)] leading-[1.05]">Does it add skills you don&apos;t have?</h2>
          <div className="mt-6 flex max-w-[680px] flex-col gap-4 text-[16px] leading-[1.6] text-ink-2">
            <p>
              It&apos;s built not to. Every skill it adds to your resume must be backed by something your resume says, and a check removes any
              skill or claim your original resume doesn&apos;t support.
            </p>
            <p>
              On November 26, 2026, six AI tools tailored up to three resumes that lacked what the job asked for, and a separate AI that
              didn&apos;t know which tool wrote what checked every claim. Of the tools tried on all three resumes, Cover Me, which runs this
              site, was the only one whose tailored resumes had no false or misleading claim. Three made-up job seekers give
              examples, not percentages. The{' '}
              <Link href="/guides/best-ai-for-resume-tailoring" className={LINK}>full test</Link> has the resumes, the quotes, and where
              Cover Me fell short, including a made-up detail in one of its cover letters.
            </p>
          </div>
        </section>

        <section aria-labelledby="where-it-works" className="container py-16">
          <h2 id="where-it-works" className="text-[clamp(28px,3.2vw,40px)] leading-[1.05]">Which job sites does it work on?</h2>
          <p className="mt-4 max-w-[640px] text-[16px] leading-[1.6] text-ink-2">
            Cover Me reads the posting when you click on these sites. On any other site, paste the job description.
          </p>
          <ul className="mt-8 flex flex-wrap gap-x-8 gap-y-4">
            {SUPPORTED_SITES.map((b) => <li key={b.name}><Board {...b} /></li>)}
          </ul>
          <p className="mt-6 text-[15px]">
            <Link href="/for" className={LINK}>See every supported job site</Link>
          </p>
        </section>

        <section aria-labelledby="what-it-reads" className="container py-16">
          <h2 id="what-it-reads" className="text-[clamp(28px,3.2vw,40px)] leading-[1.05]">What can the extension read?</h2>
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
          <InstallCta heading="Try it on your next application" placement="chrome-extension" />
        </div>

        <Faq items={QUESTIONS} heading="Questions about the extension" />
      </main>
      <SiteFooter />
    </>
  )
}
