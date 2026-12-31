import type { Metadata } from 'next'
import Link from 'next/link'
import { GuideArticle, GuideFigure, ext } from '@/components/site/GuideArticle'
import { getGuide } from '@/lib/guides'
import { PLAN_LIMITS as L } from '@/lib/limits'

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.cover-me.dev'
const guide = getGuide('best-tools-for-job-seekers-after-a-layoff')
const CHECKED = 'December 21, 2026'

export const metadata: Metadata = {
  title: { absolute: 'Best Tools for Job Seekers After a Layoff (2026), in Order' },
  description: 'What to use after a layoff, in order: unemployment, health coverage, free career help, job boards, a tracker and resume tailoring. Checked December 21, 2026.',
  alternates: { canonical: `${BASE}/guides/${guide.slug}` },
  openGraph: {
    title: 'Best tools for job seekers after a layoff | Cover Me',
    description: 'Unemployment, health coverage, free career help, job boards, tracking and tailoring: what to use after a layoff, and what each costs.',
    url: `${BASE}/guides/${guide.slug}`,
    siteName: 'Cover Me',
    type: 'article',
    images: [{ url: `${BASE}${guide.image}`, width: 1600, height: 900, alt: guide.imageAlt }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Best tools for job seekers after a layoff | Cover Me',
    description: 'What to use after a layoff, in the order you need it, and what each costs.',
    images: [`${BASE}${guide.image}`],
  },
}

const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'What are the best tools for job seekers after a layoff?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: `Start with the free public services: your state's unemployment office, HealthCare.gov or COBRA for health coverage, and an American Job Center for free job search help. Then use LinkedIn and Indeed to find openings, Huntr, Teal or a spreadsheet to track applications, Cover Me to tailor your resume and write a cover letter for each posting, and Simplify Copilot to fill in application forms. All of them have a free plan or cost nothing.`,
      },
    },
    {
      '@type': 'Question',
      name: 'What should I do first after a layoff?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "File for unemployment with the state where you worked, as soon as you can; the US Department of Labor says to contact your state's program as soon as possible. Then sort out health coverage. Losing job-based coverage may qualify you for a Special Enrollment Period on HealthCare.gov, and you have 60 days to enroll. COBRA gives you 60 days to elect it. Ask your former employer whether it pays for outplacement or career coaching before you buy anything.",
      },
    },
    {
      '@type': 'Question',
      name: 'What tool can tailor my resume and cover letter for 20 jobs a week?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: `Cover Me is a Chrome extension that rewrites your resume for the job posting you have open and writes a matching cover letter, on LinkedIn, Indeed, Workday, Greenhouse and other job sites. A typical run takes about 30 seconds. The free plan gives ${L.free_starter} generations to start and then ${L.free_weekly} a week, which won't cover 20 applications a week; Pro is $15 a month for up to ${L.pro_daily} a day. Read each tailored resume against your original before you send it.`,
      },
    },
    {
      '@type': 'Question',
      name: 'Should I choose COBRA or a Marketplace plan after a layoff?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Compare the two prices before you decide. COBRA keeps the same plan, usually for 18 months after a layoff, but you may pay up to 102% of what the plan costs. A Marketplace plan on HealthCare.gov may cost less, and losing job-based coverage may qualify you to enroll outside open enrollment. You have 60 days for either choice.',
      },
    },
    {
      '@type': 'Question',
      name: 'Are there free job search services for laid-off workers?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Yes. American Job Centers, sponsored by the US Department of Labor, offer free employment help: counselors, resume and interview workshops, and referrals to training. Find the nearest one with CareerOneStop's American Job Center Finder or by calling 1-877-US-2JOBS.",
      },
    },
  ],
}

type Row = { need: string; tool: string; cost: string }

const TOOLS: Row[] = [
  { need: 'File for unemployment', tool: "Your state's unemployment office", cost: 'Free' },
  { need: 'Keep health coverage', tool: 'HealthCare.gov or COBRA', cost: 'COBRA can cost up to 102% of the plan' },
  { need: 'Free career help', tool: 'An American Job Center', cost: 'Free' },
  { need: 'Find openings', tool: 'LinkedIn and Indeed', cost: 'Free to search' },
  { need: 'Track applications', tool: 'Huntr, Teal or a spreadsheet', cost: 'Free: Huntr tracks 100 jobs, Teal has no limit' },
  { need: 'Tailor the resume and letter', tool: 'Cover Me', cost: `${L.free_starter} free to start, then ${L.free_weekly} a week; $15 a month` },
  { need: 'Fill in application forms', tool: 'Simplify Copilot', cost: 'Free, no limit' },
  { need: 'Check keywords', tool: 'Jobscan or a free ATS checker', cost: 'Jobscan: 5 free scans a month' },
]

