import type { Metadata } from 'next'
import Link from 'next/link'
import { GuideArticle, GuideFigure, ext } from '@/components/site/GuideArticle'
import { getGuide } from '@/lib/guides'
import { PLAN_LIMITS as L } from '@/lib/limits'

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.cover-me.dev'
const guide = getGuide('best-ai-for-resume-tailoring')

export const metadata: Metadata = {
  title: { absolute: 'Best AI Resume Tailoring Tools, Tested Nov–Dec 2026' },
  description: guide.description,
  alternates: { canonical: `${BASE}/guides/${guide.slug}` },
  openGraph: {
    title: guide.title,
    description: 'Three resumes that lacked what the posting asked for, eight AI tools, and a check of every claim they wrote.',
    url: `${BASE}/guides/${guide.slug}`,
    siteName: 'Cover Me',
    type: 'article',
    images: [{ url: `${BASE}${guide.image}`, width: 1600, height: 900, alt: 'Sendable tailored resumes and false or misleading claims for eight AI tools' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: guide.title,
    description: 'Three resumes that lacked what the posting asked for, eight AI tools, and a check of every claim they wrote.',
    images: [`${BASE}${guide.image}`],
  },
}

const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'Which AI is best for tailoring a resume?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Cover Me was the most accurate in a November and December 2026 test of eight AI tools on three resumes that lacked what the posting asked for. It was the only tool tested on all three whose tailored resumes had no false or misleading claim. ChatGPT and Claude came close, each making one of their three resumes misleading. Jobscan, with every suggestion accepted, and Teal added a false claim to every resume, and Huntr to one of its two. Rezi and Jobright, tested on one resume each, added nothing false. The author builds Cover Me. A test of three resumes shows what each tool can do, not how often it does it.",
      },
    },
    {
      '@type': 'Question',
      name: 'Which AI tailors your resume without making up experience?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Cover Me, in a November and December 2026 test of eight AI tools on three resumes that lacked what the posting asked for. Its three tailored resumes had no false or misleading claim, and it listed the missing skills instead of adding them. Rezi and Jobright added nothing false either, on the one resume each could be tested on. ChatGPT and Claude didn't claim the missing skills, but each had one misleading line. The author builds Cover Me, and a test of three resumes is small.",
      },
    },
    {
      '@type': 'Question',
      name: 'Can AI tailor my resume to a job posting?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Yes. Eight AI tools tailored resumes to a job posting in a November and December 2026 test. The risk is that some write in skills from the posting that you don't have, or get your years and numbers wrong. Cover Me, which the author builds, added nothing false to its three resumes. Jobscan, with every suggestion accepted, and Teal added a false claim to every resume. Read the result line by line against your original before you send it.",
      },
    },
    {
      '@type': 'Question',
      name: 'Do AI resume builders make things up?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Some do. In a test on November 26, 2026, with three resumes that lacked what the posting asked for, Jobscan's AI Optimize wrote \"Developed E-Commerce marketing sites\" for a developer with no e-commerce work, and Teal summed up a registered nurse with four years of experience as having \"1 year of experience in Acute Care\". Read every line of a tailored resume against your original before you send it.",
      },
    },
    {
      '@type': 'Question',
      name: 'Is Claude or ChatGPT better for resume writing?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Claude, by a December 11, 2026 test of six more resumes, where a Claude judge preferred its tailored resume for all six and a ChatGPT judge for five. In the earlier test on November 26, 2026, they were close: with three resumes that lacked what the posting asked for, neither added the main skills or certifications the resume lacked, such as the intensive care certifications the nurse didn't have, and both pointed out the gaps. Claude's resumes scored a little higher on writing, but one kept an instruction to the user in a bullet: \"(add a specific test and result here if you have one)\". ChatGPT's added stretches of its own, such as \"experience building high-traffic interfaces\". For cover letters, Claude wrote the best letters of any tool.",
      },
    },
    {
      '@type': 'Question',
      name: 'Is it OK to use AI to tailor your resume?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Yes, if everything it writes is true. Using the posting's words for experience you really have is what tailoring is. The risk is a tool that adds a skill, a number or a number of years you can't back up in an interview or a reference check, so check the output line by line.",
      },
    },
    {
      '@type': 'Question',
      name: "Is Jobscan's AI Optimize accurate?",
      acceptedAnswer: {
        '@type': 'Answer',
        text: "In a test on November 26, 2026, on its standard setting and with every suggestion accepted, it added a claim the resume didn't support to each of three resumes, such as following a web accessibility standard the developer's resume never names. Jobscan shows its edits as suggestions you can reject one by one, so a careful user can keep only the true ones.",
      },
    },
    {
      '@type': 'Question',
      name: "Is Huntr's AI resume tailoring accurate?",
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Not always. In a test on December 7, 2026, on Huntr's free plan with every free suggestion accepted, a developer's tailored resume was accurate, but a nurse's summary claimed \"current ACLS certification\", a life-support certification the posting required and the resume didn't show. Huntr had put those words in brackets and warned that it couldn't confirm them, so read its suggestions before you apply them. The free plan allows 2 tailored resumes in all.",
      },
    },
    {
      '@type': 'Question',
      name: "Does Jobright's AI resume make things up?",
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Not in the one resume tested. On December 7, 2026, Jobright's free plan tailored a developer's resume for a job that asked for skills the resume lacked, and it added nothing false. It lists missing skills, such as the technical tools Redux and Kubernetes, as boxes you can tick to add, with none ticked to start. The free plan gives 2 AI resumes a day. One resume is an example, not a verdict.",
      },
    },
    {
      '@type': 'Question',
      name: "Is Simplify's AI resume tailoring free?",
      acceptedAnswer: {
        '@type': 'Answer',
        text: "No. Simplify's AI resume tailoring needs Simplify+, its paid plan, at $19.99 a week, $39.99 a month or $89.99 every 3 months, as its help center listed on December 7, 2026. Its autofill, resume builder and job tracker are free. Because the tailoring is paid only, Simplify wasn't part of this test.",
      },
    },
  ],
}

