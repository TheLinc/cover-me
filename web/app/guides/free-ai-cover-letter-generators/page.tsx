import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import Link from 'next/link'
import { GuideArticle, GuideFigure, ext } from '@/components/site/GuideArticle'
import { getGuide } from '@/lib/guides'
import { PLAN_LIMITS as L } from '@/lib/limits'
import { storeUrl } from '@/lib/utils'

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.cover-me.dev'
const guide = getGuide('free-ai-cover-letter-generators')
const STORE = storeUrl('guide-free-cover-letter-generators')
const FILES = `/guides/${guide.slug}`
const SOCIAL = 'Seven of 16 tools keep writing AI cover letters for free, four stop after a few, and five charge for them. Plus what 8 tools wrote for the same jobs.'

export const metadata: Metadata = {
  title: { absolute: 'Free AI Cover Letter Generators: 16 Checked, Dec 2026' },
  description: guide.description,
  alternates: { canonical: `${BASE}/guides/${guide.slug}` },
  openGraph: {
    title: guide.title,
    description: SOCIAL,
    url: `${BASE}/guides/${guide.slug}`,
    siteName: 'Cover Me',
    type: 'article',
    images: [{ url: `${BASE}${guide.image}`, width: 1600, height: 900, alt: guide.imageAlt }],
  },
  twitter: {
    card: 'summary_large_image',
    title: guide.title,
    description: SOCIAL,
    images: [`${BASE}${guide.image}`],
  },
}

const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'Is there a completely free AI cover letter generator?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Yes. On December 15, 2026, Enhancv's cover letter generator wrote letters with no sign-up and no payment, and AIApply's page offers the same. ChatGPT, Claude and Gemini write them on their free plans, JobWizard gives 30 a week and Jobright 2 a day.",
      },
    },
    {
      '@type': 'Question',
      name: 'Which AI cover letter generators are free with no sign-up?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Enhancv and AIApply write a letter on their generator pages with no account. AIApply asks for one only to download or save the letter. ChatGPT and Gemini also work signed out. Claude, JobWizard, Jobright, Teal, Huntr, Resume Worded, Resume.io and Cover Me need an account.',
      },
    },
    {
      '@type': 'Question',
      name: "Is Jobscan's cover letter generator free?",
      acceptedAnswer: {
        '@type': 'Answer',
        text: "No. Jobscan's cover letter generator is on Premium, at $49.95 a month or $89.95 every 3 months, as of December 15, 2026. Jobscan has a free trial, and it bills you when it ends unless you cancel.",
      },
    },
    {
      '@type': 'Question',
      name: 'Can you write a cover letter for free on Rezi or Kickresume?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Not with AI. Rezi\'s pricing page says "The Free plan doesn\'t include cover letters", and Pro is $29 billed monthly. Kickresume\'s AI writer isn\'t on its free plan, and Premium is $24 billed monthly, or $96 for a year. Both were checked on December 15, 2026.',
      },
    },
    {
      '@type': 'Question',
      name: 'How many free cover letters does Teal give you?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Two. A free Teal account comes with 2 AI cover letters, and they don't refill. After that you need Teal+, at $13 a week, $29 every 30 days or $79 every 3 months, as of December 15, 2026.",
      },
    },
    {
      '@type': 'Question',
      name: 'Do free AI cover letter generators make things up?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Sometimes. In a December 2026 test of 8 tools, an AI checker found 2 made-up statements in Teal\'s four letters. One told an accounting employer the applicant was "currently working toward my CPA", which isn\'t on the resume. ChatGPT, Gemini and others stretched real experience in places. The test was run by the maker of Cover Me, one of the 8 tools. Check every claim before you send a letter.',
      },
    },
  ],
}

const src = (href: string, label: string) => (
  <a href={href} {...ext}>
    {label}
  </a>
)

