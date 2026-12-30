import type { Metadata } from 'next'
import Link from 'next/link'
import { GuideArticle, GuideFigure, ext } from '@/components/site/GuideArticle'
import { getGuide } from '@/lib/guides'
import { storeUrl } from '@/lib/utils'

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.cover-me.dev'
const guide = getGuide('best-chrome-extensions-for-job-applications')

export const metadata: Metadata = {
  title: { absolute: 'Best Chrome Extensions for Job Applications (2026), Compared' },
  description: guide.description,
  alternates: { canonical: `${BASE}/guides/${guide.slug}` },
  openGraph: {
    title: 'Best Chrome extensions for job applications (2026) | Cover Me',
    description: guide.description,
    url: `${BASE}/guides/${guide.slug}`,
    siteName: 'Cover Me',
    type: 'article',
    images: [{ url: `${BASE}${guide.image}`, width: 1600, height: 900, alt: 'Chrome extensions for job applications sorted by job, with free limits' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Best Chrome extensions for job applications (2026) | Cover Me',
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
      name: 'What is the best Chrome extension for job applications?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'For most people, two free ones together: Simplify Copilot to fill in application forms, and Cover Me, which runs this site, to rewrite your resume and write the cover letter for the posting you have open. Simplify Copilot autofills with no limit on its free plan. Cover Me gives 10 generations to start, then 5 a week. Cover Me also puts each job you use it for on a board you can track, and you can add other jobs you applied to by hand. To save jobs you haven’t started on, Huntr and Teal both do that from LinkedIn and Indeed for free.',
      },
    },
    {
      '@type': 'Question',
      name: 'What is the best Chrome extension for tailoring a resume to a job posting?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Cover Me, which runs this site, is the one here built mainly for tailoring. It reads the posting you have open, rewrites your resume's bullets, summary and skills for it, scores the match out of 100 and writes a cover letter. It removes any skill your original resume doesn't support. The free plan gives 10 generations to start, then 5 a week. JobWizard also lists 30 resume retouches a week on its free plan.",
      },
    },
    {
      '@type': 'Question',
      name: 'Is there a free Chrome extension that autofills job applications?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Yes. Simplify Copilot and Huntr both say autofill is unlimited on their free plans. JobWizard's free plan autofills 30 jobs a week, and Jobright's 4 a day. Simplify, JobWizard and Jobright each say their autofill leaves the submit button to you.",
      },
    },
    {
      '@type': 'Question',
      name: 'Which Chrome extension writes cover letters for free?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Cover Me writes a cover letter for the posting you have open within its free generations, 10 to start and then 5 a week. JobWizard's free plan lists 30 cover letters a week, Jobright's gives 2 a day, and Teal's free plan has 2 cover letter credits. Simplify, Careerflow and Jobscan keep AI cover letters on paid plans.",
      },
    },
    {
      '@type': 'Question',
      name: 'Which Chrome extension shows the keywords missing from my resume?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Jobalytics is free and shows a 0 to 100 match score with the missing keywords. Cover Me shows an ATS score out of 100 and every missing keyword after it tailors your resume. JobWizard's match score is always free, Teal's free plan shows the top 5 keywords, and Simplify's extension has a keyword panel, though Simplify doesn't say whether it's free.",
      },
    },
    {
      '@type': 'Question',
      name: 'Do AI resume tailoring tools make up experience?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Some do. In a November 26, 2026 test, six AI tools tailored up to three resumes that lacked what the job asked for, and a separate AI that didn't know which tool wrote what checked every claim. With every suggestion accepted, Jobscan's AI Optimize added a false claim to all three resumes, and Teal's AI summaries on its free plan got the applicants' years of experience wrong. Of the tools tried on all three resumes, Cover Me, which runs this site, was the only one whose tailored resumes had no false or misleading claim. Whatever you use, check every line against what you've really done before you send it.",
      },
    },
    {
      '@type': 'Question',
      name: 'Do these extensions submit applications for me?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Their autofill doesn't, according to Simplify, JobWizard and Jobright: it fills the form and you press submit. Cover Me doesn't autofill or submit forms. Some makers sell submitting separately: Simplify's paid Autopilot fills and submits without a review step, Jobright's AI Agent can submit applications, with limited use on the free plan, and Jobscan's paid plans include 2 auto-apply credits a month.",
      },
    },
  ],
}

