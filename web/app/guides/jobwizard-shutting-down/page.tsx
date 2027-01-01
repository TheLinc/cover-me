import type { Metadata } from 'next'
import Link from 'next/link'
import { GuideArticle, GuideFigure, ext } from '@/components/site/GuideArticle'
import { getGuide } from '@/lib/guides'
import { PLAN_LIMITS as L } from '@/lib/limits'

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.cover-me.dev'
const guide = getGuide('jobwizard-shutting-down')
const CHECKED = 'December 31, 2026'

export const metadata: Metadata = {
  title: { absolute: 'JobWizard Is Shutting Down: What to Do, Best Alternatives' },
  description: guide.description,
  alternates: { canonical: `${BASE}/guides/${guide.slug}` },
  openGraph: {
    title: 'JobWizard is shutting down: best alternatives | Cover Me',
    description: guide.description,
    url: `${BASE}/guides/${guide.slug}`,
    siteName: 'Cover Me',
    type: 'article',
    images: [{ url: `${BASE}${guide.image}`, width: 1600, height: 900, alt: guide.imageAlt }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'JobWizard is shutting down: best alternatives | Cover Me',
    description: guide.description,
    images: [`${BASE}${guide.image}`],
  },
}

const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'Is JobWizard shutting down?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Yes. JobWizard emailed its users on December 31, 2026 to say it is winding down and has stopped selling paid plans. It set paid features to end on December 31, 2026 at 16:00 UTC (11:00 a.m. Eastern), and it plans to finish shutting down on January 10, 2027. The email gives no reason.',
      },
    },
    {
      '@type': 'Question',
      name: 'How do I export my JobWizard data?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Email support@jobwizard.ai from the address linked to your JobWizard account and ask for a copy of your profile, resumes, saved answers and application history. The deadline is January 9, 2027 at 23:59 Beijing time, which is 15:59 UTC, 10:59 a.m. Eastern or 7:59 a.m. Pacific. JobWizard says it will process every request it receives by then, even after the service closes.',
      },
    },
    {
      '@type': 'Question',
      name: 'Will I get a JobWizard refund?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'JobWizard says it has turned off automatic renewal and issued refunds for eligible payments to the original payment method, and that you don’t need to do anything. Its email doesn’t say which payments are eligible.',
      },
    },
    {
      '@type': 'Question',
      name: 'What is the best JobWizard alternative?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: `It depends on what you used it for. To fill in application forms, Simplify Copilot is free with no limit. For forms and writing in one account, Jobright gave free users 4 autofills, 2 AI resumes and 2 cover letters a day when we checked in November and December 2026. To track jobs, Huntr's free plan holds up to 100. Cover Me, which we make, tailors your resume and writes a cover letter for each posting, ${L.free_starter} free to start, then ${L.free_weekly} a week. Its job tracker can import up to 500 jobs a day from a spreadsheet, on the free plan too. Cover Me doesn't fill in forms or submit applications.`,
      },
    },
    {
      '@type': 'Question',
      name: 'How do I move my JobWizard applications to another job tracker?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Ask JobWizard for your application history before January 9, 2027. If the file opens in Excel or Google Sheets, check for job title and company columns. We haven't seen JobWizard's file. Cover Me, which we make, imports up to 500 jobs a day from a CSV file or pasted rows. Careerflow also imports, but its free tracker holds 10 jobs.",
      },
    },
    {
      '@type': 'Question',
      name: 'What happens to applications I sent with an @apply.jobwizard.ai email?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Those employers have the @apply.jobwizard.ai address as your contact email. JobWizard says forwarding may stop as it closes, so you could miss an interview invitation or an offer. Sign in to each employer's application portal and change your contact email to your regular one as soon as you can. If a portal won't let you, email the recruiter from your regular address and name the job.",
      },
    },
    {
      '@type': 'Question',
      name: "How do I stop JobWizard's Gmail forwarding?",
      acceptedAnswer: {
        '@type': 'Answer',
        text: "If you set up JobWizard's email tracking, Gmail forwards your job emails to it. To stop it, open Gmail's settings on a computer and click See all settings. Under Forwarding and POP/IMAP, disable forwarding to the JobWizard address, then click Save Changes. Under Filters and Blocked Addresses, delete any filter that forwards to it.",
      },
    },
  ],
}