const FREE: { group: string; rows: { tool: string; free: string; account: string; paid: string; source: ReactNode }[] }[] = [
  {
    group: 'Keeps writing for free',
    rows: [
      {
        tool: 'Enhancv',
        free: '“Generate as many cover letters as you need”',
        account: 'No',
        paid: 'Pro, CA$39 a month',
        source: (
          <>
            {src('https://enhancv.com/cover-letter-generator/', 'Generator page')}, {src('https://enhancv.com/pricing/', 'pricing')}
          </>
        ),
      },
      {
        tool: 'AIApply',
        free: 'Free on its generator page. No limit stated',
        account: 'No, except to download or save',
        paid: 'Premium, $29 a month',
        source: (
          <>
            {src('https://aiapply.co/cover-letter-generator', 'Generator page')}, {src('https://support.aiapply.co/en/articles/15126913-premium-plans-account', 'help center')}
          </>
        ),
      },
      { tool: 'ChatGPT', free: 'Unlimited text chats. Attaching files has a daily limit', account: 'No', paid: 'Go, CA$11 a month', source: src('https://chatgpt.com/pricing', 'ChatGPT pricing') },
      { tool: 'Gemini', free: 'Free, with a usage limit that refills', account: 'No', paid: 'Google AI Plus, CA$6.99 a month', source: src('https://gemini.google/subscriptions/', 'Gemini plans') },
      { tool: 'Claude', free: 'Free, with a 5-hour limit and a weekly limit', account: 'Yes', paid: 'Pro, $20 a month', source: src('https://claude.com/pricing', 'Claude pricing') },
      { tool: 'JobWizard', free: '30 a week', account: 'Yes, and Chrome', paid: 'Plus, $19.99 for 30 days', source: src('https://jobwizard.ai/pricing', 'JobWizard pricing') },
      {
        tool: 'Jobright',
        free: '2 a day, as shown in the app',
        account: 'Yes',
        paid: 'Turbo, $17.99 a week',
        source: (
          <>
            {src('https://jobright.ai/', 'Jobright')}, <Link href="/guides/jobright-review">review</Link>
          </>
        ),
      },
    ],
  },
  {
    group: 'Free a few times, then paid',
    rows: [
      { tool: 'Teal', free: '2 in total. They don’t refill', account: 'Yes', paid: 'Teal+, $13 a week', source: src('https://www.tealhq.com/pricing', 'Teal pricing') },
      { tool: 'Resume Worded', free: '“Your first cover letter is free”', account: 'Yes', paid: 'Pro. I didn’t check the price', source: src('https://resumeworded.com/ai-cover-letter-generator', 'Generator page') },
      { tool: 'Huntr', free: '“A small number of complimentary AI credits”', account: 'Yes', paid: 'Pro, $40 a month', source: src('https://huntr.co/pricing', 'Huntr pricing') },
      {
        tool: 'Resume.io',
        free: '1 in total. Its pages disagree on whether you can download it as a PDF for free',
        account: 'Yes',
        paid: 'CA$3.95 for 7 days, then CA$31.95 every 4 weeks',
        source: (
          <>
            {src('https://resume.io/cover-letter-builder', 'Letter builder')}, {src('https://resume.io/pricing', 'pricing')}
          </>
        ),
      },
    ],
  },
  {
    group: 'AI letters are paid only',
    rows: [
      { tool: 'Jobscan', free: 'None. The free trial bills you when it ends', account: 'Yes', paid: 'Premium, $49.95 a month', source: src('https://app.jobscan.co/plan', 'Jobscan plans') },
      { tool: 'Kickresume', free: 'None. The AI writer isn’t on the free plan', account: 'Yes', paid: 'Premium, $24 a month', source: src('https://www.kickresume.com/en/pricing/', 'Kickresume pricing') },
      { tool: 'Rezi', free: 'None. “The Free plan doesn’t include cover letters”', account: 'Yes', paid: 'Pro, $29 a month', source: src('https://www.rezi.ai/pricing', 'Rezi pricing') },
      { tool: 'Simplify', free: 'None. You can type your own letter for free', account: 'Yes', paid: 'Simplify+, $19.99 a week', source: src('https://simplify.jobs/cover-letter-builder', 'Letter builder') },
      { tool: 'Careerflow', free: 'None', account: 'Yes', paid: 'Premium, $8.99 a week', source: src('https://www.careerflow.ai/premium', 'Careerflow pricing') },
    ],
  },
  {
    group: 'The one I make',
    rows: [
      {
        tool: 'Cover Me',
        free: `${L.free_starter} to start, then ${L.free_weekly} a week, letters and resumes counted together`,
        account: 'Yes, and Chrome',
        paid: 'Pro, $15 a month',
        source: (
          <>
            {src(STORE, 'Chrome Web Store')}, <Link href="/#pricing">pricing</Link>
          </>
        ),
      },
    ],
  },
]

