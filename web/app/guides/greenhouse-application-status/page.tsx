import type { Metadata } from 'next'
import Link from 'next/link'
import { GuideArticle, GuideFigure, ext } from '@/components/site/GuideArticle'
import { getGuide } from '@/lib/guides'
import { PLAN_LIMITS as L } from '@/lib/limits'

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.cover-me.dev'
const guide = getGuide('greenhouse-application-status')

const SOCIAL_DESCRIPTION = "What Active, Inactive and stages like In review mean in MyGreenhouse, why you may not get an email when it changes, and what to do next."

export const metadata: Metadata = {
  title: 'Greenhouse Application Status, Explained',
  description: "What your Greenhouse application status means: Active, Inactive, Not sharing updates, and stages like In review. Why it may not change, from Greenhouse's own help pages.",
  alternates: { canonical: `${BASE}/guides/${guide.slug}` },
  openGraph: {
    title: 'Greenhouse Application Status, Explained | Cover Me',
    description: SOCIAL_DESCRIPTION,
    url: `${BASE}/guides/${guide.slug}`,
    siteName: 'Cover Me',
    type: 'article',
    images: [{ url: `${BASE}${guide.image}`, width: 1600, height: 900, alt: 'Table of Greenhouse application statuses: Active, Inactive and Not sharing updates, with what each means' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Greenhouse Application Status, Explained | Cover Me',
    description: SOCIAL_DESCRIPTION,
    images: [`${BASE}${guide.image}`],
  },
}

const SOURCES = {
  faq: {
    name: 'Greenhouse’s FAQ for candidates',
    url: 'https://support.greenhouse.io/hc/en-us/articles/43418495049499-MyGreenhouse-FAQ-for-Candidates',
  },
  updates: {
    name: 'Greenhouse’s guide to sharing updates',
    url: 'https://support.greenhouse.io/hc/en-us/articles/35745912017435-Share-updates-in-MyGreenhouse',
  },
  stages: {
    name: 'Greenhouse’s guide to MyGreenhouse Stages',
    url: 'https://support.greenhouse.io/hc/en-us/articles/42201508536091-MyGreenhouse-Stages',
  },
}

type Source = keyof typeof SOURCES

const STATUSES: { status: string; means: string; next: string; sources: Source[] }[] = [
  {
    status: 'Active',
    means: 'MyGreenhouse doesn’t show your application as closed. Every application starts as Active, and a rejection can take days to show, so it doesn’t tell you anyone has read it.',
    next: 'Nothing yet. Keep applying elsewhere.',
    sources: ['faq', 'updates'],
  },
  {
    status: 'Inactive',
    means: 'The company closed your application, usually because they’re no longer considering you. It also shows if you moved the application to Inactive yourself.',
    next: 'Unless you moved it, treat it as a no. Ask the company if you want to know more.',
    sources: ['faq', 'updates'],
  },
  {
    status: 'Not sharing updates',
    means: 'The company doesn’t share statuses in MyGreenhouse, so this one won’t change.',
    next: 'Watch your email, or contact the company for the latest.',
    sources: ['faq'],
  },
]

const STAGES: { name: string; description: string }[] = [
  { name: 'Applied', description: 'Set by Greenhouse. Shown once you submit an application.' },
  { name: 'In review', description: 'Our hiring team is reviewing your application.' },
  { name: 'Initial screen', description: 'You have an initial screen coming up.' },
  { name: 'Interviewing', description: 'You have an interview with a member of the hiring team.' },
  { name: 'Hiring team interview', description: 'You have an interview with a member of the hiring team.' },
  { name: 'Team interview', description: 'You’re meeting with members of the team.' },
  { name: 'Technical interview', description: 'You’ll be assessed on technical or job-specific skills, often through problem-solving or a working session.' },
  { name: 'Assessment', description: 'You’ll complete an assessment, like a case study, live assessment, or working session, to show how you approach work.' },
  { name: 'Onsite interview', description: 'You’ll meet with team members in person (or remotely by video) across one or more interviews.' },
  { name: 'Executive interview', description: 'You have an interview with a senior leader.' },
  { name: 'Reference check', description: 'We’re checking your references.' },
  { name: 'Background check', description: 'We’re running a standard background check. This is a required step before your offer can be finalized.' },
  { name: 'Offer', description: 'We’ve extended an offer for this role and shared the details with you.' },
  { name: 'Hired', description: 'Set by Greenhouse. Shown once you accept an offer.' },
  { name: 'Application closed', description: 'Set by Greenhouse. Shown once the company rejects your application.' },
]

const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'What does "Inactive" mean on a Greenhouse application?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "It means the company closed your application, usually because they're no longer considering you. Greenhouse's FAQ for candidates says an application \"moves to Inactive when the company closes it, for example when they're no longer considering you for the role.\" You can also move an application to Inactive yourself, which only tidies your list and doesn't withdraw it.",
      },
    },
    {
      '@type': 'Question',
      name: 'Does Greenhouse tell you when you are rejected?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Not always. At companies that share statuses, Greenhouse marks an application Inactive after the company sends a rejection email, or 4 days after the rejection if no email is scheduled or sent. Greenhouse's guide for employers says \"Candidates are not notified about the change, but will see their status when they view their applications in MyGreenhouse.\" So Inactive can be the only answer you get.",
      },
    },
    {
      '@type': 'Question',
      name: 'What does "Active" mean on Greenhouse?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "It means MyGreenhouse doesn't show your application as closed. Greenhouse's FAQ for candidates says \"Your applications are Active by default\", so Active is where every application starts. It doesn't mean anyone has reviewed it, and a rejection can take days to turn it Inactive.",
      },
    },
    {
      '@type': 'Question',
      name: 'What does "In review" mean on Greenhouse?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "It's a stage companies can show you in MyGreenhouse, and Greenhouse says every standard stage setup starts with it. Greenhouse's default description for it is \"Our hiring team is reviewing your application.\" It's the first stage after Applied, so it doesn't tell you anyone has read your application yet. The company can replace that description with its own, and it only appears if the company has set up MyGreenhouse Stages.",
      },
    },
    {
      '@type': 'Question',
      name: 'What does "Not sharing updates" mean on MyGreenhouse?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "It means that company doesn't share status updates in MyGreenhouse. Greenhouse's FAQ for candidates says \"your status there won't change. Contact the company for the latest.\"",
      },
    },
  ],
}