const MAILTO = `mailto:support@jobwizard.ai?subject=${encodeURIComponent('Copy of my account data')}&body=${encodeURIComponent('Hi,\n\nPlease send me a copy of the profile, resumes, saved answers and application history in my JobWizard account.\n\nThank you')}`

const DATES = [
  { date: 'December 31, 2026', what: 'Paid features end. JobWizard has already stopped selling paid plans.', time: '11:00 a.m. Eastern, 8:00 a.m. Pacific' },
  { date: 'January 9, 2027', what: 'Last chance to ask for a copy of your data.', time: '10:59 a.m. Eastern, 7:59 a.m. Pacific' },
  { date: 'January 10, 2027', what: 'JobWizard plans to finish shutting down.', time: 'No time given' },
]

type Row = { job: string; tool: string; href: string; free: string; paid: string }

const TOOLS: Row[] = [
  { job: 'Filling in forms and tracking email', tool: 'Simplify Copilot', href: 'https://simplify.jobs/copilot', free: 'Autofill with no limit, and a job tracker that can connect to Gmail', paid: '$19.99 a week or $39.99 a month' },
  { job: 'Tracking applications', tool: 'Huntr', href: 'https://huntr.co/pricing', free: 'Up to 100 jobs, unlimited autofill, 2 tailored resumes', paid: '$40 a month' },
  { job: 'Forms and writing in one account', tool: 'Jobright', href: '/guides/jobright-review', free: '4 autofills, 2 AI resumes and 2 cover letters a day', paid: '$17.99 a week or $49.99 a month' },
  { job: 'Resumes, letters, answers and tracking', tool: 'Cover Me', href: '/chrome-extension', free: `${L.free_starter} resumes or letters to start, then ${L.free_weekly} a week, plus ${L.answer_starter} answers, then ${L.answer_weekly} a week. A job tracker that imports from a spreadsheet. It doesn’t fill in forms`, paid: '$15 a month' },
]

const th = 'text-left px-4 py-3 font-bold text-muted-foreground border-b border-border'
const td = 'px-4 py-3 text-muted-foreground border-b border-border align-top'
const table = 'w-full text-[13.5px] bg-white border border-border rounded-[8px] overflow-hidden max-sm:[&_td]:px-3 max-sm:[&_th]:px-3 [&_a]:underline [&_a]:underline-offset-2'