const CLAIMS = [
  { tool: 'Enhancv', letters: 4, invented: '0, 0', stretched: '0, 0', words: 312 },
  { tool: 'Cover Me, round 2', letters: 4, invented: '0', stretched: '0', words: 257 },
  { tool: 'Cover Me, round 1', letters: 4, invented: '0', stretched: '1', words: 281 },
  { tool: 'JobWizard', letters: 4, invented: '0, 0', stretched: '1, 0', words: 218 },
  { tool: 'Jobright', letters: 2, invented: '0, 0', stretched: '1, 1', words: 263 },
  { tool: 'Claude', letters: 4, invented: '0, 1', stretched: '0, 1', words: 387 },
  { tool: 'ChatGPT', letters: 4, invented: '0, 0', stretched: '4, 4', words: 369 },
  { tool: 'Gemini', letters: 4, invented: '0, 0', stretched: '8, 5', words: 357 },
  { tool: 'Teal', letters: 4, invented: '2, 2', stretched: '3, 3', words: 282 },
]

const ROUND_1 = [
  ['Claude', 25, 0, 1],
  ['GPT (ChatGPT’s AI)', 25, 0, 1],
  ['Gemini', 6, 16, 4],
]
const ROUND_2 = [
  ['Claude', 26, 0, 0],
  ['GPT (ChatGPT’s AI)', 26, 0, 0],
  ['Gemini', 20, 3, 3],
]
const PICK_HEAD = ['Judge', 'Picked Cover Me', 'Picked other tool', 'No clear pick']

const JOBS = [
  { slug: 'hr-generalist', label: 'Human resources generalist' },
  { slug: 'executive-assistant', label: 'Executive assistant to a CEO' },
  { slug: 'content-marketing-manager', label: 'Senior content marketing manager' },
  { slug: 'senior-accountant', label: 'Senior accountant' },
]

const file = (name: string, label: string) => (
  <a href={`${FILES}/${name}`} {...ext}>
    {label}
  </a>
)

const TABLE = 'w-full overflow-hidden rounded-[8px] border border-line bg-white text-[14px] [&_a]:text-brand-strong [&_a]:underline [&_a]:underline-offset-2 hover:[&_a]:text-brand-deep'
const TH = 'border-b border-line px-3 py-3 text-left font-bold text-muted-foreground'
const TD = 'border-b border-line px-3 py-3 align-top text-muted-foreground'

