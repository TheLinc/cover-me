import type { Metadata } from 'next'
import { ArrowRightIcon, ArrowUpRightIcon } from '@phosphor-icons/react/dist/ssr'
import { SiteNav } from '@/components/site/SiteNav'
import { SiteFooter } from '@/components/site/SiteFooter'
import { PRIVACY_EFFECTIVE } from '@/lib/legal'
import { longDate } from '@/lib/utils'

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.cover-me.dev'

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'How Cover Me collects, uses, and protects your data. Your resume is encrypted at rest on our servers, never sold, and never used for AI training.',
  alternates: { canonical: `${BASE}/privacy` },
  openGraph: {
    title: 'Privacy Policy | Cover Me',
    description: 'How Cover Me collects, uses, and protects your data. Your resume is encrypted at rest on our servers, never sold, and never used for AI training.',
    url: `${BASE}/privacy`,
    siteName: 'Cover Me',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Privacy Policy | Cover Me',
    description: 'How Cover Me collects, uses, and protects your data. Your resume is encrypted at rest on our servers, never sold, and never used for AI training.',
  },
}

const EFFECTIVE_DATE = longDate(PRIVACY_EFFECTIVE)
const CONTACT_EMAIL  = 'support@cover-me.dev'


function H2({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2
      id={id}
      className="text-[26px] text-foreground mt-14 mb-4 scroll-mt-24"
    >
      {children}
    </h2>
  )
}

function H3({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="text-[16px] font-bold text-foreground tracking-[-0.2px] mt-8 mb-3">
      {children}
    </h3>
  )
}

function P({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[15px] text-muted-foreground leading-[1.8] mb-4">
      {children}
    </p>
  )
}

function Ul({ children }: { children: React.ReactNode }) {
  return (
    <ul className="list-none space-y-2 mb-4 pl-0">
      {children}
    </ul>
  )
}

function Li({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-3 text-[15px] text-muted-foreground leading-[1.8]">
      <span aria-hidden="true" className="flex h-[1lh] shrink-0 items-center text-brand"><ArrowRightIcon size={14} /></span>
      <span>{children}</span>
    </li>
  )
}

function PermissionCard({
  name,
  warning,
  children,
}: {
  name: string
  warning?: string
  children: React.ReactNode
}) {
  return (
    <div className="border border-border rounded-[10px] overflow-hidden mb-4">
      <div className="bg-surface px-5 py-3 flex items-center justify-between gap-4 border-b border-border">
        <code className="text-[13px] font-bold text-brand-light font-mono">{name}</code>
        {warning && (
          <span className="text-[11px] font-semibold text-brand-deep bg-surface border border-[rgba(99,102,241,0.25)] px-2.5 py-1 rounded-full shrink-0">
            ⚠ Chrome shows: &ldquo;{warning}&rdquo;
          </span>
        )}
      </div>
      <div className="bg-background px-5 py-4 text-[14px] text-muted-foreground leading-[1.8]">
        {children}
      </div>
    </div>
  )
}


const TOC = [
  { id: 'overview',         label: 'Overview' },
  { id: 'data-collected',   label: 'Information We Collect' },
  { id: 'how-we-use',       label: 'How We Use Your Information' },
  { id: 'permissions',      label: 'Chrome Extension Permissions' },
  { id: 'storage-security', label: 'Data Storage & Security' },
  { id: 'third-parties',    label: 'Third-Party Services' },
  { id: 'retention',        label: 'Data Retention' },
  { id: 'your-rights',      label: 'Your Rights' },
  { id: 'limited-use',      label: 'Limited Use Statement' },
  { id: 'children',         label: "Children's Privacy" },
  { id: 'changes',          label: 'Changes to This Policy' },
  { id: 'contact',          label: 'Contact' },
]


const breadcrumbJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: BASE },
    { '@type': 'ListItem', position: 2, name: 'Privacy Policy', item: `${BASE}/privacy` },
  ],
}

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-background">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />

      <SiteNav />

      <div className="max-w-[1160px] mx-auto px-12 py-16 max-md:px-5">
        <div className="grid grid-cols-[220px_1fr] gap-16 max-lg:grid-cols-1">

          <aside className="max-lg:hidden">
            <div className="sticky top-24">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-2 mb-4">
                On this page
              </p>
              <nav className="flex flex-col gap-1">
                {TOC.map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    className="text-[13px] text-muted-foreground hover:text-foreground transition-colors py-0.5"
                  >
                    {item.label}
                  </a>
                ))}
              </nav>
            </div>
          </aside>

          <main className="min-w-0">

            <div className="mb-10 pb-10 border-b border-border">
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-2 mb-4 block">
                Legal
              </span>
              <h1 className="text-[clamp(32px,4vw,48px)] text-foreground leading-none mb-4">
                Privacy Policy
              </h1>
              <p className="text-[15px] text-muted-foreground">
                Effective date: <strong className="text-foreground">{EFFECTIVE_DATE}</strong>
              </p>
            </div>

            <H2 id="overview">Overview</H2>
            <P>
              Cover Me (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;us&rdquo;) is an open-source Chrome
              extension that reads a job posting, tailors your resume to it, and writes a matching
              cover letter, using an AI model. This Privacy Policy explains what information we collect, how we use it, and your
              rights regarding that data.
            </P>
            <P>
              Cover Me operates in two distinct modes with fundamentally different data handling
              characteristics:
            </P>
            <Ul>
              <Li>
                <strong className="text-foreground">BYOK (Bring Your Own Key): free, unlimited.</strong>{' '}
                You supply your own Claude or OpenAI API key. No account is required. Your resume,
                API key and history are stored on your device, and only the API key is encrypted. Your
                resume goes only to the AI provider whose key you use. From version 1.3.0, once you
                agree, the job page you use the extension on is also sent to our server so it can read
                the posting (see Job posting data below).
              </Li>
              <Li>
                <strong className="text-foreground">Hosted (Free &amp; Pro).</strong>{' '}
                You create an account. Your resume is encrypted and stored on our backend. Our server
                sends it to Anthropic, with our API key, to read it and to write your cover letters and
                tailored resumes. Each job you generate for or add on the dashboard is saved to your account (its title,
                company, posting address, dates and stage, why it was closed if you say, and the posting&apos;s description when you generate for it or paste one in) so you can track it on the dashboard; your
                letters and resumes are stored on our backend only on Pro. Pro subscribers are billed through Stripe. From version 1.3.0, once
                you agree, the job page is also sent to our server to read the posting, as in BYOK.
              </Li>
            </Ul>
            <P>
              Where this policy applies differently by mode, it is clearly noted.
            </P>

            <H2 id="data-collected">Information We Collect</H2>

            <H3>Information you provide directly</H3>
            <Ul>
              <Li>
                <strong className="text-foreground">Resume text.</strong> You can keep up to 5 resumes. Each one is
                stored as described here until you remove it or delete your account. Removing a resume deletes its
                text, its parsed copy and any name you gave it. Its original file is kept only while a saved letter
                or tailored resume uses it. When you upload a PDF or DOCX
                file, text is extracted client-side on your device. A PDF or Word (DOCX) file is kept in your
                browser&apos;s local storage for as long as one of your resumes, or a tailored resume or cover letter in
                History, uses it, so Cover Me can read it again when its reading improves, and so tailored resumes
                can be written into a Word file&apos;s design. A PDF is never sent to our server. A TXT file
                isn&apos;t kept: its text is the file. On Hosted Pro, a Word file up to 2 MB is also sent to our server and stored encrypted
                with the parsed copy of its structure, so the dashboard can download tailored resumes in your
                design; it is deleted once none of your resumes and no saved tailored resume uses it. In Hosted mode,
                the file&apos;s name and upload date are stored without encryption, so you can see which resume you
                uploaded; the resume text itself, and any name you give a resume, are encrypted, as described below. In BYOK mode, the extracted text is stored only in your browser&apos;s local
                storage. In Hosted mode, the extracted text is transmitted to our server over HTTPS and
                stored in an encrypted database, and a copy is kept in local storage in the browser you
                use; from version 1.3.0, signing in on another browser downloads your resumes, so you don&apos;t
                upload them again. In Hosted mode, when you
                upload a new resume, our server sends it to Anthropic right away to read its structure,
                so tailoring can start at once (or on your first tailor, if it hasn&apos;t been read yet).
              </Li>
              <Li>
                <strong className="text-foreground">Application questions (only when you ask).</strong>{' '}
                When you right-click a text box on a web page and choose Cover Me&apos;s &quot;write an answer&quot;, the
                extension reads that box&apos;s question (its label, or the text just above it) and its
                character limit, and reads the job posting on the page as when you click Generate (see Job
                posting data below). If the page has no posting, it uses the job from your latest saved
                letter or resume. The question, the job details, your resume and any facts you add then go
                to the AI provider whose key you use (BYOK), or to our server, which sends them to Anthropic
                (Hosted). If you then ask for a change, the change you pick or type and the answer now in
                the box go the same way. Our server stores neither the question, the change nor the answer.
                The answer is typed into that box in your browser, and a small Cover Me status box appears
                beside it until you close it; nothing else on the page is changed.
              </Li>
              <Li>
                <strong className="text-foreground">Account credentials (Hosted mode only).</strong>{' '}
                Your email address and password are used to create and authenticate your account, managed
                by Supabase Auth. Passwords are hashed using bcrypt and are never stored in plaintext.
                If you choose Continue with Google instead, there is no password: Google confirms who
                you are, and we receive your email address, name, profile picture link and Google
                account ID (see Third-Party Services below).
                We use your email address for product updates only if you agree: by ticking
                &ldquo;Email me about new features&rdquo; when you sign up, or by turning it on in your
                dashboard. We record when you agreed or stopped, and where. To stop them, use the
                unsubscribe link in any of those emails (no sign-in needed) or turn the setting off in
                your dashboard. Unsubscribing stops all of our non-account email at once; turning product
                updates back on later restarts only those. Account emails
                (confirming your address, resetting your password, changing your email) and the
                thank-you for your first Pro upgrade still arrive.
                If you open your dashboard on a phone within a day of signing up, before you&apos;ve
                generated anything, we email you the link to install Cover Me on a computer. We send it
                once by ourselves, and again only when you ask, up to three more times. If you still
                haven&apos;t generated anything the next day, we send you one reminder on how to get
                started. It is sent once, never again. The same unsubscribe link stops both, and with
                your account we keep when we sent each one and how many times we sent the install link.
                If you hide the install card on your phone&apos;s dashboard, your browser keeps a small
                cookie with your account ID so it stays hidden there for that account. It is used for
                nothing else.
                The first time you complete a Pro checkout, the developer sends you one thank-you email
                that you can reply to. It is part of your purchase, so it has no unsubscribe link, and
                it is never sent again, even if you subscribe again later.
                Versions before 1.3.0 offered &ldquo;Remember me&rdquo;, which saved your password on
                your device, encrypted with AES-256-GCM, to pre-fill the sign-in form. Version 1.3.0
                removes that feature and deletes any saved password when it updates.
                Versions 1.12.0 and 1.13.0 kept a new account&apos;s email and password in Chrome&apos;s
                memory for up to 30 minutes while they waited for the link that confirms the address.
                From version 1.14.0 you type the code from that email instead, and the extension keeps
                only your email address in Chrome&apos;s memory while it waits, never the password. It is
                never written to disk, web pages can&apos;t read it, and it is deleted once you&apos;re
                signed in, when you leave the code screen, or when Chrome closes.
              </Li>
              <Li>
                <strong className="text-foreground">API keys (BYOK mode only).</strong>{' '}
                Your Claude or OpenAI API key is encrypted on your device using AES-256-GCM via the
                Web Crypto API before being written to local storage. It is decrypted only at the moment
                of an API call and immediately discarded from memory. It is never transmitted to our
                servers, logged, or included in error messages.
              </Li>
              <Li>
                <strong className="text-foreground">Facts you add.</strong>{' '}
                Anything you type to give the AI more context, such as a referrer&apos;s name or
                experience missing from your resume, is saved in your browser and sent with every
                request for a resume, letter or answer: to our server in Hosted mode, or to your AI
                provider with your own key. From version 1.18.0, when a job asks for a skill your
                resume doesn&apos;t show, you can tap whether you&apos;ve used it, pick which job it was
                at and type what you did there. Those answers are saved in your browser too, not in
                your account. A request for a resume, letter or answer includes only the skills that
                job asks for, sent the same way. Skills you say you haven&apos;t used are never sent.
              </Li>
              <Li>
                <strong className="text-foreground">Requests to hear back about a site (Hosted mode, signed in, only if you tick the box).</strong>{' '}
                Above the Request this site button, a signed-in Hosted user sees an unticked box, Email me when
                it&apos;s supported, which shows their account email when you point at &ldquo;me&rdquo;. Nothing is saved unless
                you tick it and press the button. Then the site&apos;s name is saved with your Cover Me account ID on
                our server, never in PostHog: the site request itself is sent separately and stays under its random
                ID. To take it back, email us and we delete the record. When Cover Me starts reading that
                site, we send you one email at your account address and delete the record.
              </Li>
            </Ul>

            <H3>Information collected automatically</H3>
            <Ul>
              <Li>
                <strong className="text-foreground">Job posting data.</strong> From version 1.3.0,
                when you click Generate or Tailor Resume on a job posting, the extension copies the page
                you are looking at and sends it, with the full address of the page (and of each frame copied), including any query string, to our server over HTTPS,
                in every mode including BYOK, once you agree. The extension asks you until
                you choose, and reads postings on your device only until you agree. You can turn this on or off at
                any time in the extension&apos;s Settings. The
                server reads the job title, company name, job description and, on LinkedIn, AppOne and Workday, the employer&apos;s own description of itself (LinkedIn&apos;s &quot;About the company&quot;, AppOne&apos;s &quot;About us&quot;, the sidebar on Workday postings) from it and sends those
                back; the page itself is discarded as soon as it is read and is never logged or
                stored. The copy covers the page and any frames in it from the same site or from the six
                job-board services listed below. Scripts (except the posting&apos;s structured data and, on Rippling, the employer&apos;s name from the page&apos;s data), form
                fields, images and the data sites embed in them are removed in your browser before
                anything is sent, and so is LinkedIn&apos;s messaging panel where the extension
                recognises it. The rest of the page is sent as is: its text, including parts not on
                screen, its link addresses, short attribute values, and class and style attributes at
                any length, which on sites you are signed in to can include your name or a link to your
                profile. If our server can&apos;t be reached,
                the extension reads the posting on your device instead. The job details are then used
                only to generate your cover letter or tailored resume and, in Hosted mode, to save the job to
                your account, as described next.
              </Li>
              <Li>
                <strong className="text-foreground">Application history.</strong> Generated cover
                letters and tailored resumes are grouped by job application and saved locally in your
                browser storage. In Hosted mode (Free and Pro), every job you generate a letter or
                resume for is also saved to your account on our backend: its job title, company, posting
                address, dates, application stage, the date you applied and why the job was closed once you say so, and the posting&apos;s description,
                or the one you pasted on the dashboard, so you can track it and reread the posting on the dashboard from any device. A job you add yourself on the
                dashboard is saved to your account on our backend too, with its job title, company, posting address if you give one,
                the date you applied, its stage, and the job description if you paste one. The description of every saved job is encrypted.
                When the posting showed the employer&apos;s logo, the logo&apos;s address is saved too, and your dashboard and the extension load the logo from that address. On Hosted Free the letters and resumes themselves are not stored on our backend;
                they stay in your browser. On Hosted Pro they are also synced to our backend, encrypted,
                for cross-device access, with each tailored resume&apos;s ATS match score and missing
                keywords. The other job details, stage, ATS match score and missing keywords are not
                encrypted, so you can search and filter them. In BYOK mode nothing is saved to our
                backend. The extension asks whether you applied to a job you made something for, and later whether the company
                replied. Your answers and the date of the next question stay in your browser, and in Hosted mode each answer also goes to our
                server to update that job. Before it asks, the extension also sends the job&apos;s title, company and posting address to our server to check where the job stands. In BYOK mode none of this is sent anywhere. When you generate a cover letter, the opening sentence and closing paragraph of your
                five most recent saved letters go with the request, to the AI provider whose key you use (BYOK)
                or to our server and on to Anthropic (Hosted), so the new letter doesn&apos;t open or
                close the same way. Our server doesn&apos;t store them.
              </Li>
              <Li>
                <strong className="text-foreground">Authentication session tokens (Hosted mode only).</strong>{' '}
                A JWT access token and refresh token are stored in your browser&apos;s local storage
                to maintain your session. These tokens are transmitted to our backend with each
                generation request to authenticate you.
              </Li>
              <Li>
                <strong className="text-foreground">Generation count (Hosted mode).</strong>{' '}
                We record the number of AI generations (cover letters and resume tailoring combined)
                per day per account to enforce the free allowance and Pro's fair-use limit. Apart from Supabase&apos;s
                short-lived request logs (see Third-Party Services), all a Free user&apos;s generation
                leaves on our backend is this count and the job details under Application history, plus
                usage counts sent to PostHog unless you opt out (see Usage counts below): no letter or resume
                content is recorded server-side. Answers to application questions are counted the same
                way, in a separate count with its own allowance.
              </Li>
              <Li>
                <strong className="text-foreground">Rate-limit counter (all modes).</strong>{' '}
                To stop abuse of the posting reader, the Request this site and Report bug buttons, and the record made when you remove the extension, our server counts requests per IP address. It
                stores a keyed hash (HMAC) of the address, never the address itself. When it reads a
                newly uploaded resume, a message from the dashboard&apos;s support form, or a job you add on the dashboard, it also counts
                per account, keyed by a hash of your account ID.
                A counter not updated for two days is deleted at the next cleanup, which runs during later requests.
              </Li>
              <Li>
                <strong className="text-foreground">Usage counts (Hosted mode, unless you opt out).</strong>{' '}
                To decide what to improve, our server counts which features you use, such as the file type
                you upload, the tailoring options you pick and whether you regenerate. Each count goes to
                PostHog with your Cover Me account ID, your plan and those choices, and PostHog keeps no
                profile of you from it. Writing an answer to an application question sends one count
                (answer_generated) with whether the box had a character limit, whether the job came from
                the page or from your saved jobs, and whether it was a change you asked for, and reaching the answer allowance sends one
                (answer_limit_hit) with which limit you reached. Writing a cover letter sends one (letter_generated) with
                whether you added notes of your own, and copying, downloading or editing a cover letter or tailored
                resume in the extension sends one (output_used) with which of the two it was and what you did: copy, PDF, Word or edit. When you copy or download a cover letter, that count also says roughly how much of the letter you changed in Cover Me first, rounded up to the next 10%. When the extension shows the card asking you to rate Cover Me, it sends one count (rating_ask) once the card has been on screen for two seconds, and one when you press Rate, Send feedback or Not now on it, saying which. Answering whether you applied to a job, or whether the company replied, sends one count (checkin_answered) with the answer you picked, or that you undid it, and not the job. Apart from your account ID and the time, a count holds only yes-or-no answers and choices from a fixed list. It
                never includes your resume, letters, the context you add, job or company details, file names
                or posting addresses. There are no usage counts in BYOK mode. To stop them for your account,
                email{' '}
                <a href={`mailto:${CONTACT_EMAIL}`} className="text-brand-light hover:text-foreground transition-colors">
                  {CONTACT_EMAIL}
                </a>.
              </Li>
              <Li>
                <strong className="text-foreground">Site requests and bug reports (only when you press the button).</strong>{' '}
                When the extension can&apos;t read a job page, you can press Request this site or Report bug,
                in any mode and whatever you chose about sending job pages. Each press sends one response to
                PostHog, under a random ID that isn&apos;t linked to you or your account. A site request sends
                only the site&apos;s name, which you can edit first. A bug report sends the page&apos;s address,
                shown under the button before you press it (on some sites, such as LinkedIn search pages, it
                includes your search), which part of the extension tried to read it, the error and the
                extension&apos;s version. Nothing from the page itself is sent. The extension remembers the sites
                you asked for in its local storage, so it thanks you instead of asking again.
              </Li>
              <Li>
                <strong className="text-foreground">Failed-read counts (when you&apos;ve agreed to send job pages).</strong>{' '}
                When our server reads none of the pages from a click, it sends one count to PostHog with each
                page&apos;s site name and which part of the extension tried to read it, under a random ID. No
                address, page content or account is sent.
              </Li>
              <Li>
                <strong className="text-foreground">Website visits (cover-me.dev only, not the extension).</strong>{' '}
                We count visits to the public pages of the website with PostHog, to see which links
                bring people here. Each count records the page address, keeping only campaign tags such
                as <code className="text-brand-light font-mono text-[13px]">utm_</code> parameters (ad
                click IDs like fbclid or gclid are blanked in your browser before sending), the site you
                came from, your browser details (browser, operating system, device type, screen size and
                language) and your time zone. When you click a link to Cover Me&apos;s Chrome Web Store
                page, we also count the click and that link&apos;s label (such as &ldquo;Add to
                Chrome&rdquo;). When you run the free ATS checker, we count the check, whether the AI check or the
                quick word match ran, and the score, never the posting or resume. When you press a Create a free account button on
                a phone, we count the press and which button it was. When you press a Send to computer button on
                a phone, we count the press and which button it was, never who you sent the link to. When you open the install link from our emails,
                we count that, whether it was on a phone or a computer, and which email it came from, never who you are. No other clicks are recorded. Counting visits stores nothing in your browser: no cookies
                and no local storage. PostHog uses your IP address only to make a one-day visitor count, a one-way
                hash with your browser details and a salt it deletes daily, and does not store the
                address or any location derived from it.
                Visits are not linked to your account, and signed-in pages (sign-in, dashboard, checkout)
                are not counted at all.
              </Li>
              <Li>
                <strong className="text-foreground">ATS checker (cover-me.dev/ats-checker, only when you use it).</strong>{' '}
                The job posting and resume you check go to our server and on to Anthropic, whose AI reports
                which of the posting&apos;s keywords the resume shows. A PDF or Word file is read in your
                browser and only its text is sent. No account is needed. Neither text is stored in our
                database or written to our logs. To limit how often the tool can be used, our server keeps a
                counter keyed by a hash of your IP address. Once you start typing or pick a file, Cloudflare
                Turnstile loads to check that you&apos;re not a bot (see Third-Party Services). The sample on the page sends nothing.
              </Li>
              <Li>
                <strong className="text-foreground">Uninstall survey (only if you answer it).</strong>{' '}
                When you remove the extension, Chrome opens a short survey on cover-me.dev asking
                why. Its address carries the extension&apos;s version and, if you were signed in, your
                Cover Me account ID. If you answer, we store your answer, any comment you write, your
                answer to the optional follow-up question some answers get, the version and that
                account ID in PostHog, so a signed-in answer is linked to your account.
                Answering is optional, and the survey asks for nothing else about you. After you
                answer, your browser keeps the time you answered in its local storage, and for the
                next 24 hours the survey page shows a thank-you instead of asking again. It holds
                nothing else, is never sent to us, and stays until you clear this site&apos;s data.
              </Li>
              <Li>
                <strong className="text-foreground">Extension removal (only if you were signed in).</strong>{' '}
                When the uninstall survey&apos;s address carries your account ID, opening the page saves
                the time you removed the extension with your account on our server, whether or not
                you answer. We use it only to stop the getting-started reminder, which tells you to use the
                extension. Signing in to the extension again clears it, and it is deleted with your account.
              </Li>
              <Li>
                <strong className="text-foreground">Support messages (only if you send one).</strong>{' '}
                A message you send from the dashboard&apos;s support form goes to our support inbox
                through Resend, with your account email, Cover Me account ID and plan, so we can reply.
                We don&apos;t store it in our database.
              </Li>
              <Li>
                <strong className="text-foreground">Billing information (when you click Upgrade, and Pro subscribers).</strong>{' '}
                When you click Upgrade, we send Stripe your email address and Cover Me account ID to
                start checkout, and Stripe processes your payment. In our database we store only your Stripe
                Customer ID, your subscription status, when we sent the thank-you email for your first upgrade, and the date you said you got a job, here or when cancelling on Stripe&apos;s page, if you did. Full payment details
                (card numbers, CVV, etc.) are never transmitted to or stored by our servers.
              </Li>
            </Ul>

            <H3>Information we do NOT collect</H3>
            <Ul>
              <Li>We do not track your browsing history. We receive a page&apos;s address only when you activate the extension on it.</Li>
              <Li>The extension contains no analytics tools or third-party tracking code. On a Cover Me account, it tells our server when you copy, download or edit a cover letter or tailored resume, which becomes a usage count (see Usage counts above) and never includes what the letter or resume says. Before it asks whether you applied or whether the company replied, it sends the job&apos;s title, company and posting address so our server can check where the saved job stands, and it sends them again with your answer. It also gives Chrome the uninstall survey&apos;s address, which records the removal if you were signed in (see above). The Rate Cover Me and Send feedback links in its rating card and in Settings carry campaign tags (<code className="text-brand-light font-mono text-[13px]">utm_</code> parameters) naming the button, so when you click one, the Chrome Web Store&apos;s dashboard or our website visit count (see Website visits above) can tell where the visit came from. Clicking one of those links sends no count. In BYOK mode the only things it sends to Cover Me are the job page you activate it on, once you have agreed, so we can read the posting, and what Request this site or Report bug sends if you press one. Your resume and API key never reach us.</Li>
              <Li>In hosted mode our servers count how many letters and resumes you generate, to enforce the generation limits, count which features you use unless you opt out (see Usage counts above), and log errors, which also go to Sentry (see Third-Party Services). Logs, error reports and counts never contain your resume, letters, or job descriptions.</Li>
              <Li>We do not use cookies for tracking or advertising.</Li>
              <Li>We do not collect any data from tabs other than the active job posting tab, and only when you explicitly activate the extension.</Li>
              <Li>We do not sell, rent, or trade your data to any third party.</Li>
            </Ul>

            <H2 id="how-we-use">How We Use Your Information</H2>
            <P>We use the information we collect only for these purposes:</P>
            <Ul>
              <Li>To read the job posting on the page you ask the extension to read.</Li>
              <Li>To protect the service from abuse, with rate limits.</Li>
              <Li>To tailor your resume to that posting and write a matching cover letter, using your resume and any facts you add.</Li>
              <Li>To authenticate you and maintain your session (Hosted mode).</Li>
              <Li>To enforce the generation limits: the free allowance and Pro&apos;s fair-use cap (Hosted mode).</Li>
              <Li>To show the jobs you&apos;ve applied to on your dashboard, on any device (Hosted mode).</Li>
              <Li>To sync your cover letters and tailored resumes across devices (Pro mode only).</Li>
              <Li>To process subscription billing through Stripe (Pro mode only).</Li>
              <Li>To respond to support requests you initiate by contacting us directly.</Li>
              <Li>To email you about new features, only if you&apos;ve agreed to it (Hosted mode). You can stop them at any time.</Li>
              <Li>To email you once when Cover Me starts reading a job site you asked to hear about, only if you ticked the box (Hosted mode).</Li>
              <Li>To send one thank-you email the first time you upgrade to Pro (Hosted mode).</Li>
              <Li>To email you the link to install Cover Me, when you sign up and open your dashboard on a phone, or ask for it there (Hosted mode). You can unsubscribe from it.</Li>
              <Li>To send one getting-started reminder the day after you sign up, if you haven&apos;t generated anything yet and haven&apos;t removed the extension while signed in (Hosted mode). You can unsubscribe from it.</Li>
              <Li>To count, in aggregate, how many accounts sign up and use the service.</Li>
              <Li>To see which features people use, so we know what to improve (Hosted mode, unless you opt out).</Li>
            </Ul>
            <P>
              We do not use your data for advertising, profiling, training AI models, or any purpose
              beyond what is listed above.
            </P>

            <H2 id="permissions">Chrome Extension Permissions</H2>
            <P>
              The following section details every permission declared in Cover Me&apos;s{' '}
              <code className="text-[13px] text-brand-light bg-elevated px-1.5 py-0.5 rounded font-mono">manifest.json</code>,
              why it is necessary, and exactly how it is used. No permission is requested beyond what is
              strictly required to deliver the extension&apos;s single stated purpose: helping you apply
              for a job by tailoring your resume to the posting, writing a matching cover letter, and
              answering the application&apos;s written questions.
            </P>

            <H3>Declared permissions</H3>

            <PermissionCard name="storage">
              <strong className="text-foreground">Why it is needed:</strong> The extension must persist
              user data between browser sessions and each time you open or close Cover Me. Without storage
              access, settings, resume text, API keys, cover letter history, and auth session tokens would
              be lost every time Cover Me is closed.
              <br /><br />
              <strong className="text-foreground">Exactly how it is used:</strong>
              <ul className="mt-2 space-y-1 pl-4 list-disc">
                <li>User settings (AI provider, mode selection)</li>
                <li>AES-256-GCM encrypted API key (BYOK mode)</li>
                <li>Extracted resume text and parsed resume structure</li>
                <li>Application history: cover letters and tailored resumes grouped by job</li>
                <li>JWT session tokens (Hosted mode)</li>
                <li>Facts you add, such as a referrer&apos;s name. From 1.18.0, also your answers about skills: whether you&apos;ve used each one, at which job, and what you did there</li>
                <li>Cached account tier to avoid redundant network requests</li>
                <li>Transient in-flight generation state so results survive closing Cover Me mid-generation</li>
                <li>The last inputs and results for each tab, so they&apos;re still there when you go back to that tab. From version 1.15.0 they&apos;re deleted when the tab closes or Chrome restarts</li>
                <li>Your choice about sending job pages to our server to be read</li>
                <li>From 1.14.0, a new account&apos;s email address while it waits for the code from its confirmation email, in memory only (see Account credentials above)</li>
                <li>From 1.12.0, the links you edit under Settings for the right-click menu</li>
              </ul>
              <br />
              <code className="text-brand-light font-mono text-[12px]">chrome.storage.sync</code> is
              deliberately never used to avoid any cloud synchronisation of sensitive data. All storage
              is local to your device.
            </PermissionCard>

            <PermissionCard name="activeTab">
              <strong className="text-foreground">Why it is needed:</strong> The{' '}
              <code className="text-brand-light font-mono text-[12px]">activeTab</code> permission
              grants temporary host access to the tab the user is currently viewing. This is what
              allows <code className="text-brand-light font-mono text-[12px]">chrome.scripting.executeScript</code>{' '}
              to read the job posting in that tab. It is why Cover Me can work on job postings across
              thousands of sites without asking for access to all websites.
              <br /><br />
              <strong className="text-foreground">Exactly how it is used:</strong> When you click
              Generate or Tailor Resume, the service worker injects the job-posting reader from the
              extension&apos;s own package into the page you are viewing and reads the job title,
              company name, and description, and on LinkedIn, AppOne and Workday the employer&apos;s own description of itself (LinkedIn&apos;s &quot;About the company&quot;, AppOne&apos;s &quot;About us&quot;, the sidebar on Workday postings). From version 1.3.0, once you agree, it also sends the page&apos;s address
              and a stripped copy of the page to our server to read the posting (see Job posting data
              above). When you choose Cover Me&apos;s &quot;write an answer&quot; from the right-click menu, it also reads
              the question and character limit of the box you right-clicked, and types the answer into that
              box. When you choose one of your links from that menu, it types the link into that box and
              reads only that box, to place the link. It reads no cookies, browsing history or other tabs.
              <br /><br />
              <strong className="text-foreground">Access is strictly user-initiated:</strong>{' '}
              Chrome grants this access when you click the Cover Me icon (from version 1.15.0 this opens
              Cover Me in Chrome&apos;s side panel) or choose a Cover Me item from the right-click menu,
              and it ends when you leave the page or close the tab. The
              extension uses it to show the posting on that tab, read on your device, and to read the
              page when you click Generate or Tailor Resume, or choose a Cover Me item from the
              right-click menu. It has no access to any other tab.
            </PermissionCard>

            <PermissionCard name="scripting">
              <strong className="text-foreground">Why it is needed:</strong> From version 1.3.0, Cover
              Me runs no code on web pages until you ask. Its job-posting reader is injected, using{' '}
              <code className="text-brand-light font-mono text-[12px]">chrome.scripting.executeScript</code>,
              when you open Cover Me on a page and again when that page changes while it&apos;s open, to show
              the posting on your device, and when you click Generate or Tailor Resume.
              <br /><br />
              <strong className="text-foreground">Exactly how it is used:</strong> When you open Cover Me
              on a page, and again if that page changes while it&apos;s open, the service worker injects the
              reader into the active tab and its embedded posting frames to show the posting. That read sends no copy of the page, and nothing
              else, to our server. When you click Generate or Tailor Resume, the
              service worker injects the reader (a file inside the extension&apos;s own package,{' '}
              <code className="text-brand-light font-mono text-[12px]">content.js</code>) into the
              active tab. If that fails, it injects a smaller self-contained scraper function from
              the same bundle. No code is fetched from any remote source. Both read only DOM text,
              JSON-LD structured data and, on Rippling, the employer&apos;s name from the page&apos;s data to extract job title, company name, and description, and on LinkedIn, AppOne and Workday the employer&apos;s own description of itself (LinkedIn&apos;s &quot;About the company&quot;, AppOne&apos;s &quot;About us&quot;, the sidebar on Workday postings). From
              version 1.3.0, once you agree, the reader also returns the page&apos;s address and a copy of the page with
              scripts (except the posting&apos;s structured data and, on Rippling, the employer&apos;s name), form fields, images and link query
              strings removed, which our server reads with
              the latest version of the reader. They do not access cookies or localStorage or persist
              anything. On a Lever apply page, the reader fetches the posting from Lever and adds a hidden copy
              of it to the page, because the apply page leaves out the job description. This happens the first
              time the reader runs on that page, which can be when you open Cover Me, and again on a later read if Lever sent no posting.
              The request goes only to the Lever site the page comes
              from, with nothing from Cover Me in it. The only other change they make to a page is the answer or
              link you ask for: typed into the box you right-clicked, with a small status box beside an answer.
              <br /><br />
              <strong className="text-foreground">Access is strictly user-initiated:</strong>{' '}
              Injection is gated by <code className="text-brand-light font-mono text-[12px]">activeTab</code>{' '}
              and triggered only when you open Cover Me on a page or that page changes while it&apos;s open
              (a read that sends nothing to Cover Me), when you click Generate or Tailor Resume, or when you
              choose a Cover Me item from the right-click menu. No scripts are injected in
              the background. Earlier versions loaded a small listener into every page that did nothing
              until you clicked Generate or Tailor Resume; Chrome shows those versions as able to read
              and change your data on all websites.
            </PermissionCard>

            <PermissionCard name="sidePanel">
              <strong className="text-foreground">Why it is needed:</strong> From version 1.15.0, Cover
              Me opens in Chrome&apos;s side panel when you click its icon, so it stays beside the job
              posting while you fill in the application. Chrome shows no warning for this permission
              when you install or update the extension.
              <br /><br />
              <strong className="text-foreground">Exactly how it is used:</strong> The extension opens
              the panel when you click its icon, and when you click Done in its resume editor. The
              panel shows the same screens the popup did, for the tab you&apos;re on. While it&apos;s
              open, it reads the posting on the tab you&apos;re viewing, on your device, to show it, and
              sends nothing to Cover Me until you click Generate or Tailor Resume.
            </PermissionCard>

            <PermissionCard name="contextMenus">
              <strong className="text-foreground">Why it is needed:</strong> It adds Cover Me&apos;s
              items to the menu Chrome shows when you right-click a text box: &quot;write an answer&quot;
              and, from version 1.12.0, one item for each of your links (your LinkedIn and up to two other
              links). With at least one link, Chrome shows the items in a Cover Me submenu. Chrome shows
              no warning for this permission when you install or update the extension.
              <br /><br />
              <strong className="text-foreground">Exactly how it is used:</strong> The items appear only
              on text boxes. &quot;Write an answer&quot; reads that box&apos;s question and character limit, writes an
              answer from your resume and the job posting, and types it into the box (see Application
              questions above). A link item types that link into the box. The links come from your resume,
              or from what you enter under Settings, and choosing one sends nothing to Cover Me or an AI
              provider. Nothing happens until you choose an item.
            </PermissionCard>

            <PermissionCard name="identity">
              <strong className="text-foreground">Why it is needed:</strong> It lets you sign in with
              your Google account through Chrome&apos;s own sign-in window, using{' '}
              <code className="text-brand-light font-mono text-[12px]">chrome.identity.launchWebAuthFlow</code>.
              <br /><br />
              <strong className="text-foreground">Exactly how it is used:</strong> Only when you click
              Continue with Google, Chrome opens Google&apos;s sign-in page. After you approve, Supabase
              Auth receives the email address, name, profile picture link and Google account ID Google
              shares, and the
              extension receives a Cover Me session. The extension reads nothing else from your Google
              account or from Chrome&apos;s signed-in profile. The{' '}
              <code className="text-brand-light font-mono text-[12px]">identity.email</code> permission
              is not requested.
            </PermissionCard>

            <H3>Job board host access</H3>
            <P>
              From version 1.3.0, Cover Me does not run on the websites you visit. It reads a page only while Cover Me is open on
              it, or when you choose a Cover Me item from the right-click menu. While Cover Me is open, it
              reads the posting on your device to show it, and sends a copy only when you click Generate or
              Tailor Resume or ask for an answer. It reads through the <code className="text-brand-light font-mono text-[12px]">activeTab</code>{' '}
              permission above. Six job-board domains are listed as host permissions so Cover Me can
              also read postings that a company&apos;s careers page embeds from those services. Together
              with the API domains below, Chrome shows this during installation as{' '}
              <strong className="text-foreground">&ldquo;Read and change your data on a number of websites.&rdquo;</strong>
            </P>

            <PermissionCard
              name="greenhouse.io, lever.co, myworkdayjobs.com, ashbyhq.com, bamboohr.com, workable.com"
              warning="Read and change your data on a number of websites"
            >
              <strong className="text-foreground">Why it is needed:</strong> Many company careers
              pages show the job posting inside an embedded frame served by an applicant tracking
              system (Greenhouse, Lever, Workday, Ashby, BambooHR, or Workable). Chrome&apos;s{' '}
              <code className="text-brand-light font-mono text-[12px]">activeTab</code> permission only
              covers the page you are on, not frames from other sites inside it, so reading those
              embedded postings requires access to these six domains.
              <br /><br />
              <strong className="text-foreground">Exactly how it is used:</strong> When you open Cover Me
              on a page, when that page changes while it&apos;s open, when you click Generate or Tailor
              Resume, and when you choose &quot;write an answer&quot; from the right-click menu, the job-posting
              reader is injected into the embedded posting frame and reads the job title, company name, and
              description. Until you click Generate or Tailor Resume or ask for an answer, that read sends
              nothing to Cover Me. From version 1.3.0, nothing runs on these domains at any other time, except when
              you choose a Cover Me item from the right-click menu on a box in an embedded application form,
              which types the answer or link into that box and shows a small status box beside an answer. On a Lever apply page, the reader fetches the posting from Lever and adds a hidden copy
              of it to the page, because the apply page leaves out the job description. The reader
              makes no other change to the page, and does not monitor navigation or transmit data independently.
              <br /><br />
              <strong className="text-foreground">What we do NOT do:</strong>
              <ul className="mt-2 space-y-1 pl-4 list-disc">
                <li>We do not read content from any tab other than the one you open Cover Me on or right-click in.</li>
                <li>We do not monitor the pages you visit. We receive a page&apos;s address and content only when you click Generate or Tailor Resume on it, or ask for an answer on it.</li>
                <li>We do not modify, inject into, or interact with web pages in any way beyond reading job posting data (with the hidden copy of a Lever posting described above) and typing an answer or link into the box you right-clicked, on explicit user request.</li>
                <li>We do not track your browsing history or build any profile of the sites you visit.</li>
              </ul>
            </PermissionCard>

            <H3>Host permissions</H3>
            <P>
              Host permissions allow the extension to make network requests to specific domains. Cover Me
              requests the minimum set of domains required for each operating mode.
            </P>

            <PermissionCard name="https://api.anthropic.com/*">
              <strong className="text-foreground">Used by:</strong> BYOK mode only (when you select
              Claude as your AI provider and supply your own API key).
              <br /><br />
              <strong className="text-foreground">Why it is needed:</strong> In BYOK mode, the
              service worker calls the Anthropic Claude API directly from your browser using your own
              API key to write cover letters and tailor resumes, and the first time you tailor after uploading a resume, to read
              your resume&apos;s structure. The request contains your API key (in the
              Authorization header), the job description, and your resume text. No Cover Me server
              is involved. The request goes directly from your browser to Anthropic.
              <br /><br />
              <strong className="text-foreground">Not used in Hosted mode.</strong>
            </PermissionCard>

            <PermissionCard name="https://api.openai.com/*">
              <strong className="text-foreground">Used by:</strong> BYOK mode only (when you select
              OpenAI as your AI provider and supply your own API key).
              <br /><br />
              <strong className="text-foreground">Why it is needed:</strong> Same rationale as the
              Anthropic permission above: direct browser-to-OpenAI API calls using your own key in
              BYOK mode.
              <br /><br />
              <strong className="text-foreground">Not used in Hosted mode.</strong>
            </PermissionCard>

            <PermissionCard name="https://ncnmkxzrygnwjiciyxqs.supabase.co/*">
              <strong className="text-foreground">Used by:</strong> Every mode, to read job postings
              (from version 1.3.0) and to send site requests and bug reports when you press the button.
              Everything else is Hosted mode only.
              <br /><br />
              <strong className="text-foreground">Why it is needed:</strong> The extension
              communicates with our Supabase backend for the following user-initiated purposes:
              <ul className="mt-2 space-y-1 pl-4 list-disc">
                <li>Reading the job posting (every mode): sending the stripped copy of the page you click Generate or Tailor Resume on, or ask for an answer on, and getting back the job title, company and description. The page is not stored.</li>
                <li>Site requests and bug reports (every mode, only when you press the button): sending what Request this site or Report bug sends, as described under Information We Collect. When you&apos;re signed in to Hosted mode, also saving your request to hear back about the site when you tick the box, and deleting it when you ask us to.</li>
                <li>Authentication: signing in, signing up, signing out, and refreshing JWT session tokens.</li>
                <li>Account tier: fetching your plan, so Pro features turn on or off when it changes.</li>
                <li>Upgrade: getting a Stripe checkout page when you click an Upgrade button.</li>
                <li>Cover letter &amp; resume generation: sending job data and your session token to our backend Edge Functions, which retrieve your encrypted resume, call the Claude API with our key, return the generated output, and save the job&apos;s title, company, posting address, description and date to your account.</li>
                <li>Application history sync (Pro mode): saving each new cover letter and tailored resume, uploading ones already in the extension when you agree, and fetching and deleting them on the History page. Deleting one from your dashboard doesn&apos;t remove the copy the extension keeps in your browser.</li>
                <li>Resume sync: after sign-in, uploading resumes already in the extension that your account doesn&apos;t have and downloading the ones it does; and sending each resume you add, replace, name, select or remove. Uploads go to encrypted backend storage, and the server then reads the resume&apos;s structure with Anthropic.</li>
              </ul>
            </PermissionCard>

            <H2 id="storage-security">Data Storage &amp; Security</H2>

            <H3>On-device storage (all modes)</H3>
            <Ul>
              <Li>All on-device data is stored in <code className="text-brand-light font-mono text-[13px]">chrome.storage.local</code>, never in <code className="text-brand-light font-mono text-[13px]">chrome.storage.sync</code>, cookies, or <code className="text-brand-light font-mono text-[13px]">localStorage</code>. The exceptions are in <code className="text-brand-light font-mono text-[13px]">chrome.storage.session</code>, which is held in memory and cleared when Chrome closes: a &ldquo;Not now&rdquo; flag and, from 1.14.0, a new account&apos;s email address while it waits for the code from its confirmation email.</Li>
              <Li>API keys (BYOK mode) are encrypted with AES-256-GCM through the Web Crypto API before being written to storage. The random key that encrypts them is stored alongside them, so this keeps the key from being read at a glance, not from someone with access to your browser profile. The plaintext key exists in memory only for the duration of a single API call.</Li>
              <Li>Resume text, the PDF or Word file you uploaded (if any) and cover letter history are stored unencrypted in your browser&apos;s local storage, in every mode. In Hosted mode the copies on our server are encrypted; the local copies stay on your device.</Li>
              <Li>From version 1.12.0, links you edit under Settings for the right-click menu are stored unencrypted in your browser&apos;s local storage and never sent to our server.</Li>
            </Ul>

            <H3>Server-side storage</H3>
            <Ul>
              <Li>Resume text, a parsed copy of its structure, any name you give a resume and, on Hosted Pro, your Word file are encrypted with AES-256-GCM before being stored in our Supabase Postgres database. The encryption key is derived from a server-side secret. Plaintext resume text is never persisted to disk.</Li>
              <Li>Cover letters and tailored resumes (Pro mode) and the descriptions of the postings you generate for or paste in (every Hosted account) are encrypted with AES-256-GCM before storage. The job title, company, posting address, employer&apos;s logo address, dates and application stage (every Hosted account), and each tailored resume&apos;s ATS match score and missing keywords (Pro mode), are stored unencrypted so you can search and filter them. Your resume's file name and upload date are stored unencrypted too.</Li>
              <Li>Rate-limit counters (all modes) hold only a keyed hash of an IP address, or a hash of your account ID when a new resume is read, a support message is sent or you add a job, and a counter not updated for two days is deleted at the next cleanup.</Li>
              <Li>All data in transit is protected by TLS 1.2 or higher (enforced by Supabase and Vercel).</Li>
              <Li>Database access is protected by Supabase Row-Level Security policies. Users can only access their own data rows.</Li>
              <Li>The Supabase service-role key (which bypasses RLS) is used only on our servers (the backend functions and the Stripe webhook) and is never exposed to clients.</Li>
            </Ul>

            <H2 id="third-parties">Third-Party Services</H2>
            <P>
              Cover Me integrates with the following third-party services. Each service receives only
              the data necessary for its function.
            </P>

            <div className="space-y-4">
              {[
                {
                  name: 'Anthropic',
                  url: 'https://www.anthropic.com/privacy',
                  when: 'BYOK mode (Claude provider), Hosted mode (our key) and the website ATS checker',
                  receives: 'Your resume text, the job posting data, any facts you add, and the question (with any change you ask for and the answer it changes) when you ask for an answer to an application question, and the opening sentence and closing paragraph of your five most recent letters with each cover letter request. In Hosted mode, also your resume on its own when you upload a new one (or on your first tailor, if it hasn\'t been read yet), and in BYOK mode the first time you tailor after uploading one, so its structure can be read. In BYOK mode, requests are made with your own API key and are subject to your agreement with Anthropic. In Hosted mode, requests are made with our key. On the website ATS checker, the posting and resume you check, sent with a key used only for that tool.',
                },
                {
                  name: 'OpenAI',
                  url: 'https://openai.com/policies/privacy-policy',
                  when: 'BYOK mode only (OpenAI provider)',
                  receives: 'Your resume text, the job posting data, any facts you add and the question (with any change you ask for and the answer it changes) when you ask for an answer to an application question, the opening sentence and closing paragraph of your five most recent letters with each cover letter request, plus your resume on its own the first time you tailor after uploading it, to read its structure. Requests use your own API key and are subject to your agreement with OpenAI.',
                },
                {
                  name: 'Supabase',
                  url: 'https://supabase.com/privacy',
                  when: 'Every mode (reading job postings, from version 1.3.0, and site requests and bug reports when you press the button), the website ATS checker when you run a check; everything else Hosted mode only',
                  receives: 'Copies of the job pages you ask us to read, which are processed and not stored, site requests and bug reports, passed on to PostHog and not stored, the posting and resume you check on the website ATS checker, passed on to Anthropic and not stored, and rate-limit counters keyed by a hash of your IP address. In Hosted mode also: the job details (the ones listed under Application history are stored); any facts you add, the application question when you ask for an answer (not stored), the opening sentence and closing paragraph of your five most recent letters with each cover letter request (not stored) and, when you regenerate, the previous tailored resume, sent with each generation request (not stored, except Pro history); messages from the dashboard\'s support form, passed on to Resend and not stored; email address, hashed password (email sign-in only), encrypted resume text, the encrypted description of each posting you generate for or paste in, encrypted cover letters and tailored resumes with the unencrypted fields that go with them (Pro), your encrypted Word file and which tailored resumes were made from it (Pro), your resume\'s file name and upload date, your Stripe customer ID, your Google name, picture link and account ID, session tokens, generation and answer counts, whether and when you opted out of usage counts, when you removed the extension (if you were signed in), the sites you asked to hear back about with your account ID, and the account-keyed counter used when a new resume is read, a support message is sent or you add a job (see Information We Collect for each). Supabase Auth also records the IP address and browser of each signed-in session, kept with your account. Supabase hosts our backend functions, authentication system and database, and keeps standard request logs (IP address, browser, time, and the address requested, which can include a dashboard search) for a short period.',
                },
                {
                  name: 'Cloudflare Turnstile',
                  url: 'https://www.cloudflare.com/privacypolicy/',
                  when: 'The website ATS checker only, once you start typing or pick a file there',
                  receives: 'Your IP address, browser details and signals about how the page is used, so Turnstile can tell people from bots. It never receives your posting or resume. No other page on cover-me.dev loads it.',
                },
                {
                  name: 'Google',
                  url: 'https://policies.google.com/privacy',
                  when: 'If you choose "Continue with Google", and, before version 1.3.0, whenever the popup opens',
                  receives: 'Google confirms who you are and sends us your email address, name, profile picture link and Google account ID. We use the email address to create and sign in to your account, and show the picture as your account avatar in the extension and on the dashboard. Your browser loads the picture from Google\'s servers. The name is stored with your account but not used. We never see your Google password. Versions before 1.3.0 load the popup\'s fonts from Google Fonts, so Google receives your IP address and browser details each time the popup opens; from 1.3.0 the fonts ship inside the extension.',
                },
                {
                  name: 'Stripe',
                  url: 'https://stripe.com/privacy',
                  when: 'When you click Upgrade, and for Pro subscribers',
                  receives: 'Your email address and Cover Me account ID when you start checkout, then the payment information you enter on Stripe\'s page (card details, billing address), and the reason you give if you cancel there. Stripe processes all payments. Its notifications to our website include the checkout details it holds (such as your email, name and billing country or postal code) and any cancellation reason; we keep only a customer ID, your subscription status and, if your reason is that you got a job, the date. We never see or store your raw card details.',
                },
                {
                  name: 'Resend',
                  url: 'https://resend.com/legal/privacy-policy',
                  when: 'Hosted mode, when we email you or you message support',
                  receives: 'Your email address and the email itself: account emails (confirming your address, resetting your password, changing your email), the install link if you sign up on a phone, the one getting-started reminder after signup, the one email saying Cover Me now reads a site you asked to hear back about, and product updates if you agreed to them; and messages you send from the dashboard\'s support form. Resend delivers them for us and keeps a delivery log.',
                },
                {
                  name: 'Vercel',
                  url: 'https://vercel.com/legal/privacy-policy',
                  when: 'Anyone who visits cover-me.dev',
                  receives: 'Standard web server access logs (IP address, browser, requested URL) for every page of cover-me.dev. Vercel also runs the website\'s server code: for anyone signed in to the dashboard it reads your email, profile picture link, sign-up date, plan, generation count and whether the install link was emailed from our backend to build the page; for signed-in users it passes your saved applications (the job details, including the posting\'s description, and on Pro your cover letters and tailored resumes) from our backend to your browser, and passes any job you add on the dashboard, with the description if you pasted one, from your browser to our backend; and it receives Stripe\'s billing notifications (your customer ID, subscription status, the checkout details Stripe holds and any cancellation reason). It stores none of these.',
                },
                {
                  name: 'ChatFeatured',
                  url: 'https://chatfeatured.com/privacy-policy',
                  when: 'When an AI or search engine crawler (such as GPTBot, ClaudeBot, PerplexityBot or Googlebot) requests a page of cover-me.dev. Never for requests from people.',
                  receives: 'Vercel\'s access log line for each crawler request: the time, the page address, the crawler\'s user agent and IP address, and the response status. Vercel drops every request whose browser doesn\'t name a known crawler before anything is sent, so visits from people never reach ChatFeatured. We use it to see which pages AI tools read.',
                },
                {
                  name: 'YouTube (Google)',
                  url: 'https://policies.google.com/privacy',
                  when: 'Only if you play one of the videos on the cover-me.dev home page',
                  receives: 'Nothing until you press play: the video previews are images served by cover-me.dev. When you press play, the video loads from YouTube\'s privacy-enhanced mode (youtube-nocookie.com), and Google receives your IP address and browser details and may store data in your browser, under its own privacy policy.',
                },
                {
                  name: 'Sentry',
                  url: 'https://sentry.io/privacy/',
                  when: 'Visitors to cover-me.dev, Hosted mode requests to our server, and subscribers whose plan change fails to save. Never the extension itself, and never BYOK requests to our server.',
                  receives: 'From the website: error reports and page-load timing, with the error, page URL, browser and operating system, a rough location (country and city) that Sentry works out from your IP address without storing the address, and your user ID if you are signed in. Form contents, cookies, and email addresses are removed before sending. From our server: an error report when a Hosted mode request fails, with the error, which part of the server failed, the time, and your account ID, and a report when a plan change from Stripe fails to save, with the Stripe event ID and no payment details. Server error reports never contain your resume, letters, added context, job or company details, file names, or posting addresses.',
                },
                {
                  name: 'PostHog',
                  url: 'https://posthog.com/privacy',
                  when: 'Visitors to the public pages of cover-me.dev (not the extension, and not signed-in pages), anyone who answers the uninstall survey, anyone who presses Request this site or Report bug in the extension, clicks where our server reads no job page, and Hosted accounts that have not opted out of usage counts',
                  receives: 'A count of each page visit: the page address with only its campaign tags (such as utm_ parameters; ad click IDs are blanked first), the referring site, browser details (browser, operating system, device type, screen size, language) and time zone, plus a count of clicks on links to our Chrome Web Store page with the link\'s label, a count of each ATS checker run with whether the AI check or the word match ran and the score, never the posting or resume, a count of each press of a Create a free account button on a phone with which button it was, and a count of each press of a Send to computer button on a phone with which button it was, never who the link went to, and a count of each time the install link from our emails is opened, with whether it was on a phone or a computer and which email it came from. Requests go through cover-me.dev. Your IP address is used only to make a daily visitor hash and is not stored, nor is any location derived from it. No cookies or browser storage are used, and visits are not linked to your account. If you answer the uninstall survey: your answers, your comment, the extension version and, if you were signed in, your Cover Me account ID. For site requests and bug reports, in any mode, under a random ID: the site name, or for a bug report the page address, the part of the extension that tried to read it, the error and the extension version. For clicks where our server reads no job page, under a random ID: the site name of each page and the part of the extension that tried to read it. For Hosted accounts that have not opted out: usage counts with your Cover Me account ID, your plan and the features and options you used, never your resume, letters, added context, job or company details, file names or posting addresses.',
                },
              ].map((svc) => (
                <div key={svc.name} className="bg-surface border border-border rounded-[10px] px-5 py-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[14px] font-bold text-foreground">{svc.name}</span>
                    <a
                      href={svc.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[12px] text-brand-light hover:text-foreground transition-colors"
                    >
                      Privacy Policy <ArrowUpRightIcon size={11} className="-translate-y-px" aria-hidden="true" />
                    </a>
                  </div>
                  <p className="text-[12.5px] text-muted-foreground mb-1">
                    <span className="text-foreground font-medium">When used:</span> {svc.when}
                  </p>
                  <p className="text-[12.5px] text-muted-foreground">
                    <span className="text-foreground font-medium">Data received:</span> {svc.receives}
                  </p>
                </div>
              ))}
            </div>

            <H2 id="retention">Data Retention</H2>
            <Ul>
              <Li><strong className="text-foreground">BYOK mode:</strong> Your resume, API key and history stay on your device, and we hold no copy of them. You can delete them at any time by removing the extension or clearing extension storage in Chrome settings. The only BYOK data on our side are the rate-limit counters and Supabase&apos;s request logs described above.</Li>
              <Li><strong className="text-foreground">Hosted account data:</strong> Your account, resume, and application history (the job details, and on Pro your cover letters and tailored resumes) are retained for as long as your account is active. You can delete an application from your dashboard at any time, and on Pro you can also delete one cover letter or tailored resume on its own. You can delete your account at any time from Settings in your dashboard, which deletes all of this at once. You can also ask us by email at <a href={`mailto:${CONTACT_EMAIL}`} className="text-brand-light hover:text-foreground transition-colors">{CONTACT_EMAIL}</a>, and we will permanently delete all your data within 30 days of a verified deletion request, apart from the usage counts and uninstall survey answers in PostHog and the error reports in Sentry described below.</Li>
              <Li><strong className="text-foreground">Generation count records:</strong> Kept for as long as your account exists, because the free allowance counts generations over the life of the account. They are deleted with your account.</Li>
              <Li><strong className="text-foreground">PostHog:</strong> PostHog keeps everything we send it, including usage counts and uninstall survey answers, for up to two years. Deleting your account doesn&apos;t remove them sooner.</Li>
              <Li><strong className="text-foreground">Sentry:</strong> Sentry keeps error reports from the website and our server for up to 90 days. Deleting your account doesn&apos;t remove them sooner.</Li>
              <Li><strong className="text-foreground">Requests to hear back about a site:</strong> Deleted when we send the email, when you ask us to delete it, or after 12 months, whichever comes first. Deleting your account deletes them too.</Li>
              <Li><strong className="text-foreground">Rate-limit counters:</strong> A counter not updated for two days is deleted at the next cleanup, which runs during later requests.</Li>
              <Li><strong className="text-foreground">Stripe billing records:</strong> Deleting your account also deletes your Stripe customer record, which holds your email and saved card. Stripe retains transaction records as required by financial regulations, and we cannot delete those.</Li>
            </Ul>

            <H2 id="your-rights">Your Rights</H2>
            <P>
              Depending on your jurisdiction, you may have the following rights regarding your personal data:
            </P>
            <Ul>
              <Li><strong className="text-foreground">Access:</strong> Request a copy of all data we hold about you.</Li>
              <Li><strong className="text-foreground">Correction:</strong> Request correction of inaccurate data.</Li>
              <Li><strong className="text-foreground">Deletion:</strong> Delete your account and all associated data yourself from Settings in your dashboard, or ask us to. Usage counts and uninstall survey answers in PostHog, and error reports in Sentry, stay until those services delete them (see Data Retention).</Li>
              <Li><strong className="text-foreground">Portability:</strong> Request your data in a machine-readable format.</Li>
              <Li><strong className="text-foreground">Objection:</strong> Object to processing of your data.</Li>
              <Li><strong className="text-foreground">Restriction:</strong> Request restriction of processing while a dispute is resolved.</Li>
            </Ul>
            <P>
              To exercise any of these rights, email{' '}
              <a href={`mailto:${CONTACT_EMAIL}`} className="text-brand-light hover:text-foreground transition-colors">
                {CONTACT_EMAIL}
              </a>. We will respond within 30 days. We may need to verify your identity before processing a request.
            </P>

            <H2 id="limited-use">Limited Use Statement</H2>
            <P>
              Cover Me&apos;s use of information received from Chrome extension APIs, browser storage,
              and user-provided data is limited to the practices disclosed in this Privacy Policy.
              Specifically:
            </P>
            <Ul>
              <Li>Data collected is used solely to provide and improve the features you explicitly request: reading a job posting, tailoring your resume to it, and writing a cover letter.</Li>
              <Li>We do not use data to develop, improve, or train AI or machine learning models. We pass it to third-party AI APIs (Anthropic, or OpenAI with your own key) only as part of a request you make; each provider handles API data under its own terms, linked above. From version 1.3.0, requests made with your own OpenAI key ask OpenAI not to store them.</Li>
              <Li>We do not use data for personalised advertising or retargeting of any kind.</Li>
              <Li>We do not sell or transfer user data to third parties for purposes unrelated to providing the Cover Me service.</Li>
              <Li>We do not allow humans to read user-generated content (resumes, cover letters, job postings) except with explicit user consent, for security and fraud prevention, to meet legal obligations, or in aggregate anonymised form.</Li>
              <Li>We do not use data to determine creditworthiness or for lending decisions.</Li>
            </Ul>
            <div className="bg-surface border border-[rgba(99,102,241,0.25)] rounded-[10px] px-5 py-4 mt-4">
              <p className="text-[14px] text-muted-foreground leading-[1.8]">
                The use of information received from Chrome extension APIs will adhere to the{' '}
                <a
                  href="https://developer.chrome.com/docs/webstore/program-policies/user-data-faq/"
                  target="_blank"
                  rel="noreferrer"
                  className="text-brand-light hover:text-foreground transition-colors"
                >
                  Chrome Web Store User Data Policy
                </a>
                , including the Limited Use requirements.
              </p>
            </div>

            <H2 id="children">Children&apos;s Privacy</H2>
            <P>
              Cover Me is not directed at children under the age of 13. We do not knowingly collect
              personal information from children under 13. If you believe we have inadvertently collected
              such information, please contact us immediately and we will delete it.
            </P>

            <H2 id="changes">Changes to This Policy</H2>
            <P>
              We may update this Privacy Policy from time to time. When we do, we will update the
              effective date at the top of this page. For material changes, we will notify Hosted mode
              users by email or with a notice in the extension or on the dashboard. Continued use of Cover Me after a policy change constitutes acceptance of
              the updated policy.
            </P>
            <P>
              Because Cover Me is open source, all historical versions of this policy are visible in the
              public GitHub repository commit history.
            </P>

            <H2 id="contact">Contact</H2>
            <P>
              If you have any questions about this Privacy Policy, wish to exercise your data rights, or
              want to report a security concern, please contact:
            </P>
            <div className="bg-surface border border-border rounded-[10px] px-5 py-4">
              <p className="text-[15px] font-bold text-foreground mb-1">Lincoln Laylor</p>
              <p className="text-[14px] text-muted-foreground mb-1">Cover Me</p>
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="text-brand-light hover:text-foreground transition-colors text-[14px]"
              >
                {CONTACT_EMAIL}
              </a>
            </div>

            <div className="mt-16 pt-8 border-t border-border">
              <p className="text-[12.5px] text-muted-foreground">
                Cover Me is open-source software released under the MIT License.
                The source code is available at{' '}
                <a
                  href="https://github.com/TheLinc/cover-me"
                  target="_blank"
                  rel="noreferrer"
                  className="text-brand-light hover:text-foreground transition-colors"
                >
                  github.com/TheLinc/cover-me
                </a>
                .
              </p>
            </div>

          </main>
        </div>
      </div>
      <SiteFooter />
    </div>
  )
}