export default function Page() {
  return (
    <GuideArticle
      guide={guide}
      lede={
        <>
          JobWizard is shutting down and plans to finish closing on January 10, 2027. Ask for a copy of your data before January 9. Simplify Copilot fills in forms for free, and Cover Me, which we make, tailors resumes and writes cover letters.
        </>
      }
      tldr={[
        'JobWizard emailed its users on December 31, 2026. It set paid features to end that day, and it plans to finish shutting down on January 10, 2027.',
        'To get your profile, resumes, saved answers and application history, email support@jobwizard.ai from your account’s address by January 9, 2027, 10:59 a.m. Eastern.',
        'If you applied with an @apply.jobwizard.ai address, change it to your regular email in each employer’s portal now, or you could miss an interview invitation.',
        'Paid plans won’t renew, and JobWizard says it has refunded eligible payments. You don’t need to do anything.',
        'Pick a replacement by what you used JobWizard for. Simplify Copilot fills in forms, and Huntr tracks up to 100 jobs for free. Cover Me, which we make, writes the resume and letter, and it can import your job list from a spreadsheet. Jobright does forms and writing in one account, with daily limits.',
      ]}
      intro={
        <p>
          The dates, the data request and the refund details come from the email JobWizard sent its users on {CHECKED}. On the same day its <a href="https://jobwizard.ai/pricing" {...ext}>pricing page</a> said &ldquo;JobWizard has stopped selling paid plans&rdquo; and that you can still sign in to manage your account. The email gives no reason for closing. We make Cover Me, so weigh its place here with that in mind. Other tools&rsquo; limits and prices come from their own pages, checked {CHECKED}, except Jobright&rsquo;s, which it shows only after sign-in and which we read in November and December 2026 (see the <Link href="/guides/jobright-review">Jobright review</Link>).
        </p>
      }
      sections={[
        {
          title: 'When JobWizard shuts down',
          body: (
            <GuideFigure caption={`The dates in JobWizard’s email to its users, ${CHECKED}. We converted the times to US time zones.`}>
              <div className="overflow-x-auto">
                <table className={table} style={{ borderCollapse: 'collapse' }}>
                  <thead>
                    <tr className="bg-elevated">
                      <th className={th}>Date</th>
                      <th className={th}>What happens</th>
                    </tr>
                  </thead>
                  <tbody>
                    {DATES.map((row) => (
                      <tr key={row.date}>
                        <td className={`${td} font-medium !text-foreground sm:whitespace-nowrap`}>{row.date}</td>
                        <td className={td}>
                          <span className="block text-foreground">{row.what}</span>
                          <span className="mt-1 block">{row.time}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </GuideFigure>
          ),
        },
        {
          title: 'What to do before January 9, 2027',
          body: (
            <ol>
              <li>
                <strong>Ask for a copy of your data.</strong> Send the request by January 8 to be safe. Email <a href={MAILTO}>support@jobwizard.ai</a> from the address linked to your JobWizard account, and ask for your profile, resumes, saved answers and application history. The link opens an email with that request already written. The cutoff is January 9 at 10:59 a.m. Eastern, 7:59 a.m. Pacific. JobWizard says it will process every request it receives by then, even after the service closes.
              </li>
              <li>
                <strong>Save what you can yourself.</strong> While you can still sign in, keep your own copy of any resume, cover letter or answer you want to reuse. JobWizard&rsquo;s <a href="https://jobwizard.ai/support" {...ext}>support page</a> says your resumes are in the extension: open it on any job page, click your profile, then &ldquo;My Resume List&rdquo;. Copy cover letters and saved answers into a document of your own.
              </li>
              <li>
                <strong>Change any @apply.jobwizard.ai email on your applications.</strong> Skip this if you only ever applied with your own email. If you used a JobWizard address, the employer has it as your contact email, and JobWizard says forwarding may stop as it closes. Sign in to each employer&rsquo;s application portal and change it to your regular email as soon as you can. On Workday, only you can change it, not the recruiter (<a href="https://kb.wisconsin.edu/workday/152462" {...ext}>Workday help from the University of Wisconsin</a>). If a portal won&rsquo;t let you, email the recruiter from your regular address and name the job you applied for.
              </li>
              <li>
                <strong>Stop Gmail forwarding to JobWizard.</strong> Skip this if you never set up its email tracking. On a computer, open Gmail&rsquo;s settings, click &ldquo;See all settings&rdquo;, then check two tabs. Under &ldquo;Forwarding and POP/IMAP&rdquo;, if your mail goes to a JobWizard address, <a href="https://support.google.com/mail/answer/10957" {...ext}>disable forwarding</a> and save. Under &ldquo;Filters and Blocked Addresses&rdquo;, <a href="https://support.google.com/mail/answer/6579" {...ext}>delete any filter</a> that forwards to a JobWizard address.
              </li>
            </ol>
          ),
        },
        {
          title: 'What to use instead of JobWizard',
          body: (
            <>
              <p>
                JobWizard filled in forms, answered custom questions, tailored resumes, wrote cover letters, scored your match, tracked applications and tracked email. The easiest way to replace it is to pick by the job you used it for. For the match score, our <Link href="/ats-checker">free ATS resume checker</Link> compares your resume with a posting without an account.
              </p>
              <GuideFigure caption={`JobWizard alternatives by what you used it for, from each company’s own pages on ${CHECKED}. Jobright’s figures are from November and December 2026, after sign-in.`}>
                <div className="overflow-x-auto">
                  <table className={table} style={{ borderCollapse: 'collapse' }}>
                    <thead>
                      <tr className="bg-elevated">
                        <th className={th}>What you used it for, and what to use now</th>
                        <th className={th}>Free plan, and what paid costs</th>
                      </tr>
                    </thead>
                    <tbody>
                      {TOOLS.map((row) => (
                        <tr key={row.tool}>
                          <td className={`${td} w-[42%]`}>
                            {row.job}
                            <span className="mt-1 block font-medium">
                              {row.href.startsWith('/') ? <Link href={row.href} className="text-brand-light">{row.tool}</Link> : <a href={row.href} {...ext} className="text-brand-light">{row.tool}</a>}
                              {row.tool === 'Cover Me' && <span className="font-normal"> (we make it)</span>}
                            </span>
                          </td>
                          <td className={td}>
                            <span className="block text-foreground">{row.free}</span>
                            <span className="mt-1 block">Paid from {row.paid}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </GuideFigure>
              <p>
                <strong>Simplify Copilot</strong> fills in application forms for free, with &ldquo;no limit on how many applications you can submit&rdquo;, on Workday, Greenhouse, iCIMS, Taleo, Avature, Lever and SmartRecruiters (<a href="https://simplify.jobs/copilot" {...ext}>Copilot page</a>). Its free job tracker can also connect to Gmail. AI resumes, cover letters and answers to custom questions need Simplify+, at $19.99 a week or $39.99 a month (<a href="https://help.simplify.jobs/articles/5623502-whats-included-in-simplify-features-and-pricing" {...ext}>Simplify help center</a>).
              </p>
              <p>
                <strong>Huntr</strong>&rsquo;s free plan tracks up to 100 jobs and includes unlimited autofill and 2 tailored resumes. Pro is $40 a month (<a href="https://huntr.co/pricing" {...ext}>Huntr pricing</a>).
              </p>
              <p>
                <strong>Jobright</strong> covers both forms and writing in one account, on top of its own job board. When we checked in November and December 2026, a free account got 4 autofills, 2 AI resumes and 2 cover letters a day. Turbo cost $17.99 a week or $49.99 a month on December 7, 2026.
              </p>
              <p>
                <strong>Cover Me</strong>, which we make, works on the job posting you have open. It tailors your resume, writes a cover letter, and drafts answers to written application questions for you to edit. The free plan gives {L.free_starter} resumes or letters to start, then {L.free_weekly} a week, and {L.answer_starter} answers to start, then {L.answer_weekly} a week, counted apart. Pro is $15 a month. It holds up to 5 saved resumes. It also keeps a job tracker with the stages Applied, Interviewing, Offer and Closed, on the free plan too. Import jobs, on the Applications page, adds up to 500 jobs a day from a CSV file or from rows pasted from Excel or Google Sheets, and it uses none of your free resumes or letters. Cover Me doesn&rsquo;t fill in application forms and doesn&rsquo;t submit them, so it isn&rsquo;t a full JobWizard replacement.
              </p>
              <p>
                If Jobright&rsquo;s daily limits are too low for you, use two extensions: Simplify Copilot for the form, and Cover Me for the resume, letter and answers. Both have free plans, and Simplify&rsquo;s own AI writing starts at $19.99 a week. The <Link href="/guides/simplify-copilot-alternatives">Simplify Copilot alternatives</Link> and the <Link href="/guides/best-chrome-extensions-for-job-applications">best Chrome extensions for job applications</Link> compare more tools.
              </p>
            </>
          ),
        },
        {
          title: 'Subscriptions and refunds',
          body: (
            <p>
              JobWizard says it has turned off automatic renewal and issued refunds for eligible payments to the original payment method, and that you don&rsquo;t need to do anything. The email doesn&rsquo;t say which payments are eligible. If you expected a refund and don&rsquo;t see one, email support@jobwizard.ai.
            </p>
          ),
        },
        {
          title: 'Moving your application list',
          body: (
            <>
              <p>
                JobWizard&rsquo;s email doesn&rsquo;t say what kind of file your history will come in. If it opens in Excel or Google Sheets, keep a copy there. These are the places the list can go:
              </p>
              <ul>
                <li>Huntr&rsquo;s free plan holds up to 100 jobs. Its help center covers exporting your jobs but shows no way to import a list, so ask its support first, or add your open applications by hand.</li>
                <li>Careerflow&rsquo;s tracker can <a href="https://help.careerflow.ai/en/articles/10151776-how-to-bulk-import-jobs" {...ext}>bulk import jobs from a spreadsheet</a>, but its free tracker holds up to 10 jobs, according to its help center.</li>
                <li>Cover Me keeps a board of your jobs by stage, on the free plan too. You can import up to 500 jobs a day, from a CSV file or by pasting rows copied from Excel or Google Sheets. Each row needs a job title and a company. A link, a date and a stage are optional. You see every job before it&rsquo;s saved. We haven&rsquo;t seen the file JobWizard sends, so open yours first and check that it has those two columns.</li>
                <li>A spreadsheet of your own holds any number of jobs, and you keep it whatever happens to a tool.</li>
              </ul>
            </>
          ),
        },
      ]}
      faq={faqJsonLd}
      cta={{
        title: 'Tailor your resume and letter on the posting, free',
        body: `A free account gets ${L.free_starter} generations to start, then ${L.free_weekly} a week. No credit card required.`,
      }}
    />
  )
}