const CHECKED = 'November 27, 2026'
const STORE_CHECKED = 'December 11, 2026'
const STORE = storeUrl('guide-extensions')

type Tool = { name: string; store: string; job: string; free: string; paid: string; sites: string; users: string; source: string; sourceLabel: string }

const TOOLS: Tool[] = [
  {
    name: 'Simplify Copilot',
    store: 'https://chromewebstore.google.com/detail/simplify-copilot-autofill/pbanhockgagggenencehbnadejlgchfc',
    job: 'Autofill',
    free: 'Autofill with no limit, job tracker; AI tailoring and cover letters need Simplify+',
    paid: 'Simplify+ $19.99 a week or $39.99 a month',
    sites: 'Workday, Greenhouse, Lever, iCIMS, Taleo, SmartRecruiters; LinkedIn and Indeed for keywords',
    users: '500,000 users, 4.8 from 3.9K ratings',
    source: 'https://simplify.jobs/copilot',
    sourceLabel: 'Copilot page',
  },
  {
    name: 'JobWizard',
    store: 'https://chromewebstore.google.com/detail/jobwizard-ai-job-applicat/kbhgdbfkbgkokgkkdhnnlmkhnokjmfib',
    job: 'Autofill',
    free: '30 autofills, 30 cover letters and 30 resume retouches a week; match score and tracker',
    paid: '$6.99 for 7 days, or $17.99 a month',
    sites: 'Workday, Greenhouse, Lever, Ashby, iCIMS, SmartRecruiters, Taleo, LinkedIn Easy Apply',
    users: '10,000 users, 4.4 from 138 ratings',
    source: 'https://jobwizard.ai/pricing',
    sourceLabel: 'Pricing',
  },
  {
    name: 'Jobright Autofill',
    store: 'https://chromewebstore.google.com/detail/jobright-autofill-%E2%80%93-insta/odcnpipkhjegpefkfplmedhmkmmhmoko',
    job: 'Autofill',
    free: '4 autofills, 2 AI resumes and 2 cover letters a day',
    paid: 'Turbo $17.99 a week or $49.99 a month',
    sites: 'Workday, Greenhouse, Lever, iCIMS, Ashby, Workable',
    users: '300,000 users, 5.0 from 446 ratings',
    source: '/guides/jobright-review',
    sourceLabel: 'upgrade page after sign-in, November 21 and December 7',
  },
  {
    name: 'Huntr',
    store: 'https://chromewebstore.google.com/detail/huntr-job-search-tracker/mihdfbecejheednfigjpdacgeilhlmnf',
    job: 'Job tracking',
    free: 'Track 100 jobs, autofill with no limit, 2 tailored resumes',
    paid: 'Pro $40 a month or $90 every 3 months',
    sites: 'Saves from LinkedIn, Indeed, Dice, Greenhouse, Lever and other sites',
    users: '90,000 users, 4.6 from 1.3K ratings',
    source: 'https://huntr.co/pricing',
    sourceLabel: 'Pricing',
  },
  {
    name: 'Teal',
    store: 'https://chromewebstore.google.com/detail/teal-job-search-companion/opafjjlpbiaicbbgifbejoochmmeikep',
    job: 'Job tracking',
    free: 'Unlimited job tracking, top 5 keywords, 2 cover letter credits',
    paid: 'Teal+ $13 every 7 days or $29 every 30 days',
    sites: '40+ job boards including LinkedIn, Indeed and Glassdoor, and a bookmark on any site',
    users: '200,000 users, 4.7 from 3.2K ratings',
    source: 'https://www.tealhq.com/pricing',
    sourceLabel: 'Pricing',
  },
  {
    name: 'Careerflow',
    store: 'https://chromewebstore.google.com/detail/careerflow-ai-job-applica/iadokddofjgcgjpjlfhngclhpmaelnli',
    job: 'Job tracking',
    free: '10 tracked jobs; the extension saves jobs and runs the LinkedIn optimizer; no AI cover letters',
    paid: 'Premium $8.99 a week or $23.99 a month',
    sites: 'Saves from 45+ job sites including LinkedIn and Indeed; autofills Greenhouse, Lever and Workable',
    users: '200,000 users, 4.3 from 288 ratings',
    source: 'https://help.careerflow.ai/en/articles/10605570-free-vs-premium-access',
    sourceLabel: 'Help center',
  },
  {
    name: 'Jobscan',
    store: 'https://chromewebstore.google.com/detail/jobscan-job-search-tracke/apppjobnbahbomhgmcgolplkpigjlofl',
    job: 'Job tracking',
    free: '5 resume scans a month and the job tracker',
    paid: '$49.95 a month, or $89.95 every 3 months',
    sites: 'Saves from Indeed, LinkedIn and Glassdoor',
    users: '10,000 users, 4.3 from 45 ratings',
    source: 'https://app.jobscan.co/plan',
    sourceLabel: 'Plans',
  },
  {
    name: 'Cover Me',
    store: STORE,
    job: 'Tailoring and cover letters',
    free: '10 tailored resumes or cover letters to start, then 5 a week; ATS score; a board of the jobs you use it for, plus any you add by hand',
    paid: 'Pro $15 a month or $35 every 3 months',
    sites: 'LinkedIn, Indeed, Greenhouse, Lever, Workday, Ashby, BambooHR, Workable, Loxo; paste from any site',
    users: '412 users, 5.0 from 6 ratings, checked December 22, 2026',
    source: '/#pricing',
    sourceLabel: 'Pricing',
  },
  {
    name: 'Jobalytics',
    store: 'https://chromewebstore.google.com/detail/jobalytics-resume-keyword/fkiljfkkceaopbpfgfmjdnkiejaifkgd',
    job: 'ATS keyword check',
    free: 'Free: 0 to 100 match score and missing keywords',
    paid: 'No paid plan',
    sites: 'LinkedIn, Indeed and, it says, any job listing',
    users: '200,000 users, 4.3 from 228 ratings',
    source: 'https://www.jobalytics.co/',
    sourceLabel: 'Website',
  },
]