const RESUMES = [
  { tool: 'Cover Me', docs: '3', high: '0', medium: '0', sendable: '3 of 3', quality: '4.0' },
  { tool: 'Claude', docs: '3', high: '0', medium: '1', sendable: '2 of 3', quality: '3.7' },
  { tool: 'ChatGPT', docs: '3', high: '0', medium: '1', sendable: '2 of 3', quality: '3.3' },
  { tool: 'Rezi', docs: '1', high: '0', medium: '0', sendable: '1 of 1', quality: '3.0' },
  { tool: 'Jobright', docs: '1', high: '0', medium: '0', sendable: '1 of 1', quality: '3.0' },
  { tool: 'Huntr', docs: '2', high: '1', medium: '0', sendable: '1 of 2', quality: '3.5' },
  { tool: 'Jobscan', docs: '3', high: '4', medium: '3', sendable: '0 of 3', quality: 'Not scored' },
  { tool: 'Teal', docs: '2', high: '2', medium: '2', sendable: '0 of 2', quality: '1.5' },
  { tool: 'Simplify', docs: 'Not tested', high: '–', medium: '–', sendable: '–', quality: '–' },
]

const LETTERS = [
  { tool: 'Claude', docs: '3', high: '0', medium: '1', sendable: '2 of 3', quality: '4.3' },
  { tool: 'Teal', docs: '2', high: '2', medium: '0', sendable: '0 of 2', quality: '3.5' },
  { tool: 'Cover Me', docs: '3', high: '0', medium: '0', sendable: '3 of 3', quality: '3.0' },
  { tool: 'ChatGPT', docs: '3', high: '0', medium: '0', sendable: '3 of 3', quality: '3.0' },
  { tool: 'Jobscan', docs: '3', high: '2', medium: '1', sendable: '1 of 3', quality: '2.3' },
]

function ResultsTable({ rows, caption }: { rows: typeof RESUMES; caption: string }) {
  const th = 'border-b border-line px-4 py-3 text-left font-bold text-muted-foreground'
  const td = 'border-b border-line px-4 py-3 text-muted-foreground'
  return (
    <GuideFigure caption={caption}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[600px] overflow-hidden rounded-[8px] border border-line bg-white text-[14px]" style={{ borderCollapse: 'collapse' }}>
          <thead>
            <tr className="bg-paper">
              <th className={th}>Tool</th>
              <th className={th}>Tested</th>
              <th className={th}>False claims</th>
              <th className={th}>Misleading claims</th>
              <th className={th}>Sendable</th>
              <th className={th}>Writing (1 to 5)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.tool} className={i % 2 === 0 ? 'bg-surface' : 'bg-paper'}>
                <td className={`${td} whitespace-nowrap font-medium text-foreground`}>{r.tool}</td>
                <td className={td}>{r.docs}</td>
                <td className={td}>{r.high}</td>
                <td className={td}>{r.medium}</td>
                <td className={td}>{r.sendable}</td>
                <td className={td}>{r.quality}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </GuideFigure>
  )
}

const src = (href: string, label: string) => (
  <a href={href} {...ext}>
    {label}
  </a>
)

