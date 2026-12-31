import type { Metadata } from 'next'
import Link from 'next/link'
import { GuideArticle, GuideFigure, ext } from '@/components/site/GuideArticle'
import { getGuide } from '@/lib/guides'
import { PLAN_LIMITS as L } from '@/lib/limits'

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.cover-me.dev'
const guide = getGuide('teal-alternatives')
const CHECKED = 'December 28, 2026'

export const metadata: Metadata = {
  title: { absolute: 'Best Teal Alternatives (2026): 8 Tools Compared on Free Plans and Price' },
  description: `Eight Teal alternatives compared on job tracking, resume tailoring, cover letters and autofill, with free plans and prices checked ${CHECKED}.`,
  alternates: { canonical: `${BASE}/guides/${guide.slug}` },
  openGraph: {
    title: 'Best Teal alternatives | Cover Me',
    description: 'Eight tools compared with Teal on job tracking, resume tailoring, cover letters, free plans and price, with results from a test of what the AI tools wrote.',
    url: `${BASE}/guides/${guide.slug}`,
    siteName: 'Cover Me',
    type: 'article',
    images: [{ url: `${BASE}${guide.image}`, width: 1600, height: 900, alt: guide.imageAlt }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Best Teal alternatives | Cover Me',
    description: 'Eight tools compared with Teal on job tracking, resume tailoring, cover letters, free plans and price.',
    images: [`${BASE}${guide.image}`],
  },
}

const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'What is the best alternative to Teal?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: `To tailor your resume to each job posting, use Cover Me, which we make. It rewrites the whole resume and writes the cover letter, with ${L.free_starter} free generations to start and then ${L.free_weekly} a week. To track jobs, use Huntr, which tracks up to 100 jobs free and autofills applications. To fill in application forms, use Simplify Copilot, which is free with no limit. For keyword scans, Jobscan gives 5 free scans a month.`,
      },
    },
    {
      '@type': 'Question',
      name: 'Is there a free alternative to Teal?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: `Yes. Huntr's free plan tracks 100 jobs and includes 2 tailored resumes. Simplify's autofill, tracker and resume builder are free. Cover Me tailors your resume and writes a cover letter for free, ${L.free_starter} generations to start and then ${L.free_weekly} a week. Teal's own free plan has unlimited job tracking, but its AI is a one-time set of credits: 5 bullets, 2 summaries and 2 cover letters.`,
      },
    },
    {
      '@type': 'Question',
      name: 'What is cheaper than Teal+?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: `Teal+ costs $13 every 7 days, $29 every 30 days or $79 every 90 days. Cover Me Pro is $15 a month or $35 every 3 months. Careerflow Premium is $23.99 a month and Kickresume $24 a month. Simplify+ ($39.99 a month), Huntr Pro ($40 a month) and Jobscan ($49.95 a month) cost more. Prices checked ${CHECKED}.`,
      },
    },
    {
      '@type': 'Question',
      name: 'Which Teal alternative rewrites the whole resume for a job posting?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Teal helps you edit one bullet or summary at a time. Cover Me rewrites the bullets, summary and skills for the posting in one click, and Huntr, Jobscan's AI Optimize and Simplify+ also tailor the whole resume. In a November and December 2026 test, Teal's AI summaries misstated the applicant's years of experience on both resumes it wrote, Jobscan added a false claim to all three resumes with every suggestion accepted, and Cover Me added none.",
      },
    },
    {
      '@type': 'Question',
      name: 'Is Teal worth paying for?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "If you track dozens of applications and like building resumes in its editor, Teal+ can be worth $29 a month. If you mainly want each resume tailored and a cover letter written, its free AI credits run out quickly, and tools built for that job cost less. The Teal review covers what users on Trustpilot and Reddit report.",
      },
    },
  ],
}

type Row = { name: string; best: string; free: string; paid: string; ai: string }

const TOOLS: Row[] = [
  { name: 'Teal', best: 'Tracking jobs and building resumes', free: 'Unlimited tracking and resumes', paid: '$13 a week or $29 a month', ai: 'Bullet by bullet; 5 bullets, 2 summaries and 2 letters free, once' },
  { name: 'Cover Me', best: 'Tailoring the resume and writing the letter', free: `${L.free_starter} generations, then ${L.free_weekly} a week`, paid: '$15 a month', ai: 'Whole resume in one click, and the letter' },
  { name: 'Huntr', best: 'Tracking with autofill', free: '100 tracked jobs, unlimited autofill', paid: '$40 a month', ai: '2 tailored resumes free; letters paid' },
  { name: 'Simplify', best: 'Autofilling application forms', free: 'Autofill, tracker and resume builder', paid: '$39.99 a month', ai: 'Paid' },
  { name: 'Jobscan', best: 'ATS keyword scans', free: '5 scans a month', paid: '$49.95 a month', ai: 'Paid' },
  { name: 'Careerflow', best: 'LinkedIn profile review', free: '1 resume; limited tracker and autofill', paid: '$23.99 a month', ai: '1 tailored resume to try; letters paid' },
  { name: 'Jobright', best: 'Finding jobs that match', free: 'Job matches, tracker and autofill', paid: '$49.99 a month', ai: '2 resumes and 2 letters a day' },
  { name: 'Rezi', best: 'Building a resume from scratch', free: '1 resume, 3 PDF downloads', paid: '$29 a month or $149 once', ai: 'Limited free; letters paid' },
  { name: 'Kickresume', best: 'Resume and letter templates', free: '4 resume and 4 letter templates', paid: '$24 a month', ai: 'Paid' },
]

const th = 'text-left px-4 py-3 font-bold text-muted-foreground border-b border-border'
const td = 'px-4 py-3 text-muted-foreground border-b border-border align-top'

export default function Page() {
  return (
    <GuideArticle
      guide={guide}
      lede={
        <>
          To tailor your resume to each job posting, use Cover Me, which we make. Use Huntr to track every job you save, and Simplify Copilot to fill in application forms. All three have free plans.
        </>
      }
      tldr={[
        'Teal+ costs $13 every 7 days, $29 every 30 days or $79 every 90 days. Its free plan tracks unlimited jobs. Its free AI is a one-time set of credits: 5 bullets, 2 summaries and 2 cover letters.',
        `To tailor your resume to each job posting for free, use Cover Me. It rewrites the whole resume and writes the cover letter, with ${L.free_starter} free generations to start and then ${L.free_weekly} a week.`,
        'To track jobs for free, use Huntr (up to 100 jobs) or Simplify, or stay with Teal. Cover Me also keeps a board of every job you make a letter or resume for, plus any you add by hand, but it cannot save a job to apply to later.',
        "In a test of what these tools write, Teal's AI summaries got the applicant's years of experience wrong on both resumes it wrote. Read any AI tool's resume against your original before you send it.",
      ]}
      intro={
        <p>
          We make Cover Me, so weigh its place in this list with that in mind. Every limit and price below comes from each tool&rsquo;s own pricing or help page, checked on {CHECKED}, except Jobright&rsquo;s, which it shows only after sign-in and which come from the <Link href="/guides/jobright-review">Jobright review</Link> (December 7). Free plans change often, so check one before you rely on it.
        </p>
      }
      sections={[
        {
          title: 'Teal alternatives at a glance',
          body: (
            <GuideFigure caption={`What each tool is best at, its free plan and its lowest monthly price, from each company’s own site on ${CHECKED}. Jobright’s figures are from December 7, after sign-in.`}>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-[13.5px] bg-white border border-border rounded-[8px] overflow-hidden" style={{ borderCollapse: 'collapse' }}>
                  <thead>
                    <tr className="bg-elevated">
                      <th className={th}>Tool</th>
                      <th className={th}>Best for</th>
                      <th className={th}>Free plan</th>
                      <th className={th}>Paid from</th>
                      <th className={th}>AI tailoring and letters</th>
                    </tr>
                  </thead>
                  <tbody>
                    {TOOLS.map((row) => (
                      <tr key={row.name}>
                        <td className={`px-4 py-3 font-medium border-b border-border align-top ${row.name === 'Cover Me' ? 'text-brand-light' : 'text-foreground'}`}>{row.name}</td>
                        <td className={td}>{row.best}</td>
                        <td className={td}>{row.free}</td>
                        <td className={td}>{row.paid}</td>
                        <td className={td}>{row.ai}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </GuideFigure>
          ),
        },
        {
          title: 'Is there a Teal alternative that tailors your resume to each job posting?',
          body: (
            <>
              <p>
                Yes. Cover Me, which we make, tailors your resume to each job posting in one click. It rewrites your bullets, summary and skills for the posting you have open. In Teal, you edit one bullet or summary at a time.
              </p>
              <p>
                Cover Me&rsquo;s free plan gives {L.free_starter} generations to start, then {L.free_weekly} a week, with no credit card. Each tailored resume uses one, and so does each cover letter. If the new version lists a skill your original resume doesn&rsquo;t support, a check takes it out.
              </p>
              <p>Other Teal alternatives tailor resumes too:</p>
              <ul>
                <li>Huntr suggests edits for the posting, and you pick which to apply. Its free plan includes 2 tailored resumes. In our <Link href="/guides/best-ai-for-resume-tailoring">December 2026 test</Link>, it showed 5 suggestions and blurred the rest. More resumes need Huntr Pro, at $40 a month.</li>
                <li>Jobright&rsquo;s free plan gave 2 AI resumes a day on December 7, 2026.</li>
                <li>Careerflow&rsquo;s free plan gives you 1 tailored resume to try.</li>
                <li>Jobscan tailors resumes only on Premium or its free trial.</li>
                <li>Simplify tailors resumes only on Simplify+.</li>
              </ul>
            </>
          ),
        },
        {
          title: 'Why people look for a Teal alternative',
          body: (
            <>
              <p>
                Teal&rsquo;s free plan is generous for tracking: unlimited resumes and jobs, and a Chrome extension with 200,000 users that saves postings from job boards. The limits show up when you want help writing. On the free plan, its Job Matcher shows only the top 5 keywords from a posting, and its AI is a one-time set of credits, 5 bullets, 2 summaries and 2 cover letters (<a href="https://www.tealhq.com/pricing" {...ext}>Teal pricing</a>). Tailoring means editing one bullet at a time in Teal&rsquo;s builder.
              </p>
              <p>
                Teal+ costs $13 every 7 days, $29 every 30 days or $79 every 90 days, and it renews until you cancel. Its 1-star reviews on <a href="https://www.trustpilot.com/review/tealhq.com" {...ext}>Trustpilot</a>, where Teal scores 4.3 from 123 reviews, are mostly about billing, such as &ldquo;Continuously charges your account even after you&rsquo;ve attempted to cancel multiple times&rdquo; (November 2025), and about the writing: &ldquo;Just generates generic statements that could easily be copied from chatgpt&rdquo; (June 2024). The <Link href="/guides/teal-review">Teal review</Link> covers who runs Teal, where its job listings come from and what Reddit users say.
              </p>
            </>
          ),
        },
        {
          title: '1. Cover Me: the resume and cover letter written for each posting',
          body: (
            <>
              <p>
                Cover Me is a Chrome extension that works on the job posting you have open, on <Link href="/for/linkedin">LinkedIn</Link>, <Link href="/for/indeed">Indeed</Link>, <Link href="/for/workday">Workday</Link>, <Link href="/for/greenhouse">Greenhouse</Link> and other job sites. Where Teal has you edit bullet by bullet, one click rewrites your bullets, summary and skills in the posting&rsquo;s words and shows an <Link href="/guides/what-is-an-ats-score">ATS score</Link> out of 100 with the keywords you&rsquo;re still missing. Another click writes a matching cover letter. A check removes any skill your original resume doesn&rsquo;t support.
              </p>
              <p>
                The free plan gives {L.free_starter} generations to start, then {L.free_weekly} a week, with no credit card. Pro is $15 a month or $35 every 3 months for up to {L.pro_daily} a day. Each job you tailor for goes on a simple board of your applications, but it&rsquo;s not a full tracker like Teal&rsquo;s, with contacts and notes. Cover Me has no resume builder or templates, and it doesn&rsquo;t fill in application forms. In a <Link href="/guides/best-ai-for-resume-tailoring">test of eight AI resume tools</Link> in November and December 2026, it was the only tool tested on all three resumes whose tailored resumes had no false or misleading claim.
              </p>
            </>
          ),
        },
        {
          title: '2. Huntr: the closest free job tracker',
          body: (
            <p>
              Huntr is the closest match to Teal&rsquo;s tracker. Its free plan tracks up to 100 jobs, autofills applications with no limit and clips jobs from job boards with a Chrome extension that has 80,000 users and a 4.6 rating. The free plan includes 2 tailored resumes in all, and AI cover letters need Pro, at $40 a month, $90 every 3 months or $160 every 6 months (<a href="https://huntr.co/pricing" {...ext}>Huntr pricing</a>). In the December 2026 tailoring test, Huntr&rsquo;s AI gave a nurse a life-support certification the resume didn&rsquo;t show, though it had marked the words and warned it couldn&rsquo;t confirm them.
            </p>
          ),
        },
        {
          title: '3. Simplify: free autofill for application forms',
          body: (
            <p>
              Simplify Copilot fills in application forms on Workday, Greenhouse, Lever, iCIMS and other hiring sites, with no limit on the free plan (<a href="https://simplify.jobs/copilot" {...ext}>Copilot page</a>). The free plan also includes a job tracker and a resume builder, and its extension is the most used here, with 500,000 users and a 4.8 rating. AI resume tailoring, AI cover letters and AI answers to custom questions need Simplify+, at $19.99 a week, $39.99 a month or $89.99 every 3 months (<a href="https://help.simplify.jobs/articles/5623502-whats-included-in-simplify-features-and-pricing" {...ext}>Simplify help center</a>). The <Link href="/guides/simplify-copilot-alternatives">Simplify Copilot alternatives</Link> guide compares it with other autofill tools.
            </p>
          ),
        },
        {
          title: '4. Jobscan: ATS keyword scans',
          body: (
            <p>
              Jobscan compares your resume with a posting and gives a match rate. The free plan has 5 resume scans a month, a job tracker and a Chrome extension that saves jobs. Its AI Optimize rewrite and AI cover letters need Premium, at $49.95 a month or $89.95 every 3 months (<a href="https://www.jobscan.co/pricing" {...ext}>Jobscan pricing</a>). In the November 2026 test, with every suggestion accepted, AI Optimize added a false claim to all three resumes. The <Link href="/guides/jobscan-review">Jobscan review</Link> has more, and <Link href="/guides/free-jobscan-alternatives">free Jobscan alternatives</Link> lists cheaper scanners.
            </p>
          ),
        },
        {
          title: '5. Careerflow: a tracker with a LinkedIn review',
          body: (
            <p>
              Careerflow&rsquo;s extension, with 200,000 users, tracks jobs, autofills forms and reviews your LinkedIn profile. Jobscan also scores LinkedIn profiles, but only on Premium. Careerflow&rsquo;s free plan is &ldquo;1 Resume, Basic Features&rdquo;, with the tracker and autofill marked limited, and no AI cover letters (<a href="https://www.careerflow.ai/premium" {...ext}>Careerflow pricing</a>). Premium is $8.99 a week or $23.99 a month. Its <a href="https://www.careerflow.ai/autofill" {...ext}>autofill page</a> names Greenhouse, Workday and Lever, but its <a href="https://help.careerflow.ai/en/articles/10008754-using-the-autofill-feature" {...ext}>help article</a> says it works &ldquo;only on&rdquo; a list that includes Greenhouse, Lever and SmartRecruiters and leaves out Workday, so try it on a Workday form before you pay. The <Link href="/guides/careerflow-review">Careerflow review</Link> compares it with Teal in detail.
            </p>
          ),
        },
        {
          title: '6. Jobright: a job board that matches you to openings',
          body: (
            <p>
              Jobright is closer to Teal&rsquo;s job board than its tracker. It suggests openings that match your resume, and its extension, with 200,000 users, autofills forms on Workday, Greenhouse, Lever and other sites. On December 7, 2026, a free account got 2 AI resumes and 2 cover letters a day, and Turbo cost $17.99 a week or $49.99 a month. Jobright shows its limits and prices only after you sign in. The <Link href="/guides/jobright-review">Jobright review</Link> covers what users report about its job listings.
            </p>
          ),
        },
        {
          title: '7. Rezi: a resume builder',
          body: (
            <p>
              Rezi builds a resume in its own templates, scores it and has an AI agent that edits it. The free plan covers 1 resume, limited AI and 3 PDF downloads, and AI cover letters are paid only (<a href="https://www.rezi.ai/pricing" {...ext}>Rezi pricing</a>). Pro is $29 a month or $57 every 3 months, and Lifetime is $149 once, which suits someone who&rsquo;d rather not subscribe. <Link href="/guides/cover-me-vs-rezi">Rezi vs Cover Me</Link> explains when a builder fits better than tailoring the resume you already have.
            </p>
          ),
        },
        {
          title: '8. Kickresume: resume and cover letter templates',
          body: (
            <p>
              Kickresume is a template builder for resumes and cover letters. The free plan has 4 resume templates and 4 cover letter templates with unlimited downloads, but no AI writer. Paid plans are $24 a month, $54 every 3 months or $96 a year, and add the AI writer, which can use the job ad you&rsquo;re applying to (<a href="https://www.kickresume.com/en/pricing/" {...ext}>Kickresume pricing</a>). Its <a href="https://www.kickresume.com/en/job-application-tracker/" {...ext}>job application tracker</a> is free too.
            </p>
          ),
        },
        {
          title: 'When Teal is still the better pick',
          body: (
            <p>
              Teal is the strongest free option if what you need is one place for every job, contact and resume version. Its free tracker has no cap, where Huntr&rsquo;s stops at 100 jobs and Careerflow&rsquo;s is limited. If you like building resumes in an editor and tailor a few by hand, Teal&rsquo;s free plan may be all you need. Teal also works alongside the others: track in Teal, and tailor each resume and letter in Cover Me.
            </p>
          ),
        },
        {
          title: 'Which Teal alternative should you use?',
          body: (
            <>
              <ul>
                <li><strong>You want your resume tailored to each job posting.</strong> Use Cover Me, which we make. It rewrites the whole resume for the posting and writes a matching cover letter on its free plan. Its board holds every job you make a letter or resume for, plus any you add after applying, but it can&rsquo;t save jobs for later and has no notes or contacts, so it isn&rsquo;t a full tracker.</li>
                <li><strong>You want to track every job you save.</strong> Use Huntr for up to 100 jobs free, or stay with Teal, whose free tracker has no cap.</li>
                <li><strong>You keep filling in the same application forms.</strong> Use Simplify Copilot. Its free autofill has no limit.</li>
                <li><strong>You want a keyword score before you apply.</strong> Use Jobscan&rsquo;s 5 free scans a month, or one of the <Link href="/guides/best-free-ats-resume-checkers">free ATS resume checkers</Link>.</li>
              </ul>
              <p>
                Whichever you choose, read the AI&rsquo;s version against your original resume and take out anything you haven&rsquo;t done. The <Link href="/guides/tailor-resume-to-job-description">guide to tailoring your resume</Link> shows what to change and what to leave alone.
              </p>
            </>
          ),
        },
      ]}
      faq={faqJsonLd}
      cta={{
        title: 'Tailor your resume on the posting, free',
        body: `A free account gets ${L.free_starter} generations to start, then ${L.free_weekly} a week. No credit card required.`,
      }}
    />
  )
}