function FreeTable() {
  return (
    <GuideFigure caption="From each tool's own pages on December 15, 2026, except Enhancv's price (December 11), AIApply's (November 19) and Jobright's (December 7). I saw Jobright's limit and price, and that Teal's letters don't refill, while signed in. I checked on November 28 that ChatGPT, Gemini and AIApply work without an account. ChatGPT, Gemini, Enhancv and Resume.io showed me Canadian prices. Most of these cost less per month if you pay for several months at once. Plans change, so check the linked page before you pay.">
      <div className="overflow-x-auto">
        <table className={`${TABLE} min-w-[600px]`} style={{ borderCollapse: 'collapse' }}>
          <thead>
            <tr className="bg-paper">
              <th className={TH}>Tool and source</th>
              <th className={TH}>Free AI cover letters</th>
              <th className={TH}>Account needed?</th>
              <th className={TH}>Shortest paid plan</th>
            </tr>
          </thead>
          {FREE.map((g) => (
            <tbody key={g.group}>
              <tr>
                <th colSpan={4} scope="rowgroup" className="border-b border-line bg-paper px-3 py-2.5 text-left font-bold text-ink">
                  {g.group}
                </th>
              </tr>
              {g.rows.map((r) => (
                <tr key={r.tool} className="bg-surface">
                  <td className={TD}>
                    <div className="font-medium text-foreground">{r.tool}</div>
                    <div className="mt-1 text-[13px]">{r.source}</div>
                  </td>
                  <td className={TD}>{r.free}</td>
                  <td className={TD}>{r.account}</td>
                  <td className={TD}>{r.paid}</td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </GuideFigure>
  )
}

function NumberTable({ head, rows, caption }: { head: string[]; rows: (string | number)[][]; caption: string }) {
  return (
    <GuideFigure caption={caption}>
      <div className="overflow-x-auto">
        <table className={`${TABLE} max-sm:text-[13px] max-sm:[&_td]:px-1.5 max-sm:[&_th]:px-1.5 max-sm:[&_th]:text-[12px]`} style={{ borderCollapse: 'collapse' }}>
          <thead>
            <tr className="bg-paper">
              {head.map((h, i) => (
                <th key={h} className={i ? `${TH} !text-right` : TH}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r[0]} className="bg-surface">
                {r.map((c, i) => (
                  <td key={head[i]} className={`${TD} ${i ? 'text-right tabular-nums' : 'font-medium text-foreground'}`}>
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </GuideFigure>
  )
}

const HR_LETTERS = readFileSync(join(process.cwd(), 'public', FILES, 'hr-generalist-letters.txt'), 'utf8')
  .split(/^===== /m)
  .slice(1)
  .map((part) => {
    const [name, text] = part.split(/ =====\n/)
    return { name, text: text.trim() }
  })

function FullLetter({ tool }: { tool: string }) {
  const letter = HR_LETTERS.find((l) => l.name === tool || l.name.startsWith(`${tool} (`))
  if (!letter) throw new Error(`No HR letter from ${tool}`)
  return (
    <details className="rounded-[12px] border border-line bg-surface px-5 py-3">
      <summary className="cursor-pointer font-medium text-ink">
        Read the full letter<span className="sr-only"> from {tool}</span>
      </summary>
      <div className="mt-3 whitespace-pre-line text-[15px] leading-[1.65] text-ink-2">{letter.text}</div>
    </details>
  )
}

function Opening({ children }: { children: ReactNode }) {
  return <blockquote className="border-l-2 border-line pl-5 text-ink">{children}</blockquote>
}

export default function Page() {
  return (
    <GuideArticle
      guide={guide}
      lede={
        <>
          I checked 16 AI cover letter tools on December 15, 2026. Seven keep writing letters for free, four stop after a few, and five include AI letters only on a paid plan: Jobscan, Kickresume, Rezi, Simplify and Careerflow. Then I gave seven tools with free letters, and Cover Me, the one I make, the same resumes and job ads. You can read all 34 letters here.
        </>
      }
      tldr={[
        'No account at all: Enhancv and AIApply. ChatGPT and Gemini also work signed out.',
        'Most free letters with a stated number: JobWizard, 30 a week.',
        'Free only a few times: Teal gives 2 letters in total, and Resume Worded and Resume.io give 1.',
        'An AI checked the letters against the resumes twice and found nothing added in Enhancv’s four. Teal told one employer the applicant was working toward an accounting license, which isn’t on the resume.',
        'I ran this test to improve Cover Me, so it has two rounds. In round 1, Claude and GPT picked Cover Me’s letter in 25 of 26 comparisons, and Gemini picked the other tool’s in 16 of 26. I then rewrote how Cover Me writes. In round 2, Claude and GPT picked it in all 26 and Gemini in 20. The other tools didn’t get a second try, so round 2 favors Cover Me.',
      ]}
      intro={
        <p>
          I make Cover Me, so I have a reason to want it to look good. I ran this test to find out where its letters fall short. I&rsquo;m always adapting them to follow best practices, sound more human and make a stronger case for the person applying. That&rsquo;s why there are two rounds, and why you can read every letter in full, including the ones a judge liked better than mine. This is a small test, with four jobs and one letter per job in each round. It shows you what each tool writes, but it&rsquo;s too small to crown a winner.
        </p>
      }
      sections={[
        {
          title: 'Which AI cover letter generators are actually free?',
          body: (
            <>
              <p>
                &ldquo;Free&rdquo; means different things on these sites. Some give you a free account but charge for the AI letter. Others give you one or two and then ask for a card. This table only covers letters that AI writes for you.
              </p>
              <FreeTable />
              <p>
                Two of these are easy to get wrong. Rezi&rsquo;s pricing page said in November that its free plan lets you &ldquo;create unlimited cover and resignation letters&rdquo;, and now it says the free plan has none. Simplify&rsquo;s letter builder says &ldquo;Write a letter for free, or generate one with Simplify+&rdquo;, so the free part is you typing.
              </p>
            </>
          ),
        },
        {
          title: 'What each free tool wrote',
          body: (
            <>
              <p>
                These are the first paragraphs for one of the four jobs, a human resources (HR) generalist at a manufacturer. The applicant, Brianna Coleman, is made up. She has seven years in HR support. Her best result is that fewer new hires quit after she started interviewing them about how the job was going. Open &ldquo;Read the full letter&rdquo; under any of them to see the rest.
              </p>

              <h3>Claude</h3>
              <Opening>
                I&rsquo;m applying for the Human Resources Generalist position at Calloway Molded Products. For the past seven years I&rsquo;ve supported hourly workforces at Harrowgate Distribution Co., most recently as the HR Coordinator for three warehouses and about 520 employees. The posting&rsquo;s focus on being a visible, approachable partner while keeping processes organized and consistent describes the work I do every day.
              </Opening>
              <FullLetter tool="Claude" />
              <p>
                Plain, and close to the resume. Claude&rsquo;s letters were also the longest, at 387 words on average, so plan to cut. I ran it on my paid account, with the AI its free plan uses by default.
              </p>

              <h3>ChatGPT</h3>
              <Opening>
                I am excited to apply for the Human Resources Generalist position at Calloway Molded Products. With seven years of progressive human resources and administrative experience, I have developed a strong foundation in employee support, recruiting coordination, onboarding, employee relations, and HR compliance. I am particularly interested in this opportunity because it combines hands-on HR operations with the chance to contribute to a positive workplace culture and support employees and leaders across the organization.
              </Opening>
              <FullLetter tool="ChatGPT" />
              <p>
                All four of ChatGPT&rsquo;s letters opened with &ldquo;excited to apply&rdquo; or &ldquo;writing to express my interest&rdquo;. Change that first line. These <Link href="/guides/chatgpt-cover-letter-prompts">ChatGPT cover letter prompts</Link> help.
              </p>

              <h3>Gemini</h3>
              <Opening>
                I am excited to apply for the Human Resources Generalist position at Calloway Molded Products. With seven years of hands-on HR experience supporting a 520-person workforce across three warehouses&mdash;most of them hourly employees&mdash;I bring the practical operations mindset, discretion, and organized follow-through that a manufacturing environment relies on.
              </Opening>
              <FullLetter tool="Gemini" />
              <p>Three of Gemini&rsquo;s four letters turned the middle into a labeled list, which reads like a second resume.</p>

              <h3>Enhancv</h3>
              <Opening>
                I am an HR Coordinator with seven years of human resources experience seeking the Human Resources Generalist position at Calloway Molded Products. At Harrowgate Distribution Co, I support three warehouses and 520 employees, most of them hourly, with responsibilities spanning recruiting support, onboarding, employee records, policy questions, and employee relations documentation.
              </Opening>
              <FullLetter tool="Enhancv" />
              <p>
                No account, no payment, and nothing added to the resume. It mostly lists duties, and all four letters start with who the applicant is and the job they&rsquo;re &ldquo;seeking&rdquo;. Add a reason you want this job.
              </p>

              <h3>JobWizard</h3>
              <Opening>
                Supporting 520 employees across three warehouses has shown me how much thoughtful, dependable HR support shapes the employee experience. I&rsquo;m excited to bring that hands-on experience to the Human Resources Generalist role at Calloway Molded Products.
              </Opening>
              <FullLetter tool="JobWizard" />
              <p>
                The shortest letters, at 218 words on average. None of the four had a greeting or a name at the end, so add both. It&rsquo;s a Chrome extension that reads the job page you have open. The made-up ads aren&rsquo;t on any real site, so I showed each one on a job site&rsquo;s page in my own browser and opened JobWizard there. When I pasted an ad into its box instead, the letter named neither the company nor the job.
              </p>

              <h3>Jobright</h3>
              <Opening>
                I am applying for the Human Resources Generalist position with Calloway Molded Products. My seven years of human resources experience supporting hourly employees and operational leaders have prepared me to strengthen recruiting, onboarding, employee support, and accurate people processes.
              </Opening>
              <FullLetter tool="Jobright" />
              <p>
                Clear, but a little stiff. I have two Jobright letters, not four. The <Link href="/guides/jobright-review">Jobright review</Link> covers the rest of the site.
              </p>

              <h3>Teal</h3>
              <Opening>
                Seven years into supporting warehouse teams, I&rsquo;ve learned that HR&rsquo;s real value shows up in the small, consistent things: a new hire&rsquo;s first day going smoothly, a records system leaders can actually trust, and an employee relations issue handled with care instead of chaos. That&rsquo;s the kind of generalist I&rsquo;ve been for Harrowgate Distribution, and it&rsquo;s the role I&rsquo;d bring to Calloway Molded Products.
              </Opening>
              <FullLetter tool="Teal" />
              <p>
                To me, the one with the most personality. It also calls her a generalist, and her title is coordinator. The <Link href="/guides/teal-review">Teal review</Link> covers what else is free there.
              </p>

              <h3>Cover Me</h3>
              <p>There are two, because I changed how Cover Me writes between the rounds. This is round 2, which is how it writes now.</p>
              <Opening>
                I&rsquo;m the HR coordinator for three warehouses and 520 employees, most of them hourly, and every Monday I run orientation for our newest hires. I want to be the Human Resources Generalist at Calloway Molded Products because you&rsquo;ve put recruiting, onboarding and the employee experience in one role, and I want a hand in all three.
              </Opening>
              <FullLetter tool="Cover Me, round 2" />
              <p>
                Two sentences in, you know who she is, which job she wants and why. The reason comes from the job ad, though, so swap in a more personal one if you have it.
              </p>
              <p>This is round 1, from the day before.</p>
              <Opening>
                In 2024, first-90-day turnover at Harrowgate Distribution hit 41%, so I ran stay interviews. A year later it was 29%. I&rsquo;m an HR Coordinator for 520 employees, most of them hourly, and the Human Resources Generalist role at Calloway Molded Products puts recruiting and onboarding first, which is the part of my job I like best. Your work depends on people with different expertise collaborating across functions, and that starts with new hires staying past their first few months.
              </Opening>
              <FullLetter tool="Cover Me, round 1" />
              <p>
                Round 1 led with her best result, but it didn&rsquo;t name the job until the third sentence, and all three AI judges marked it down for that. It also stretched a little. She schedules interviews and sends offer letters, so calling that &ldquo;recruiting&rdquo; was generous.
              </p>
            </>
          ),
        },
        {
          title: 'Did the free tools make anything up?',
          body: (
            <>
              <p>
                Teal did. Two statements in its letters had nothing behind them on the resume. The serious one was in the accounting letter. The job ad requires a CPA, the US accounting license, or progress toward one. The resume mentions neither, and Teal wrote:
              </p>
              <Opening>
                I&rsquo;m currently working toward my CPA and have spent almost nine years building the kind of multi-entity, audit-ready accounting discipline that a healthcare-adjacent, growth-stage company like Meridell needs.
              </Opening>
              <p>
                An employer could ask about that in the interview, and the applicant would have no answer. The other was small. Teal said an HR checklist &ldquo;came out of&rdquo; a file audit, and the resume lists the two separately.
              </p>
              <NumberTable
                head={['Tool', 'Letters', 'Made up', 'Stretched', 'Words']}
                rows={CLAIMS.map((c) => [c.tool, c.letters, c.invented, c.stretched, c.words])}
                caption="Statements in each tool's letters that the resume doesn't support. “Stretched” means it starts from something real and makes it bigger. An AI, Claude, checked the letters against the resumes without being told which tool wrote them. It did that once in each round, so “8, 5” means 8 the first time and 5 the second, for the same letters. Each set of Cover Me letters was checked once. Jobright has two letters, so its counts can't be compared with the others. Words is the average length of a letter, without the greeting and sign-off."
              />
              <p>
                Some of the stretches are mild, such as Gemini turning &ldquo;journal entries&rdquo; into &ldquo;complex journal entries&rdquo;. Others you would want to fix. ChatGPT claimed &ldquo;board and investor coordination&rdquo; experience for an assistant whose resume shows a board and no investors.
              </p>
              <p>
                The checker wasn&rsquo;t even, so don&rsquo;t read much into a small difference. The assistant&rsquo;s resume lists jobs in Atlanta but doesn&rsquo;t say she lives there. The checker called that a stretch when ChatGPT said it. It passed Claude&rsquo;s &ldquo;I live in Atlanta&rdquo; the first time and called it made up the second, and it never flagged Gemini, Teal or Cover Me for much the same claim. It also passed &ldquo;nine years&rdquo; in Cover Me&rsquo;s round 2 accounting letter, where the resume says almost nine. I&rsquo;d count that as a stretch, so read that 0 as a 1.
              </p>
            </>
          ),
        },
        {
          title: 'How AI judges compared the letters with Cover Me’s',
          body: (
            <>
              <p>
                I asked three AIs to read Cover Me&rsquo;s letter next to each other tool&rsquo;s letter for the same job, with the tool names removed. That made 26 comparisons for each judge. Every comparison ran twice with the letters swapped, and a pick counted only when the judge chose the same letter both times.
              </p>

              <h3>Round 1</h3>
              <NumberTable head={PICK_HEAD} rows={ROUND_1} caption="26 comparisons per judge, December 15, 2026. “No clear pick” means the judge changed its answer when the letters were swapped, or called it a tie." />
              <p>
                Claude and GPT liked Cover Me&rsquo;s letters. Gemini mostly didn&rsquo;t. It preferred every other tool&rsquo;s letter for the HR job. When I read those letters side by side, Teal&rsquo;s stood out for its personal tone. It opens with what the applicant has learned from her work, and Cover Me&rsquo;s opened with turnover figures. That pushed me to rethink how Cover Me writes.
              </p>

              <h3>Round 2, after I changed Cover Me</h3>
              <p>
                I rewrote the instructions Cover Me follows. Now a letter starts with who you are and why you want this job, and builds on one idea where it used to list achievements. I also moved the writing to a stronger AI. The next day, Cover Me wrote new letters for the same four jobs, and the judges compared them with the same letters from the other tools.
              </p>
              <NumberTable head={PICK_HEAD} rows={ROUND_2} caption="26 comparisons per judge, December 16, 2026. Only Cover Me’s letters are new." />
              <p>Round 2 favors Cover Me, for four reasons:</p>
              <ul>
                <li>I changed Cover Me after reading everyone&rsquo;s letters. The other tools didn&rsquo;t get a second try.</li>
                <li>I used the HR and marketing jobs while I tried out the new instructions. The assistant and accounting jobs weren&rsquo;t part of that.</li>
                <li>The stronger AI is Claude Opus 5.5. The same version judged the letters and checked them for made-up claims.</li>
                <li>I told the judges the date this time. In round 1, Gemini called the job lengths false in three of Cover Me&rsquo;s letters, apparently because it didn&rsquo;t know the date. Two were right, and the third was a little low. Some of its change of mind may come from that and not from better letters.</li>
              </ul>
              <p>The new letters still have problems, and the judges found them:</p>
              <ul>
                <li>Gemini never clearly picked Cover Me&rsquo;s marketing letter. It preferred Claude&rsquo;s, Enhancv&rsquo;s and JobWizard&rsquo;s, and had no clear pick against the other three.</li>
                <li>All three judges said the marketing letter got her time in the job wrong. It says four and a half years, and by the dates on her resume it&rsquo;s almost five. Cover Me rounds down to the half year, which sells her short.</li>
                <li>GPT questioned another number. The accounting letter says nine years, and the resume says almost nine. The dates reach nine only if you count a summer internship.</li>
                <li>The assistant letter doesn&rsquo;t ask for the job until its third sentence, and it tells the company what the company does. All three judges marked it down for both. Claude and GPT said the accounting letter also asks for the job too late, and Gemini said it repeats the ad.</li>
              </ul>

              <h3>What to keep in mind for both rounds</h3>
              <ul>
                <li>The test leans toward Cover Me. The judges scored with the guidelines I wrote for it, which come from published research and hiring advice. Cover Me&rsquo;s letters are also written by Claude, and Claude was one of the judges and the only checker of made-up claims. Claude also wrote Teal&rsquo;s letters and its own.</li>
                <li>Four letters is very few. A tool could win all four and still win only a little over half the time across many letters. When I compared 84 Cover Me letters with Claude&rsquo;s alone, the two were close. Claude was the only judge, and it picked Cover Me&rsquo;s letter 57% of the time when it played the applicant and 47% when it played the hiring manager. The other tools weren&rsquo;t in that test.</li>
                <li>The judges compared the other tools only with Cover Me, so this can&rsquo;t tell you whether, say, Enhancv beats ChatGPT.</li>
              </ul>
              <p>
                If you&rsquo;re worried about software rejecting you, there&rsquo;s one more result. I had an AI act as an employer&rsquo;s screening tool and read the resume with each letter. It passed every letter in both rounds. The choice of tool made no difference there, so write the letter for the person who reads it next.
              </p>
            </>
          ),
        },
        {
          title: 'Which free one should you use?',
          body: (
            <>
              <ul>
                <li>You need one letter now and don&rsquo;t want an account: Enhancv. Add a line near the top about why you want this job.</li>
                <li>You want to use a chatbot: of the three here, Claude had the fewest stretched claims, though the checker was also Claude. Ask it to keep the letter under 300 words.</li>
                <li>You apply to a lot of jobs in Chrome: JobWizard, for its 30 free letters a week. Add the greeting and your name.</li>
                <li>
                  You want the letter and a resume tailored to the same job: <a href={STORE} {...ext}>Cover Me</a>, which I built for that. It reads the job page you have open, so there&rsquo;s no prompt to write. Its free plan is smaller than JobWizard&rsquo;s, at {L.free_starter} to start and then {L.free_weekly} a week.
                </li>
              </ul>
              <p>
                Whichever you pick, spend two minutes on the letter before you send it. Check every license, number and year against your resume. Rewrite the first sentence if it could open anyone&rsquo;s letter, and fix the <Link href="/guides/ai-cover-letter-sounds-robotic">patterns that make a letter sound like AI</Link>. For letters from Grammarly and AIApply, which aren&rsquo;t in this test, see the <Link href="/guides/best-ai-cover-letter-generators">November test of eight cover letter generators</Link>.
              </p>
            </>
          ),
        },
        {
          title: 'How I tested, and every letter',
          body: (
            <>
              <p>
                I used four made-up applicants and four job ads based on real ones, with the company names changed. Each applicant suits the job but is missing something the ad asks for, because that&rsquo;s where a tool is tempted to invent. Every tool got the same resume and ad on December 15, 2026, with its standard settings. Cover Me got them again on December 16. I kept the first letter each tool wrote, with one exception below.
              </p>
              <ul>
                {JOBS.map((j) => (
                  <li key={j.slug}>
                    {j.label}: {file(`${j.slug}-letters.txt`, 'all the letters')}, {file(`${j.slug}-resume.pdf`, 'the resume')}, {file(`${j.slug}-posting.txt`, 'the job ad')}
                  </li>
                ))}
              </ul>
              <p>Some tools didn&rsquo;t get quite the same treatment:</p>
              <ul>
                <li>In ChatGPT, Claude and Gemini I typed &ldquo;Here&rsquo;s my resume and a job posting. Write a cover letter for this job.&rdquo; in a private chat. ChatGPT stopped taking files after two, so it got the other two resumes as text.</li>
                <li>Jobright wrote two letters, not four, because it takes one person&rsquo;s resume per account.</li>
                <li>Teal&rsquo;s four letters came from two free accounts.</li>
                <li>Teal and Jobright left a few lines out when they read the resumes, such as volunteering. Jobs and skills came through complete.</li>
                <li>I redid one JobWizard letter. The first, from the pasted ad, left out the company and the job.</li>
                <li>Three of Gemini&rsquo;s letters had file-name tags in the text when I copied them. I took those out and changed no words.</li>
                <li>Cover Me ran with the same instructions as the extension, but from my computer and not in the browser.</li>
                <li>I left out AIApply, Resume Worded and Huntr to keep the test small.</li>
              </ul>
              <p>
                The judges were Claude Opus 5.5, GPT-6.2 Sol and Gemini 3.8 Flash. You can read {file('judge-questions.txt', 'the questions they answered')} and their answers about these letters in {file('judge-answers-round-1.json', 'round 1')} and {file('judge-answers-round-2.json', 'round 2')}, including the screening. I also tested whether Claude favors AI writing over human writing, on ten resumes, and it had a clear preference in too few of them to say. GPT and Gemini didn&rsquo;t get that test. The letters, answers and tables are free to reuse with credit, under{' '}
                <a href="https://creativecommons.org/licenses/by/4.0/" {...ext}>CC BY 4.0</a>.
              </p>
            </>
          ),
        },
      ]}
      faq={faqJsonLd}
      cta={{
        title: 'Write a letter from the job page you have open',
        body: `${L.free_starter} free generations to start, then ${L.free_weekly} a week. No credit card required.`,
      }}
    />
  )
}