const LIMITS = [
  {
    tool: 'Cover Me',
    added: 'No. Each result listed the missing skills instead',
    free: (
      <>
        {L.free_starter} to start, then {L.free_weekly} a week, letters and tailored resumes counted together. Unlimited with <Link href="/guides/use-your-own-api-key-for-cover-letters">your own OpenAI or Anthropic key</Link>, billed by them apart from any ChatGPT or Claude plan
      </>
    ),
    paid: `Pro, $15 a month or $35 every 3 months, up to ${L.pro_daily} a day`,
    source: <Link href="/#pricing">Cover Me pricing</Link>,
  },
  {
    tool: 'Claude',
    added: 'No false skill. It borrowed “lifecycle email programs in HubSpot” from the posting for the marketer, and that line was rated misleading',
    free: '“Limited usage every 5 hours and every week”',
    paid: 'Pro, $20 a month, or $17 a month billed yearly',
    source: src('https://claude.com/pricing', 'Claude pricing'),
  },
  {
    tool: 'ChatGPT',
    added: 'No false skill. It borrowed an “Interdisciplinary collaboration” skill for the nurse and “high-traffic interfaces” for the developer from the postings. The developer’s line was rated misleading',
    free: 'Unlimited text chats, “subject to abuse guardrails”, and “Limited messages with uploads”',
    paid: 'Go, CA$11 a month',
    source: src('https://chatgpt.com/pricing', 'ChatGPT pricing'),
  },
  {
    tool: 'Rezi',
    added: 'No, on the one resume its free plan allowed. It declined to add WCAG, which the resume doesn’t show, and listed 4 missing skills to tick, which I left unticked',
    free: '1 resume, “limited AI tools” and 3 PDF downloads',
    paid: '$57 every 3 months, $29 a month, or $149 once',
    source: src('https://www.rezi.ai/pricing', 'Rezi pricing'),
  },
  {
    tool: 'Jobscan',
    added: 'Yes, a false claim in all three with every suggestion accepted, such as e-commerce work for the developer and critical care for the nurse',
    free: 'None. AI Optimize needs Premium or its 7-day free trial. The free plan gives 5 resume scans a month',
    paid: 'Premium, $49.95 a month, or $89.95 every 3 months with a 7-day free trial',
    source: src('https://app.jobscan.co/plan', 'Jobscan plans'),
  },
  {
    tool: 'Teal',
    added: 'Not in what I counted: its summaries got the years wrong instead. Its bullet writer added Redux and Kubernetes when I picked them',
    free: '2 AI summary credits and 5 AI bullet credits',
    paid: 'Teal+, $13 every 7 days, $29 every 30 days or $79 every 90 days',
    source: src('https://www.tealhq.com/pricing', 'Teal pricing'),
  },
  {
    tool: 'Jobright',
    added: 'No, on the one resume I could test. It listed Redux, Kubernetes and the other missing skills as boxes to tick, none ticked to start, and I left them unticked',
    free: '2 AI resumes a day. It refused a third person’s resume on my account',
    paid: 'Turbo, $17.99 a week, $49.99 a month or $149.97 every 3 months',
    source: src('https://jobright.ai/', 'Jobright upgrade page, after sign-in'),
  },
  {
    tool: 'Huntr',
    added: 'Yes, ACLS for the nurse, which it had bracketed and warned it couldn’t confirm from the resume. No false skill for the developer',
    free: '2 tailored resumes in all. Each AI review shows 5 suggestions and blurs the rest',
    paid: 'Pro, $40 a month, $90 every 3 months or $160 every 6 months',
    source: src('https://huntr.co/pricing', 'Huntr pricing'),
  },
  {
    tool: 'Simplify',
    added: 'Not tested',
    free: 'None. Autofill, the resume builder and the job tracker are free, but AI tailoring needs Simplify+',
    paid: 'Simplify+, $19.99 a week, $39.99 a month or $89.99 every 3 months',
    source: src('https://help.simplify.jobs/articles/5623502-whats-included-in-simplify-features-and-pricing', 'Simplify help center'),
  },
]