function Cite({ source }: { source: Source }) {
  return (
    <a href={SOURCES[source].url} {...ext}>
      {SOURCES[source].name}
    </a>
  )
}

export default function Page() {
  const th = 'border-b border-line px-4 py-3 text-left font-bold text-muted-foreground'
  const td = 'border-b border-line px-4 py-3 align-top'
  const table = 'w-full overflow-hidden rounded-[8px] border border-line bg-white text-[14px]'
  return (
    <GuideArticle
      guide={guide}
      lede={
        <>
          A Greenhouse application can show Active or Inactive in your MyGreenhouse account, and some companies also show a stage such as In review or Interviewing. The company chooses what you see. Inactive usually means you weren&rsquo;t selected, and Greenhouse doesn&rsquo;t email you when it changes. Here is what each status and stage means, and what to do next.
        </>
      }
      tldr={[
        'Active: MyGreenhouse doesn’t show your application as closed. Every application starts there.',
        'Inactive: the company closed it, usually because they’re no longer considering you.',
        'Not sharing updates: that company doesn’t share statuses, so it won’t change.',
        'Greenhouse doesn’t email you when your application turns Inactive, and companies choose what you see.',
      ]}
      intro={
        <p>
          The meanings below come from Greenhouse&rsquo;s own help pages, for candidates and for the employers who use it, not from other job sites. I read them on November 30, 2026, and each row and quote links to the page it comes from. You see these statuses in MyGreenhouse, Greenhouse&rsquo;s account for job seekers at my.greenhouse.com.
        </p>
      }
      sections={[
        {
          title: 'Greenhouse application statuses and what they mean',
          body: (
            <>
              <p>
                In MyGreenhouse, each application is Active or Inactive. Companies choose whether to share that with you, so some applications say Not sharing updates instead.
              </p>
              <GuideFigure caption="What candidates see in MyGreenhouse, from the Greenhouse help pages linked in each row. Read November 30, 2026.">
                <div className="overflow-x-auto">
                  <table className={`${table} min-w-[640px]`} style={{ borderCollapse: 'collapse' }}>
                    <thead>
                      <tr className="bg-paper">
                        <th className={th}>Status</th>
                        <th className={th}>What it means</th>
                        <th className={th}>What to do</th>
                        <th className={th}>Source</th>
                      </tr>
                    </thead>
                    <tbody>
                      {STATUSES.map((s, i) => (
                        <tr key={s.status} className={i % 2 === 0 ? 'bg-surface' : 'bg-paper'}>
                          <td className={`${td} font-medium text-foreground`}>{s.status}</td>
                          <td className={`${td} text-muted-foreground`}>{s.means}</td>
                          <td className={`${td} text-muted-foreground`}>{s.next}</td>
                          <td className={`${td} text-muted-foreground [&_a]:text-brand-strong [&_a]:underline [&_a]:underline-offset-2 hover:[&_a]:text-brand-deep`}>
                            {s.sources.map((source, j) => (
                              <span key={source}>
                                {j > 0 && ', '}
                                <Cite source={source} />
                              </span>
                            ))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </GuideFigure>
              <p>
                Greenhouse&rsquo;s FAQ for candidates puts it plainly: &ldquo;Your applications are Active by default. An application moves to Inactive when the company closes it, for example when they&rsquo;re no longer considering you for the role&rdquo; (<Cite source="faq" />). Active is the starting point, so it means only that MyGreenhouse doesn&rsquo;t show a rejection yet. As the next section shows, a rejection can take days to appear.
              </p>
              <p>
                You can also move an application to Inactive yourself to tidy your list. That doesn&rsquo;t withdraw it: &ldquo;It doesn&rsquo;t change your application with the company, and you can&rsquo;t undo it&rdquo; (<Cite source="faq" />).
              </p>
            </>
          ),
        },
        {
          title: 'What “Inactive” means in Greenhouse',
          body: (
            <>
              <p>
                Inactive on a Greenhouse application means the company closed it, and in most cases that you weren&rsquo;t selected. Greenhouse&rsquo;s guide for employers says &ldquo;we&rsquo;ll update applications to &lsquo;inactive&rsquo; after you&rsquo;ve rejected the candidate&rdquo;, and lists when it happens (<Cite source="updates" />):
              </p>
              <ul>
                <li>&ldquo;After you send a rejection email&rdquo;</li>
                <li>&ldquo;After your scheduled rejection email is sent&rdquo;</li>
                <li>&ldquo;4 days after the date of the rejection, if no email is scheduled or sent&rdquo;</li>
              </ul>
              <h3>Why you might see Inactive with no email</h3>
              <p>
                The last case is the one with no email at all. The same guide says &ldquo;Candidates are not notified about the change, but will see their status when they view their applications in MyGreenhouse&rdquo; (<Cite source="updates" />). So if a company that shares statuses rejects you without sending an email, your application turns Inactive 4 days later, and that may be the only answer you get.
              </p>
            </>
          ),
        },
        {
          title: 'Greenhouse stages you may see, like In review',
          body: (
            <>
              <p>
                Some companies also show you a stage. Greenhouse calls these MyGreenhouse Stages, and the company decides which ones to use. Each stage name comes from a fixed list, with a short description that &ldquo;you can use as-is or replace&rdquo; (<Cite source="stages" />). Greenhouse adds Applied, Hired and Application closed by itself. Every standard setup starts with In review, so it&rsquo;s the first stage after Applied, and like Active it doesn&rsquo;t tell you anyone has read your application yet.
              </p>
              <GuideFigure
                caption={
                  <>
                    Greenhouse&rsquo;s stage names and its default description for each, quoted from <Cite source="stages" />. Applied, Hired and Application closed have no description, so their rows say when Greenhouse shows them. Read November 30, 2026.
                  </>
                }
              >
                <div className="overflow-x-auto">
                  <table className={`${table} min-w-[520px]`} style={{ borderCollapse: 'collapse' }}>
                    <thead>
                      <tr className="bg-paper">
                        <th className={th}>Stage</th>
                        <th className={th}>What Greenhouse says by default</th>
                      </tr>
                    </thead>
                    <tbody>
                      {STAGES.map((s, i) => (
                        <tr key={s.name} className={i % 2 === 0 ? 'bg-surface' : 'bg-paper'}>
                          <td className={`${td} font-medium text-foreground`}>{s.name}</td>
                          <td className={`${td} text-muted-foreground`}>{s.description}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </GuideFigure>
              <p>
                Greenhouse says candidates see &ldquo;the stages for the job they applied to and the description for the stage they&rsquo;re currently in&rdquo;, and that stages &ldquo;update automatically as you move candidates through your internal process&rdquo; (<Cite source="stages" />). Of the three Greenhouse adds itself, you see Applied once you submit an application, Hired once you accept an offer, and Application closed once the company rejects your application.
              </p>
              <p>
                Two things can make yours look different. The company may have written its own description for a stage. And companies that set up stages before Greenhouse fixed the list can keep their own stage names: &ldquo;Legacy stage setups keep showing their current names to candidates&rdquo; (<Cite source="stages" />). Companies turn stages on department by department, so if you see no stage at all, the company probably hasn&rsquo;t turned them on for that job.
              </p>
            </>
          ),
        },
        {
          title: 'Why your Greenhouse status hasn’t changed',
          body: (
            <>
              <p>
                MyGreenhouse shows only what the company chooses to share. Greenhouse&rsquo;s FAQ for candidates says &ldquo;You may see a high-level status, but not every step or decision in the hiring process. If your status hasn&rsquo;t changed, it may mean the hiring team hasn&rsquo;t shared a new update&rdquo; (<Cite source="faq" />). A recruiter can move you forward, or turn you down, before anything changes in your account.
              </p>
              <p>
                Greenhouse can&rsquo;t answer for the company either: &ldquo;MyGreenhouse and Greenhouse Support can&rsquo;t see a company&rsquo;s internal hiring decisions or contact recruiters for you&rdquo; (<Cite source="faq" />). If you need to know where you stand, the company you applied to is the only one who can tell you.
              </p>
              <h3>Why your application isn&rsquo;t in MyGreenhouse</h3>
              <p>Greenhouse gives three reasons an application can be missing (<Cite source="faq" />):</p>
              <ul>
                <li>&ldquo;The hiring company has not shared that application in MyGreenhouse.&rdquo;</li>
                <li>&ldquo;You didn&rsquo;t submit the application through a Greenhouse-hosted application. Applications submitted through LinkedIn, Indeed, or other third-party sites may not appear in MyGreenhouse.&rdquo;</li>
                <li>&ldquo;You applied with a different or incorrect email address.&rdquo;</li>
              </ul>
            </>
          ),
        },
        {
          title: 'Get your next Greenhouse application ready',
          body: (
            <>
              <p>
                While a status sits unchanged, put your time into the next application. I build <Link href="/">Cover Me</Link>, a Chrome extension that gets your documents ready for a Greenhouse application. Open the posting on job-boards.greenhouse.io or on the company&rsquo;s careers page, and click the Cover Me icon. It reads the job and tailors your resume to it, writes a cover letter from your resume, and gives you an ATS score for how well the resume covers the posting&rsquo;s keywords. For a written question in the form, right-click its box and choose &ldquo;Cover Me: write an answer&rdquo;. More on how it works with Greenhouse is on the <Link href="/for/greenhouse">Cover Me for Greenhouse</Link> page.
              </p>
              <p>
                Applied through Workday too? Its statuses work differently. See <Link href="/guides/workday-application-status">what your Workday application status means</Link>.
              </p>
            </>
          ),
        },
      ]}
      faq={faqJsonLd}
      cta={{
        title: 'Tailor your next Greenhouse application',
        body: `Open a Greenhouse posting and click the icon. Free with your own API key, or ${L.free_starter} generations to start, then ${L.free_weekly} a week. No credit card required.`,
      }}
    />
  )
}