const th = 'text-left px-4 py-3 font-bold text-muted-foreground border-b border-border'
const td = 'px-4 py-3 text-muted-foreground border-b border-border align-top'

export default function Page() {
  return (
    <GuideArticle
      guide={guide}
      lede={
        <>
          For most people, two free Chrome extensions cover job applications: Simplify Copilot to fill in forms, and Cover Me, which we make, to tailor your resume, write the cover letter and track the jobs you apply to.
        </>
      }
      tldr={[
        'Best for filling in forms: Simplify Copilot. Its free autofill has no limit, and you press submit yourself.',
        'Best for tailoring your resume and cover letter: Cover Me. It rewrites your resume for the posting you have open and writes the letter, 10 to start and then 5 a week free.',
        'Best for tracking every job you save: Huntr for a board with autofill, up to 100 jobs free, or Teal for unlimited free tracking. Cover Me tracks the jobs you tailor a resume or write a letter for, plus any you add by hand after applying.',
        'Best for a free keyword check: Jobalytics, which has no paid plan.',
        'Most free cover letters: JobWizard, 30 a week, alongside 30 autofills.',
      ]}
      intro={
        <p>
          We make Cover Me, so weigh its place in this list with that in mind. Every other fact comes from each extension&rsquo;s Chrome Web Store listing and its maker&rsquo;s pricing and help pages, read on {CHECKED}, except Jobright&rsquo;s limits and prices, which it shows only after sign-in and which come from the <Link href="/guides/jobright-review">Jobright review</Link>: limits from November 21 and prices from December 7. I didn&rsquo;t install the other tools, so the job sites listed are the ones each maker names, and where a maker&rsquo;s own pages disagree about a limit, a price or a job site, this page says so. Free plans and store numbers change often, so check one before you rely on it.
        </p>
      }
      sections={[
        {
          title: 'Chrome extensions for job applications at a glance',
          body: (
            <GuideFigure caption={`Each extension sorted by its main job. Limits and prices from each maker’s site, checked ${CHECKED}, except Jobright’s limits (November 21) and prices (December 7). Users and ratings from the Chrome Web Store, checked ${STORE_CHECKED}.`}>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-[13.5px] [&_a]:underline [&_a]:underline-offset-2 bg-white border border-border rounded-[8px] overflow-hidden" style={{ borderCollapse: 'collapse' }}>
                  <thead>
                    <tr className="bg-elevated">
                      <th className={th}>Extension</th>
                      <th className={th}>Free plan</th>
                      <th className={th}>Paid from</th>
                      <th className={th}>Job sites it names</th>
                    </tr>
                  </thead>
                  <tbody>
                    {TOOLS.map((t) => (
                      <tr key={t.name}>
                        <td className={`${td} font-medium ${t.name === 'Cover Me' ? 'text-brand-light' : 'text-foreground'}`}>
                          <a href={t.store} {...ext}>{t.name}</a>
                          <span className="mt-1 block text-[12.5px] font-normal text-muted-foreground">{t.job}. {t.users}</span>
                        </td>
                        <td className={td}>
                          {t.free} ({t.source.startsWith('http') ? <a href={t.source} {...ext}>{t.sourceLabel}</a> : <Link href={t.source}>{t.sourceLabel}</Link>})
                        </td>
                        <td className={td}>{t.paid}</td>
                        <td className={td}>{t.sites}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </GuideFigure>
          ),
        },
        {
          title: 'Which Chrome extensions work best together?',
          body: (
            <>
              <p>
                Cover Me writes for the job, and Simplify Copilot fills in the form. Their free plans don&rsquo;t overlap much: Simplify charges for AI resumes and cover letters, and Cover Me doesn&rsquo;t autofill forms.
              </p>
              <ol>
                <li>Open the job posting and click Cover Me. It rewrites your resume for that job and writes a cover letter.</li>
                <li>Read both, then download them.</li>
                <li>Open the application and let Simplify Copilot fill in the form.</li>
                <li>Attach your new resume and letter, check every field, and press submit yourself.</li>
              </ol>
              <p>
                With a free account, Cover Me puts the job on your dashboard under Applied, and you move it to Interviewing, Offer or Closed. You can also add jobs you applied to without it by typing the title and company. To save jobs before you apply, or keep notes and interview dates, add Huntr or Teal.
              </p>
            </>
          ),
        },
        {
          title: 'Best for autofill: Simplify Copilot, JobWizard and Jobright',
          body: (
            <>
              <p>
                Autofill extensions copy your profile into application forms on employer sites, so you don&rsquo;t type your work history into Workday again. They save the most time when you apply on company career pages. Their autofill fills the form and leaves the submit button to you.
              </p>
              <p>
                <strong>Simplify Copilot</strong> is the most used extension here, with 500,000 users. Simplify says its free autofill has &ldquo;no limit on how many applications you can submit&rdquo; and works on &ldquo;over 100 job boards and application portals including Workday, Greenhouse, iCIMS, Taleo, Avature, Lever, and SmartRecruiters&rdquo; (<a href="https://simplify.jobs/copilot" {...ext}>Copilot page</a>). It also reads LinkedIn and Indeed postings to show keywords missing from your resume. Its store listing advertises AI tailored resumes and cover letters, but the <a href="https://help.simplify.jobs/articles/5623502-whats-included-in-simplify-features-and-pricing" {...ext}>help center</a> puts both behind Simplify+, at $19.99 a week, $39.99 a month or $89.99 for 3 months. Simplify+ also includes Autopilot, which fills and submits &ldquo;without a review step&rdquo;. The listing says &ldquo;thousands of job boards&rdquo;, so the two pages disagree on coverage. The <Link href="/guides/simplify-copilot-alternatives">Simplify Copilot alternatives</Link> guide compares it with seven other tools.
              </p>
              <p>
                <strong>JobWizard</strong> has the most generous free AI quota of the autofill tools. Its <a href="https://jobwizard.ai/pricing" {...ext}>pricing page</a> lists 30 job autofills, 30 cover letters, 30 resume retouches and 30 keyword suggestions a week, with the match score and application tracker &ldquo;always free&rdquo;. Its store listing calls the allowance a &ldquo;free daily quota&rdquo;, but the pricing page counts it by the week. Its <a href="https://jobwizard.ai/features/smart-autofill" {...ext}>autofill page</a> names Workday, Greenhouse, Lever, Ashby, iCIMS, SmartRecruiters, Oracle Taleo and LinkedIn Easy Apply. Paid plans start at $6.99 for 7 days with no auto-renew, behind a toggle on the pricing page, or $17.99 a month. The store listing says JobWizard &ldquo;never submits an application for you&rdquo;. It&rsquo;s small, with 10,000 users, and its own site claims 30K+.
              </p>
              <p>
                <strong>Jobright Autofill</strong> says it supports &ldquo;MyWorkdayJobs, Greenhouse, Lever, iCIMS, Ashby, Workable and more&rdquo;, and that with autofill you &ldquo;review, edit, and submit&rdquo; each form yourself (<a href="https://jobright.ai/job-autofill" {...ext}>autofill page</a>). Its separate AI Agent can submit applications for you, with limited use on the free plan. Jobright doesn&rsquo;t publish its free limits or prices before you sign in. Its upgrade page, checked for the <Link href="/guides/jobright-review">Jobright review</Link> on November 21, 2026, gave a free account 4 autofills, 2 AI resumes and 2 cover letters a day. On December 7, 2026, it listed Turbo at $17.99 a week or $49.99 a month. That review also compares it with Simplify.
              </p>
            </>
          ),
        },
        {
          title: 'Best for job tracking: Huntr, Teal, Careerflow and Jobscan',
          body: (
            <>
              <p>
                Trackers add a save button to job postings. One click copies the title, company and description onto a board where you move each application from saved to applied to interview.
              </p>
              <p>
                <strong>Huntr</strong>&rsquo;s free plan tracks up to 100 jobs and includes &ldquo;Unlimited Application Autofills&rdquo;, 2 job-tailored resumes and basic resume matching (<a href="https://huntr.co/pricing" {...ext}>pricing</a>). Its listing says it saves jobs from &ldquo;Indeed and LinkedIn, boards like Dice and Dribbble, and ATS systems like Greenhouse and Lever&rdquo;. Neither page names Workday. Pro is $40 a month, or $90 every 3 months, and adds AI cover letters and the full keyword list.
              </p>
              <p>
                <strong>Teal</strong>&rsquo;s free plan has unlimited job tracking, keyword matching for the top 5 keywords of a posting, and AI credits for 5 resume bullets, 2 summaries and 2 cover letters (<a href="https://www.tealhq.com/pricing" {...ext}>pricing</a>). The extension &ldquo;supports 40+ job boards, including LinkedIn, Indeed, Glassdoor&rdquo; (<a href="https://www.tealhq.com/tool/job-search-chrome-extension" {...ext}>extension page</a>), and since May 2025 it can bookmark a job on any site. Neither its listing nor its current pages mention autofill, and its store listing was last updated June 26, 2025, the oldest here. Teal+ is $13 every 7 days, $29 every 30 days or $79 every 90 days. The <Link href="/guides/teal-review">Teal review</Link> has more.
              </p>
              <p>
                <strong>Careerflow</strong> saves jobs from &ldquo;45+ job platforms including LinkedIn, Indeed, Monster, USAJobs&rdquo;, according to its store listing. Its <a href="https://help.careerflow.ai/en/articles/10605570-free-vs-premium-access" {...ext}>help center</a> gives a free account &ldquo;Up to 10 jobs tracked&rdquo; and limits the free extension to the LinkedIn optimizer, saving jobs and adding contacts. Its <a href="https://www.careerflow.ai/premium" {...ext}>pricing page</a> instead marks the free tracker and autofill &ldquo;Included (Will be limited soon)&rdquo;. Both keep AI cover letters on Premium, from $8.99 a week or $23.99 a month, and give free users a basic keyword score; the pricing page lists the full ATS Score and Keyword Analyzer as Premium only. Its <a href="https://www.careerflow.ai/autofill" {...ext}>autofill page</a> names Greenhouse, Workday and Lever, but its <a href="https://help.careerflow.ai/en/articles/9023726-an-always-up-to-date-list-of-the-job-boards-careerflow-ai-supports" {...ext}>help center&rsquo;s list</a> of autofill sites leaves out Workday. The <Link href="/guides/careerflow-review">Careerflow review</Link> covers its refund terms and what users report.
              </p>
              <p>
                <strong>Jobscan</strong>&rsquo;s extension saves jobs to its tracker from Indeed, LinkedIn and Glassdoor (<a href="https://www.jobscan.co/job-tracker" {...ext}>job tracker page</a>). To see how well you match a saved job, you run a resume scan, and the free plan includes 5 a month (<a href="https://app.jobscan.co/plan" {...ext}>plans</a>). AI rewriting and cover letters are on paid plans, at $49.95 a month or $89.95 every 3 months. The <Link href="/guides/jobscan-review">Jobscan review</Link> covers what its match rate measures.
              </p>
            </>
          ),
        },
        {
          title: 'Best for tailoring your resume and cover letter: Cover Me',
          body: (
            <>
              <p>
                <strong>Cover Me</strong> is a <Link href="/chrome-extension">resume tailor Chrome extension</Link> that works on the job posting you have open. Click Tailor and it rewrites your resume&rsquo;s bullets, summary and skills in the posting&rsquo;s words, then shows an <Link href="/guides/what-is-an-ats-score">ATS score</Link> out of 100 with every keyword you&rsquo;re still missing. Click Generate and it writes a cover letter for that job. A check removes any skill your original resume doesn&rsquo;t support, and job titles, employers and dates never change. For a written question on the application, right-click its box and Cover Me types an answer from your resume and the posting, for you to edit.
              </p>
              <p>
                When AI tools rewrite a resume, they can make things up, because the easy way to raise a match score is to copy the job&rsquo;s requirements into your past. On November 26, 2026, I gave six AI tools up to three resumes each that lacked what the job asked for, and a separate AI that didn&rsquo;t know which tool wrote what checked every claim. With every suggestion accepted, Jobscan&rsquo;s AI Optimize put a false claim into all three resumes, such as &ldquo;Developed E-Commerce marketing sites&rdquo; for a developer who builds analytics dashboards. On its free plan, Teal&rsquo;s AI summaries got the years of experience wrong: a nurse with four years on a hospital ward became a &ldquo;Dedicated nurse with 1 year of experience in Acute Care&rdquo;. Jobscan and Teal do this writing on their websites, not in their Chrome extensions. Of the tools tried on all three resumes, Cover Me, which we make, was the only one whose tailored resumes had no false or misleading claim. The <Link href="/guides/best-ai-for-resume-tailoring">full test</Link> has the resumes, the quotes, and where Cover Me fell short, including a made-up detail in one of its cover letters.
              </p>
              <p>
                In December 2026, we compared its cover letters with those of seven other tools, including JobWizard, Jobright and Teal. Three AI judges picked Cover Me&rsquo;s letter in 72 of 78 comparisons. We had improved it after a first round, where it was 56 of 78, and the other tools didn&rsquo;t get a second try. The <Link href="/guides/ai-cover-letter-tools-judged-by-ai">cover letter study</Link> shows every letter.
              </p>
              <p>
                It reads postings on <Link href="/for/linkedin">LinkedIn</Link>, <Link href="/for/indeed">Indeed</Link>, <Link href="/for/greenhouse">Greenhouse</Link>, <Link href="/for/lever">Lever</Link>, <Link href="/for/workday">Workday</Link>, <Link href="/for/ashby">Ashby</Link> and <Link href="/for/loxo">Loxo</Link>, plus BambooHR and Workable, and you can paste a posting from any other site. Its readers are tested against live LinkedIn postings every week.
              </p>
              <p>
                The free account gives 10 tailored resumes or cover letters to start, then 5 a week, plus 5 answers to application questions to start, then 5 a week, with no credit card. Pro is $15 a month or $35 every 3 months, for up to 25 a day. Either account tracks the jobs you use it for on a board, and you can add other jobs you applied to by hand. With your own OpenAI or Claude API key it&rsquo;s unlimited and needs no account, but there&rsquo;s no board. It&rsquo;s the smallest extension here, with 412 users and a 5.0 rating from 6 ratings on its <a href={STORE} {...ext}>Chrome Web Store listing</a> on December 22, 2026. Cover Me doesn&rsquo;t autofill or submit application forms, so pair it with an autofill tool if you want both.
              </p>
            </>
          ),
        },
        {
          title: 'Best for a free ATS keyword check: Jobalytics',
          body: (
            <>
              <p>
                <strong>Jobalytics</strong> does one thing. On a posting, click Analyze and it gives &ldquo;an instant match score from 0-100&rdquo; and lists the keywords missing from your resume. Its listing says it&rsquo;s &ldquo;100% free and works on every job board and any job listing online&rdquo;, and its <a href="https://www.jobalytics.co/" {...ext}>site</a> names LinkedIn and Indeed. It has 200,000 users and no paid plan. Its pages don&rsquo;t mention saving jobs, autofill or rewriting, and its website footer still reads &ldquo;© 2019-2021&rdquo;, though the extension was updated on November 16, 2026.
              </p>
              <p>
                Several tools above also check keywords: JobWizard&rsquo;s match score is always free, Teal shows the top 5 keywords free, Simplify has a keyword panel, and Cover Me scores the tailored resume. Each counts keywords its own way, so the same resume gets a different number in each, and none is the score an employer&rsquo;s system shows a recruiter. For a check without installing anything, the <Link href="/ats-checker">free ATS resume checker</Link> takes a pasted posting and resume.
              </p>
            </>
          ),
        },
        {
          title: 'What about auto-apply extensions?',
          body: (
            <p>
              Auto-apply bots such as LazyApply and LoopCV send applications for you, with little or no review of each one, and they aren&rsquo;t ranked here.
            </p>
          ),
        },
        {
          title: 'Which one should you use?',
          body: (
            <>
              <ul>
                <li><strong>You apply on Workday and other company sites.</strong> Simplify Copilot&rsquo;s free autofill saves the most typing.</li>
                <li><strong>You want your resume rewritten for each job.</strong> Use Cover Me. It scores the result against the posting, removes any skill your resume doesn&rsquo;t support, and writes a matching letter.</li>
                <li><strong>You want to track your applications.</strong> Cover Me&rsquo;s board holds the jobs you use it for, and you can add others by hand once you&rsquo;ve applied. To save jobs before you apply, or keep notes and contacts, use Huntr or Teal.</li>
                <li><strong>You want the most free cover letters.</strong> JobWizard gives 30 a week.</li>
                <li><strong>You only want to see missing keywords.</strong> Jobalytics is free.</li>
              </ul>
              <p>
                The <Link href="/guides/tailor-resume-to-job-description">guide to tailoring your resume</Link> shows what good tailoring changes. For checkers that run on a website and not in Chrome, see <Link href="/guides/free-jobscan-alternatives">free Jobscan alternatives</Link>.
              </p>
            </>
          ),
        },
        {
          title: 'How these were checked',
          body: (
            <p>
              On {CHECKED}, I read each extension&rsquo;s Chrome Web Store listing for its users, rating, update date and what it says it does, then its maker&rsquo;s pricing page and help articles for free limits, prices and supported job sites. On {STORE_CHECKED} I read the listings again for users and ratings. Pages that load their prices with JavaScript were opened in a browser. I didn&rsquo;t install the other extensions or create accounts for this page, so the job sites are the ones each maker names. Jobright shows its limits only after sign-in, so those come from the account made for the Jobright review on November 21. The extensions are the ones that pages AI tools cite for this question name most often, plus Jobright, JobWizard, Careerflow and Jobalytics. Grammar checkers and general AI sidebars are left out.
            </p>
          ),
        },
      ]}
      faq={faqJsonLd}
      cta={{
        title: 'Tailor your resume on the posting, free',
        body: 'A free account gets 10 tailored resumes or cover letters to start, then 5 a week. No credit card required.',
      }}
    />
  )
}