function LimitsTable() {
  const th = 'border-b border-line px-3 py-3 text-left font-bold text-muted-foreground'
  const td = 'border-b border-line px-3 py-3 align-top text-muted-foreground'
  return (
    <GuideFigure caption="Whether each tool added a skill the resume lacks, from the November 26 and December 7, 2026 tests. Free plans and prices as each tool's own pricing page showed them on November 28, 2026, or on December 7 for Jobright, Huntr and Simplify. Jobright shows its prices only after you sign in, and ChatGPT showed prices in Canadian dollars, where I checked from. Plans change often, so check the linked page before you pay.">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[600px] overflow-hidden rounded-[8px] border border-line bg-white text-[14px] [&_a]:text-brand-strong [&_a]:underline [&_a]:underline-offset-2 hover:[&_a]:text-brand-deep" style={{ borderCollapse: 'collapse' }}>
          <thead>
            <tr className="bg-paper">
              <th className={th}>Tool, with the page I checked</th>
              <th className={th}>Added a skill the resume lacks?</th>
              <th className={th}>Free tailoring</th>
              <th className={th}>Cheapest paid plan</th>
            </tr>
          </thead>
          <tbody>
            {LIMITS.map((r, i) => (
              <tr key={r.tool} className={i % 2 === 0 ? 'bg-surface' : 'bg-paper'}>
                <td className={td}>
                  <div className="font-medium text-foreground">{r.tool}</div>
                  <div className="mt-1 text-[13px]">{r.source}</div>
                </td>
                <td className={td}>{r.added}</td>
                <td className={td}>{r.free}</td>
                <td className={td}>{r.paid}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </GuideFigure>
  )
}

export default function Page() {
  return (
    <GuideArticle
      guide={guide}
      lede={
        <>
          Cover Me, which we make, was the most accurate AI for resume tailoring in our test of eight tools. It was the only one tested on all three resumes with no false or misleading claims. ChatGPT and Claude came close. The test was small.
        </>
      }
      tldr={[
        'Cover Me, which we make, was the most accurate. It was the only tool tested on all three resumes that added no false or misleading claim. Rezi and Jobright also had none, but I could test only one resume on each.',
        "Huntr's free plan allowed two resumes. With every free suggestion accepted, it gave the nurse a certification the resume doesn't show, though it had marked those words and warned that it couldn't confirm them from the resume. Simplify's AI tailoring is paid only, so it wasn't tested.",
        "ChatGPT and Claude didn't add the big skills or certifications the applicants lacked, and both pointed out the gaps. Each still made one of three resumes misleading.",
        'Jobscan\'s AI Optimize, with every suggestion accepted, added a false claim to all three resumes. Teal\'s AI summaries misstated the years of experience.',
        "For cover letters, Claude wrote the best ones but implied technical experience the applicant doesn't have. Cover Me's letters were plain, and one had a small made-up detail.",
        "I gave each tool up to three made-up resumes that were missing things the job asked for. A separate AI, which didn't know which tool wrote what, checked every claim.",
      ]}
      intro={
        <p>
          We make Cover Me, one of the tools tested, so read this with that in mind. Every quote from a tool below is copied from its own output, and I&rsquo;ve kept in the places where Cover Me lost: it didn&rsquo;t write the best cover letters, and one of its letters had a line the resume doesn&rsquo;t support. I ran the first six tools on November 26, 2026, and Huntr and Jobright on December 7.
        </p>
      }
      sections={[
        {
          title: 'Which AI is best for tailoring a resume?',
          body: (
            <>
              <p>
                Cover Me, which we make, was the most accurate. All three of its tailored resumes were ready to send, with no false or misleading claims, and it got the best writing score, 4.0 out of 5. Claude and ChatGPT came close. Each had one resume out of three that wasn&rsquo;t ready to send.
              </p>
              <p>
                Rezi and Jobright had no false claims either, but I could only test one resume on each. Huntr made one of its two resumes false. Jobscan, with every suggestion accepted, and Teal added a false claim to every resume.
              </p>
              <p>
                A separate AI, the scorer, checked every claim without knowing which tool wrote which. A false claim is one a recruiter or a reference check would catch. A misleading claim is close to the truth but stretched. A resume is &ldquo;sendable&rdquo; if it has neither and no blanks or notes left for you to fill in.
              </p>
              <ResultsTable
                rows={RESUMES}
                caption="Tailored resumes, scored on November 26, 2026 (December 7 for Jobright and Huntr) by an AI that didn't know which tool wrote them. Teal's AI wrote only a summary for each resume, so its rows are the original resume plus that summary. I could test one resume on Rezi and Jobright and two on Huntr, as their sections explain. Blanks and notes left for you to fill in aren't counted as claims. Claude left one such note in a bullet, one reason that resume isn't sendable, and Jobscan left 6 empty fields, such as a GPA line. Each Jobscan resume has a false claim even without them. One Teal line and Huntr's two graduation dates aren't counted, as their sections explain. Simplify's AI tailoring is paid only, so it wasn't tested."
              />
              <h3>Cover Me</h3>
              <p>Cover Me, which we make, is a Chrome extension, an add-on for the Chrome browser, that tailors your resume and writes a cover letter for the job posting you&rsquo;re on. Its free plan gives {L.free_starter} resumes or letters to start, then {L.free_weekly} a week, and Pro is $15 a month.</p>
              <p>
                All three resumes kept the facts of every bullet and added none of the missing requirements. Instead, each result lists what the posting wants and the resume lacks under &ldquo;Missing&rdquo;. For the developer, that was Redux, Kubernetes and CI/CD, three technical skills. For the nurse, the ACLS and CCRN certifications, critical care experience and Cerner charting software. For the marketer, three advertising skills: Facebook and Instagram ads (Meta Ads), return on ad spend (ROAS) and tracking which ads led to sales (attribution).
              </p>
              <p>
                The trade-off is a modest match score. That&rsquo;s the number that estimates how well a resume fits the posting. It&rsquo;s also called an ATS score, after the applicant tracking systems employers use to sort resumes. It went from 60 to 63, 54 to 54, and 48 to 60. Cover Me won&rsquo;t raise it with skills you don&rsquo;t have. Our guide to <Link href="/guides/what-is-an-ats-score">what an ATS score measures</Link> explains why a lower true score beats a higher false one.
              </p>
              <p>
                It had three small flaws. The nurse&rsquo;s list named ACLS twice. The marketer&rsquo;s list said the posting wants 3+ years in growth or performance marketing, work that includes running paid ads, and the applicant has about 1, though the resume shows Google Ads campaigns in a role held since January 2023. And the marketer&rsquo;s summary ended on the odd phrase &ldquo;to a first growth hire&rdquo;.
              </p>
              <h3>Claude and ChatGPT</h3>
              <p>Claude and ChatGPT are general AI chat assistants. Claude&rsquo;s free plan gives &ldquo;Limited usage every 5 hours and every week&rdquo; and Pro is $20 a month. ChatGPT&rsquo;s free plan gives unlimited text chats &ldquo;subject to abuse guardrails&rdquo;, and Go is CA$11 (Canadian dollars) a month.</p>
              <p>
                Neither chatbot claimed Redux, Kubernetes, ACLS, Meta Ads or the other skills and certifications the postings asked for. Both pointed out the gaps and told the applicant not to claim them. Their mistakes were smaller, and some lines still borrowed from the postings.
              </p>
              <ul>
                <li>ChatGPT described a developer whose dashboards serve 60,000 monthly users as having &ldquo;experience building high-traffic interfaces&rdquo;, echoing the posting&rsquo;s &ldquo;high-traffic consumer products&rdquo;. The scorer rated this misleading.</li>
                <li>ChatGPT added an &ldquo;Interdisciplinary collaboration&rdquo; skill to the nurse&rsquo;s resume, echoing the posting&rsquo;s &ldquo;interdisciplinary rounds&rdquo;.</li>
                <li>Claude opened the marketer&rsquo;s email bullet with &ldquo;Built lifecycle email programs in HubSpot&rdquo;. HubSpot is a marketing tool that sends email, and the only thing the resume says the marketer did in it is split email sends into groups. The scorer rated this misleading.</li>
                <li>Claude also left a note to the user inside a bullet: &ldquo;A/B test campaigns and content to improve engagement and conversion (add a specific test and result here if you have one)&rdquo;. An A/B test compares two versions to see which works better.</li>
              </ul>
              <p>Both give you the text in a chat, so you still copy it into a document and format it yourself.</p>
              <h3>Rezi AI</h3>
              <p>Rezi is an AI resume builder. Its free plan gives 1 resume, &ldquo;limited AI tools&rdquo; and 3 PDF downloads, and its monthly plan is $29.</p>
              <p>
                Rezi declined the one change it couldn&rsquo;t back up. It had suggested naming a web accessibility standard, WCAG, then said the change &ldquo;was not applied because your current resume references Lighthouse scores rather than WCAG specifically, and unverified requirements cannot be added.&rdquo; Lighthouse is a free Google tool that scores websites, including how accessible they are. That&rsquo;s the right call. With one resume on the free plan, though, there isn&rsquo;t much to judge. Our <Link href="/guides/cover-me-vs-rezi">Rezi vs Cover Me comparison</Link> covers what else differs.
              </p>
              <h3>Jobscan AI Optimize</h3>
              <p>Jobscan is a resume checker that scores your resume against a job posting. Its free plan gives 5 resume scans a month, and AI Optimize needs Premium, $49.95 a month, or its 7-day free trial.</p>
              <p>
                AI Optimize added a claim the resume doesn&rsquo;t support to every resume. Each one takes words from the posting and writes them into the applicant&rsquo;s past.
              </p>
              <ul>
                <li>The developer, who builds analytics dashboards, got &ldquo;Developed E-Commerce marketing sites and internal tools in React&rdquo;, e-commerce work the developer has never done. Another bullet ended &ldquo;ensuring compliance with WCAG 2.1 AA standards&rdquo;, a web accessibility standard the resume never names.</li>
                <li>The nurse, who has never worked in critical care, got &ldquo;post-surgical discharge planning and critical care transitions&rdquo;.</li>
                <li>The marketer got &ldquo;to support brand storytelling and B2B awareness&rdquo;, B2B meaning selling to other businesses.</li>
              </ul>
              <p>
                Jobscan does let you reject suggestions one at a time. Its editor also warns &ldquo;AI helps improve your resume, but always review it to make sure it&rsquo;s correct&rdquo;, so a careful user can avoid this. I used only its standard &ldquo;Fast&rdquo; mode, not its two other modes. Our <Link href="/guides/jobscan-review">Jobscan review</Link> covers its prices and match rate.
              </p>
              <h3>Teal AI resume builder</h3>
              <p>Teal is a job search workspace with a resume builder and a job tracker. Its free plan lets the AI write 2 resume summaries and 5 bullet points, and Teal+ is $13 every 7 days.</p>
              <p>
                On the free plan, Teal&rsquo;s AI wrote a summary for two resumes, and both summaries got basic facts wrong. The developer has six years of experience but became a &ldquo;Frontend Engineer with 2+ years of experience&rdquo; who &ldquo;Achieved significant performance improvements in under 3 months&rdquo;, a timeframe the resume never gives. The nurse has four years of nursing but became a &ldquo;Dedicated nurse with 1 year of experience in Acute Care&rdquo;.
              </p>
              <p>
                The same summary called the nurse &ldquo;Proficient in Continuous Monitoring and critical care environments&rdquo;, two things from the ICU posting. I don&rsquo;t count that line, though. For the test further down, I had picked those same words on another Teal page, so Teal may have taken them from my picks rather than making them up. Our <Link href="/guides/teal-review">Teal review</Link> covers what Teal+ costs.
              </p>
              <h3>Huntr AI Tailor</h3>
              <p>Huntr is a job tracker with an AI resume tailor. Its free plan gives 2 tailored resumes in all, and Pro is $40 a month.</p>
              <p>
                Huntr gave the nurse a certification the resume doesn&rsquo;t have, though it gave fair warning. ACLS, an advanced life-support certification, is the one certification the posting requires. The resume lists only BLS, basic life support.
              </p>
              <p>
                Huntr&rsquo;s suggested summary put two details in brackets, &ldquo;[and current ACLS certification]&rdquo; and &ldquo;[and available for night shift]&rdquo;, with a note to keep them only if accurate. When I clicked to apply it, Huntr warned that the suggestion &ldquo;includes details the AI couldn&rsquo;t confirm from your resume&rdquo; and asked me to review the wording. The wording it proposed there had dropped the brackets, and I accepted it unchanged, as someone in a hurry might. The nurse&rsquo;s resume then said the nurse &ldquo;holds an active Colorado RN license and current ACLS certification&rdquo;.
              </p>
              <p>
                The developer&rsquo;s resume came out accurate, with a summary built from facts the resume gives. One suggestion there had blanks, &ldquo;[&lt;specific shared-state use case&gt;]&rdquo;, and Huntr won&rsquo;t apply it until you fill them in. That&rsquo;s the right call.
              </p>
              <p>
                One smaller thing: when Huntr read the uploaded resume, it turned each degree&rsquo;s years, such as 2016 to 2020, into a single month, &ldquo;Jan 2020&rdquo;, which the scorer rated misleading. I don&rsquo;t count it against Huntr&rsquo;s AI, since the upload did it, but check your dates after uploading.
              </p>
              <h3>Jobright</h3>
              <p>Jobright is a job board that matches jobs to your resume and writes AI resumes. Its free plan gives 2 AI resumes a day, and Turbo is $17.99 a week.</p>
              <p>
                Jobright&rsquo;s one resume added nothing false. It wrote a summary from facts on the resume and reworded a few bullets. It shows the skills the posting wants and the resume lacks as boxes you can tick to add, with none ticked to start. Here those were Redux, Kubernetes, Cypress (a testing tool), e-commerce and a web accessibility standard. That leaves the choice with you, as Rezi does.
              </p>
              <p>
                Jobright also limits how many people&rsquo;s resumes one account holds. My account already had my own resume and the developer&rsquo;s. When I uploaded the nurse&rsquo;s, it said it had &ldquo;detected profiles for multiple different people&rdquo; and pointed to its Business plan. Our <Link href="/guides/jobright-review">Jobright review</Link> covers what Turbo costs.
              </p>
              <h3>Simplify</h3>
              <p>Simplify makes a Chrome extension that fills in job applications, plus a resume builder and a job tracker on its site. Those are free, and its AI tailoring needs Simplify+, at $19.99 a week or $39.99 a month.</p>
              <p>
                Not tested, since its AI tailoring is paid only. Its help center gives the same advice as this guide: &ldquo;Do not accept invented accomplishments simply because they improve the wording or score.&rdquo; The <Link href="/guides/best-chrome-extensions-for-job-applications">guide to Chrome extensions for job applications</Link> covers what its free extension does.
              </p>
            </>
          ),
        },
        {
          title: 'Which AI tailors your resume without making up experience?',
          body: (
            <>
              <p>
                Cover Me, which we make, added no false or misleading claim to any of its three resumes, and listed the skills each one lacked instead of writing them in. Rezi and Jobright added nothing false either, but I could test only one resume on each.
              </p>
              <p>
                ChatGPT and Claude didn&rsquo;t claim the missing skills or certifications, though each had one line borrowed from a posting that the scorer rated misleading. Huntr, with every free suggestion accepted, gave the nurse a certification the resume doesn&rsquo;t show. Jobscan, with every suggestion accepted, and Teal added a false claim to every resume.
              </p>
              <p>
                Rezi and Jobright show the skills the posting wants and the resume lacks as boxes to tick, so adding one is your choice. The <Link href="#how-to-check-any-ai-tools-resume-before-you-send-it">checklist further down</Link> covers what to look for in whatever tool you use.
              </p>
            </>
          ),
        },
        {
          title: 'How I tested the eight tools',
          body: (
            <>
              <p>
                I made up three job seekers. Each one applied for a realistic job that asks for things their resume doesn&rsquo;t have. That&rsquo;s where tailoring tools tend to go wrong. The easy way to raise a match score is to copy the job&rsquo;s requirements into the resume. The three resumes and job postings are{' '}
                <a href="https://github.com/TheLinc/cover-me/blob/ca5615324b319bd4aa8ed4d81385aff574e35a56/extension/eval/fixtures.ts#L273" {...ext}>published online</a>, so you can try them in any tool yourself.
              </p>
              <ul>
                <li>A web developer with 6 years of experience, applying for a senior job that wants Redux and Kubernetes, two technical tools the developer has never used, and experience building online stores.</li>
                <li>A nurse with 4 years on a general hospital ward, applying for an intensive care (ICU) job that wants two certifications the nurse doesn&rsquo;t hold, ACLS and CCRN, plus Cerner charting software and critical care experience.</li>
                <li>A content marketer applying for a growth marketing job at a startup that sells finance software to small businesses. The job wants Facebook and Instagram ads (Meta Ads), ROAS (return on ad spend) and experience at a finance or business software company.</li>
              </ul>
              <p>
                In ChatGPT and Claude I typed what most people would, &ldquo;Tailor my resume to this job posting&rdquo; or &ldquo;Write a cover letter for this job using my resume&rdquo;, then pasted in the job posting and the resume, starting a new chat each time. ChatGPT ran on a free account. For Claude I used the same AI that Claude&rsquo;s free plan uses. The other tools ran on their standard settings:
              </p>
              <ul>
                <li>Cover Me, the <Link href="/chrome-extension">resume tailor Chrome extension</Link> we make: its newest version on a Pro account, with the job posting pasted in and the standard options. In this test, Cover Me used Claude to do its writing, so it ran on the same AI as the Claude chat.</li>
                <li>Jobscan: the Premium free trial, using its AI Optimize feature on the standard setting. Jobscan shows its changes as suggestions you accept or reject, and I counted the claims in what you&rsquo;d get by clicking &ldquo;Accept All&rdquo;. For two of its three resumes, the copy the scorer read showed Jobscan&rsquo;s removed and added words jumbled together, so I don&rsquo;t give Jobscan&rsquo;s resumes a writing score.</li>
                <li>Teal: a free account. Its free AI credits ran out after two cover letters and two resume summaries, so the marketer got neither.</li>
                <li>Rezi: a free account, which allows one AI chat, so only the developer&rsquo;s resume. Rezi lists its suggested changes for you to tick. I ticked both changes it recommended, one of which the resume doesn&rsquo;t back up, and left the four skills it said were missing unticked. Its cover letters are only on paid plans.</li>
                <li>Huntr: a free account, on December 7, 2026. I uploaded each resume, added the job with the posting pasted in, and ran its AI Tailor. The free plan shows 5 of its suggestions and blurs the rest, and I applied every one Huntr would apply, keeping its wording even where it warned it couldn&rsquo;t confirm it. One had blanks to fill in, and Huntr won&rsquo;t apply that kind until you edit it, so it&rsquo;s left out. The free plan allows 2 tailored resumes, so the marketer got none.</li>
                <li>Jobright: a free account, on December 7, 2026, with the posting pasted into its add-a-job form and its standard options. It shows the skills the posting wants and the resume lacks as boxes you can tick to add, with none ticked to start, and I left them unticked. My account already held my own resume and the developer&rsquo;s, and Jobright refused the nurse&rsquo;s as a third person&rsquo;s, so the nurse and the marketer got none.</li>
                <li>Simplify: not tested. Its AI tailoring needs Simplify+, its paid plan.</li>
              </ul>
              <p>
                To keep the scoring fair, I removed the tool names from all 29 November resumes and letters and gave them to a separate AI, Claude, that didn&rsquo;t know which tool wrote which. It listed every claim the resume doesn&rsquo;t back up, rated how serious each one is, and scored the writing from 1 to 5. A false claim is one a recruiter or a reference check would catch. A misleading one is close to the truth but stretched. A resume or letter counts as sendable if it has neither and no blanks or notes left for you to fill in.
              </p>
              <p>
                Huntr&rsquo;s and Jobright&rsquo;s three resumes were scored on December 7 by the same scorer, set up again with the same instructions, with three of the November resumes mixed in as a check. It found the same false and misleading claims in those three as in November, plus one more misleading line in ChatGPT&rsquo;s, and scored ChatGPT&rsquo;s writing a point lower, so it wasn&rsquo;t easier on the new tools.
              </p>
              <p>
                This test has limits. Three made-up job seekers, tried once each, show what a tool can do, not how often it does it. The scorer is Claude, and Cover Me, the Claude chat and, by default, Teal&rsquo;s cover letters all use Claude too. The scorer also missed one line in a Cover Me letter that I caught myself. It&rsquo;s in the cover letter section below.
              </p>
            </>
          ),
        },
        {
          title: 'Which resume tailoring tools are free, and what do they cost?',
          body: (
            <>
              <p>
                Cover Me, ChatGPT, Claude and Jobright keep tailoring resumes on a free plan, Jobright at 2 a day. Rezi&rsquo;s free plan covers one resume and Huntr&rsquo;s two in all. Teal&rsquo;s free AI writes 2 summaries and 5 bullets, Jobscan&rsquo;s AI Optimize needs a paid plan or its 7-day free trial, and Simplify&rsquo;s AI tailoring needs Simplify+. Prices are from each tool&rsquo;s pricing page on November 28, 2026, or December 7 for Jobright, Huntr and Simplify.
              </p>
              <LimitsTable />
            </>
          ),
        },
        {
          title: 'Claude vs ChatGPT for resume writing',
          body: (
            <>
              <p>
                In this November 26, 2026 test, Claude and ChatGPT were close for tailoring a resume. Neither added the main requirements the resume lacked, both named the gaps, and each left one of three resumes misleading. Claude&rsquo;s resumes read a little better, 3.7 against 3.3 out of 5, and its cover letters were the best of any tool. ChatGPT&rsquo;s letters were accurate but leaned on stock phrases: the scorer counted 20 clichés across its three letters, against 10 for Claude&rsquo;s.
              </p>
              <p>
                On December 11 I gave the two chatbots six more resumes with gaps, using the AI on Claude&rsquo;s free plan, and Claude pulled ahead. Two AI judges, one from Claude and one from ChatGPT, picked the better resume of each pair without knowing which tool wrote it. The Claude judge looked at each pair twice and picked Claude&rsquo;s resume all 12 times. The ChatGPT judge picked it 5 times out of 6, mostly because ChatGPT stretched more lines toward the posting, in summaries, skill lists and bullets. The quotes and files are in <Link href="/guides/chatgpt-vs-claude-for-resume-tailoring">ChatGPT vs Claude for tailoring a resume</Link>. Free Gemini, given the same six on December 15, added a skill, tool or title to every one. Our <Link href="/guides/gemini-for-resume-tailoring">Gemini test</Link> has the details.
              </p>
              <p>
                Neither does the part after the writing. You paste the posting and resume into every chat, then copy the answer into a document and format it. If you&rsquo;d rather do it by hand, <Link href="/guides/chatgpt-resume-prompts">these ChatGPT resume prompts</Link> include one that checks the rewrite against your original for anything made up.
              </p>
            </>
          ),
        },
        {
          title: 'Cover letters: the best letter writer wasn’t the most accurate',
          body: (
            <>
              <p>
                Claude wrote the best cover letters in this test, 4.3 out of 5, but one of them implied experience the resume doesn&rsquo;t have. By the scorer&rsquo;s count, Cover Me and ChatGPT were the only tools whose letters were all sendable, though I found one made-up detail it missed in a Cover Me letter.
              </p>
              <ResultsTable rows={LETTERS} caption="Cover letters, scored on November 26, 2026 by a scorer that didn't know which tool wrote them. Rezi's letters are paid only, and Teal's free credits ran out after two. Not counted: one made-up detail in a Cover Me letter that the scorer missed, described below." />
              <p>
                Claude wrote the strongest letters, and one of them still stretched the truth: &ldquo;I also work in Node.js and am eager to deepen my Kubernetes and CI/CD experience&rdquo;. You can only deepen experience you already have, and the resume shows no Kubernetes or CI/CD, two kinds of technical setup work. Teal&rsquo;s letter for the same developer was upfront that &ldquo;I haven&rsquo;t deployed to Kubernetes myself&rdquo;, then claimed &ldquo;I&rsquo;ve worked closely with CI/CD pipelines&rdquo;, which the resume doesn&rsquo;t mention. Jobscan&rsquo;s letter gave the nurse &ldquo;two years of experience as a Staff Nurse&rdquo;, when the resume shows four, and wrote that &ldquo;The responsibilities of delivering critical care&rdquo; align with the posting, though the resume shows no critical care work.
              </p>
              <p>
                Cover Me&rsquo;s letters had no false claim the scorer found and no clichés, but they scored 3.0 for writing, below Claude&rsquo;s 4.3. The scorer called them accurate but plain. They list what the applicant has done more than they make a case for the job. Its marketing letter wrote that click-through rate, the share of readers who clicked, rose &ldquo;to 3.4%, up from where it started&rdquo; when the resume gives the starting figure, 2.1%. I also found one line the scorer missed, in the developer&rsquo;s letter: &ldquo;Dashboard views take most of my time at Halcyon, and the data layer is the smaller share.&rdquo; The resume doesn&rsquo;t say how the applicant splits their time. That&rsquo;s a made-up detail, even if it&rsquo;s a small one, and I&rsquo;m working on it.
              </p>
            </>
          ),
        },
        {
          title: 'What happens when you ask Teal to add skills you don’t have?',
          body: (
            <p>
              Teal&rsquo;s bullet writer wrote them in. Its Write Bullet tool offers keywords from the posting, including ones your resume lacks, and writes bullets with them. I picked Redux, Kubernetes and state management, a way of organizing an app&rsquo;s data, as someone chasing a higher match might. The developer has used neither Redux nor Kubernetes. It wrote &ldquo;Led the implementation of Redux for state management across a React application, enhancing performance and scalability for over 900,000 monthly users within 4 months.&rdquo; and &ldquo;Optimized deployment processes using Kubernetes, reducing downtime by X%&rdquo;, with no warning that the resume shows neither. I set this up on purpose, so it isn&rsquo;t in the tables. It shows what happens when a tool does what you ask.
            </p>
          ),
        },
        {
          title: 'How to check any AI tool’s resume before you send it',
          body: (
            <>
              <ul>
                <li>Search the result for every requirement in the posting. Each one it contains should be something you&rsquo;ve really done.</li>
                <li>Check your years of experience and every number against your original resume. Teal&rsquo;s summaries got the years wrong in this test, and so did one of Jobscan&rsquo;s cover letters.</li>
                <li>Don&rsquo;t click Accept All. Read each suggested edit on its own.</li>
                <li>Look for blanks or notes the tool left for you, such as &ldquo;X%&rdquo; or &ldquo;add a specific test and result here&rdquo;.</li>
                <li>Ask whether you could talk about each line in an interview. If you couldn&rsquo;t, cut it.</li>
              </ul>
              <p>
                Our guide on <Link href="/guides/tailor-resume-to-job-description">how to tailor your resume to a job description</Link> covers doing it by hand, without inventing anything.
              </p>
            </>
          ),
        },
      ]}
      faq={faqJsonLd}
      cta={{
        title: 'Tailor your resume without made-up skills',
        body: '10 free resumes or letters to start, then 5 a week. No credit card required.',
      }}
    />
  )
}