const th = 'text-left px-2.5 sm:px-4 py-3 font-bold text-muted-foreground border-b border-border'
const td = 'px-2.5 sm:px-4 py-3 text-muted-foreground border-b border-border align-top'

export default function Page() {
  return (
    <GuideArticle
      guide={guide}
      lede={
        <>
          After a layoff, start with free services: your state&rsquo;s unemployment office, HealthCare.gov or COBRA for health coverage, and an American Job Center for career help. Then use LinkedIn to find jobs and Cover Me, which we make, to tailor each resume and cover letter.
        </>
      }
      tldr={[
        "In your first week, file for unemployment in the state where you worked and choose your health coverage. You have 60 days to elect COBRA or to enroll in a HealthCare.gov plan.",
        'American Job Centers give free help with resumes, interviews and training. Ask your former employer whether it pays for outplacement before you buy a coaching service.',
        `For the applications, a free stack covers most of it: LinkedIn to find jobs, Huntr or a spreadsheet to track them, Simplify to fill in forms, and Cover Me to tailor each resume and write the letter, ${L.free_starter} free to start and then ${L.free_weekly} a week.`,
      ]}
      intro={
        <p>
          We make Cover Me, so weigh its place in this list with that in mind. The unemployment and health coverage facts come from the US Department of Labor and HealthCare.gov, and the limits and prices come from each tool&rsquo;s own pricing page, checked on {CHECKED}. Teal&rsquo;s and Jobscan&rsquo;s pages didn&rsquo;t load for us that day, so their figures are from December 11 and the <Link href="/guides/teal-alternatives">Teal alternatives</Link> guide. This guide is for the US. Free plans change often, so check one before you rely on it.
        </p>
      }
      sections={[
        {
          title: 'Tools for job seekers after a layoff, at a glance',
          body: (
            <GuideFigure caption={`What to use for each part of a job search after a layoff, and what it costs, from each official or company site on ${CHECKED}. Teal and Jobscan figures are from December 11.`}>
              <div className="overflow-x-auto">
                <table className="w-full text-[13.5px] bg-white border border-border rounded-[8px] overflow-hidden" style={{ borderCollapse: 'collapse' }}>
                  <thead>
                    <tr className="bg-elevated">
                      <th className={th}>What you need</th>
                      <th className={th}>What to use</th>
                      <th className={th}>Cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {TOOLS.map((row) => (
                      <tr key={row.need}>
                        <td className={`px-2.5 sm:px-4 py-3 font-medium border-b border-border align-top ${row.tool === 'Cover Me' ? 'text-brand-light' : 'text-foreground'}`}>{row.need}</td>
                        <td className={td}>{row.tool}</td>
                        <td className={td}>{row.cost}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </GuideFigure>
          ),
        },
        {
          title: '1. Your state unemployment office: file in the first week',
          body: (
            <>
              <p>
                File a claim with the unemployment insurance program in the state where you worked. If that is not the state you live in, or you worked in several, the unemployment agency where you live can tell you how to file. The US Department of Labor says to contact your state&rsquo;s program &ldquo;as soon as possible after becoming unemployed&rdquo; (<a href="https://www.dol.gov/general/topic/unemployment-insurance" {...ext}>DOL, unemployment insurance</a>).
              </p>
              <p>
                CareerOneStop, a Department of Labor site, links to every state&rsquo;s office from its <a href="https://www.careeronestop.org/LocalHelp/UnemploymentBenefits/find-unemployment-benefits.aspx" {...ext}>unemployment benefits finder</a>. Each state sets its own rules for who qualifies, how much it pays and how severance or vacation pay counts, so ask your state office about yours. Keep a note of every job you apply to, in case your state asks for it.
              </p>
            </>
          ),
        },
        {
          title: '2. HealthCare.gov or COBRA: choose within 60 days',
          body: (
            <>
              <p>
                If your health insurance came through your job, you have two main choices. COBRA keeps you on your old plan. After a layoff it usually lasts 18 months, you have 60 days to elect it from the later of the day your coverage ends or the day you get the election notice, and you may have to pay &ldquo;up to 102% of the cost to the plan&rdquo; (<a href="https://www.dol.gov/general/topic/health-plans/cobra" {...ext}>DOL, COBRA</a>; <a href="https://www.dol.gov/agencies/ebsa/about-ebsa/our-activities/resource-center/faqs/cobra-continuation-health-coverage-workers" {...ext}>COBRA FAQ</a>). COBRA generally applies to employers with 20 or more employees.
              </p>
              <p>
                The other choice is a Marketplace plan. Losing job-based coverage may qualify you for a Special Enrollment Period, and you can apply if you lost coverage in the past 60 days or expect to lose it in the next 60 (<a href="https://www.healthcare.gov/coverage-outside-open-enrollment/special-enrollment-period/" {...ext}>HealthCare.gov</a>). Check the Marketplace price on <a href="https://www.healthcare.gov/unemployed/coverage/" {...ext}>HealthCare.gov&rsquo;s page for people who lost a job</a> before you pay for COBRA.
              </p>
            </>
          ),
        },
        {
          title: '3. An American Job Center: free career help near you',
          body: (
            <>
              <p>
                American Job Centers are sponsored by the US Department of Labor, and you can get free employment help at any of them (<a href="https://www.dol.gov/agencies/eta/american-job-centers" {...ext}>DOL, American Job Centers</a>). Counselors help you work out which jobs fit your skills and whether training would help, and many centers run workshops on resumes and interviews and have computers you can use. Some also help with applications for food benefits, Medicaid and child care.
              </p>
              <p>
                Find the nearest one with the <a href="https://www.careeronestop.org/LocalHelp/AmericanJobCenters/american-job-centers.aspx" {...ext}>American Job Center Finder</a> or by calling 1-877-US-2JOBS. Before you pay for career coaching, also ask your former employer whether it offers outplacement services, which some include with severance.
              </p>
            </>
          ),
        },
        {
          title: '4. LinkedIn and Indeed: find openings and tell people',
          body: (
            <>
              <p>
                LinkedIn and Indeed are free to search and both send job alerts for a saved search, so new postings come to you. On LinkedIn, you can mark your profile as open to work, and it&rsquo;s where former coworkers and managers will see that you&rsquo;re looking.
              </p>
              <p>
                A short message to people you worked with, saying what kind of role you want, can turn up openings before they&rsquo;re posted. If you&rsquo;re applying on employer sites, our guides to what your <Link href="/guides/workday-application-status">Workday</Link> and <Link href="/guides/greenhouse-application-status">Greenhouse</Link> application status means explain what you&rsquo;ll see after you apply.
              </p>
            </>
          ),
        },
        {
          title: '5. Huntr, Teal or a spreadsheet: track every application',
          body: (
            <>
              <p>
                Once you&rsquo;re applying to more than a handful of jobs, you need one place that lists each one. Huntr&rsquo;s free plan tracks up to 100 jobs, autofills applications with no limit and includes 2 tailored resumes. Pro costs $40 a month, or $160 every 6 months, which comes to $26.66 a month (<a href="https://huntr.co/pricing" {...ext}>Huntr pricing</a>). Teal&rsquo;s free plan tracks jobs with no limit, and Teal+ costs $13 every 7 days or $29 every 30 days (<a href="https://www.tealhq.com/pricing" {...ext}>Teal pricing</a>, December 11).
              </p>
              <p>
                A spreadsheet works too. Give it a column for the company, the job title, the link, the date you applied, which resume you sent and the status. When a recruiter calls, you&rsquo;ll know which version of your resume they&rsquo;re reading. To keep a weekly record of job contacts that you can print or download, use our <Link href="/guides/unemployment-work-search-log">free work search log</Link>.
              </p>
            </>
          ),
        },
        {
          title: '6. Cover Me: tailor each resume and cover letter',
          body: (
            <>
              <p>
                Sending the same resume to every job is quicker, but it describes your work in your last job&rsquo;s words, not the ones the next posting uses. Cover Me is a Chrome extension that works on the job posting you have open, on <Link href="/for/linkedin">LinkedIn</Link>, <Link href="/for/indeed">Indeed</Link>, Workday, Greenhouse and other job sites.
              </p>
              <p>
                One click rewrites your bullets, summary and skills in the posting&rsquo;s words and shows an <Link href="/guides/what-is-an-ats-score">ATS score</Link> with the keywords you&rsquo;re still missing. Another click writes a matching cover letter. A typical run takes about 30 seconds.
              </p>
              <p>
                A check removes any skill your original resume doesn&rsquo;t support. In a <Link href="/guides/best-ai-for-resume-tailoring">test of eight AI resume tools</Link> in November and December 2026, it was the only tool tested on all three resumes whose tailored resumes had no false or misleading claim.
              </p>
              <p>
                The free plan gives {L.free_starter} generations to start, then {L.free_weekly} a week, with no credit card. That&rsquo;s enough to try it on your first applications, but not for 20 a week. Pro is $15 a month or $35 every 3 months for up to {L.pro_daily} a day. Cover Me doesn&rsquo;t build a resume from scratch or fill in forms. If you&rsquo;d rather use a free chatbot, our <Link href="/guides/chatgpt-resume-prompts">ChatGPT resume prompts</Link> and <Link href="/guides/chatgpt-cover-letter-prompts">cover letter prompts</Link> show what to paste, and what to check in the answer.
              </p>
            </>
          ),
        },
        {
          title: '7. Simplify Copilot: fill in application forms',
          body: (
            <p>
              Many company sites make you type your work history into a form after you upload your resume. Simplify Copilot fills those forms in on Workday, Greenhouse, Lever and other hiring sites, with no limit on the free plan (<a href="https://simplify.jobs/copilot" {...ext}>Simplify Copilot</a>). Its AI writing needs Simplify+, at $19.99 a week or $39.99 a month (<a href="https://help.simplify.jobs/articles/5623502-whats-included-in-simplify-features-and-pricing" {...ext}>Simplify help center</a>). The <Link href="/guides/simplify-copilot-alternatives">Simplify Copilot alternatives</Link> guide compares other autofill tools.
            </p>
          ),
        },
        {
          title: '8. Jobscan or a free ATS checker: check your keywords',
          body: (
            <p>
              A resume checker compares your resume with a posting and lists the words you&rsquo;re missing. Jobscan gives 5 free scans a month, and Premium costs $49.95 a month (<a href="https://www.jobscan.co/pricing" {...ext}>Jobscan pricing</a>, December 11). Our <Link href="/guides/best-free-ats-resume-checkers">best free ATS resume checkers</Link> guide compares the free ones, and if you tailor with Cover Me, its score already shows the missing keywords.
            </p>
          ),
        },
        {
          title: 'How to apply to 20 jobs a week after a layoff',
          body: (
            <>
              <p>
                To send 20 tailored applications a week, build one master resume, find jobs in one sitting and tailor them in a second, read each one before you send it, and log it in a tracker. A tailoring tool does the rewriting, so no application starts from scratch.
              </p>
              <p>
                Plan for a pace you can keep for months. In November 2026, 1.9 million people, 28.0% of everyone unemployed in the US, had been looking for 27 weeks or longer (<a href="https://www.bls.gov/news.release/archives/empsit_12042026.htm" {...ext}>BLS, December 4, 2026</a>). Here is the routine step by step:
              </p>
              <ol className="list-decimal pl-6 space-y-2">
                <li>
                  <strong className="text-foreground">Build a master resume once.</strong> Put every role, tool and result you could use in one long document that you never send. A tailoring tool can only use what&rsquo;s there, so give it the real detail. In Cover Me, each tailored resume keeps only what fits the posting. The <Link href="/guides/master-resume">master resume guide</Link> shows how.
                </li>
                <li>
                  <strong className="text-foreground">Find jobs in one sitting.</strong> Go through your job alerts and save the postings where you meet the must-have requirements. Skip the rest.
                </li>
                <li>
                  <strong className="text-foreground">Tailor in a second sitting.</strong> Open each saved posting and tailor the resume and cover letter for it. Doing them in a batch keeps you from switching between searching and writing.
                </li>
                <li>
                  <strong className="text-foreground">Read each one before you send it.</strong> Check every bullet against your original resume and take out any tool, number or title you can&rsquo;t talk about in an interview.
                </li>
                <li>
                  <strong className="text-foreground">Log it and follow up.</strong> Add the job to your tracker with the date and resume version, and follow up on the ones you want most after a week or two.
                </li>
              </ol>
            </>
          ),
        },
        {
          title: 'How to explain a layoff on an application',
          body: (
            <p>
              Applications often ask why you left your last job. A layoff is a common, plain answer: write &ldquo;Position eliminated&rdquo; or &ldquo;Laid off in a reorganization&rdquo;, and if there is room, one sentence about what you want next. You don&rsquo;t need to explain the company&rsquo;s reasons or apologize. Our guide to <Link href="/guides/how-to-answer-job-application-questions">answering job application questions</Link> has a sample answer for reason for leaving, and for the other questions that come up most.
            </p>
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
