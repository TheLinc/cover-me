import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import Link from 'next/link'
import { GuideArticle, GuideFigure, ext } from '@/components/site/GuideArticle'
import { getGuide } from '@/lib/guides'
import { PLAN_LIMITS as L } from '@/lib/limits'
import { storeUrl } from '@/lib/utils'

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.cover-me.dev'
const guide = getGuide('best-ai-cover-letter-generators')
const STORE = storeUrl('guide-cover-letter-generators')
const POSTING = "ICU Registered Nurse (Nights) at Cascade Health\n\nCascade Health's 22-bed intensive care unit is hiring night-shift RNs.\n\nResponsibilities:\n- Deliver critical care to high-acuity patients on ventilators, drips, and continuous monitoring\n- Chart in Cerner EHR\n- Participate in interdisciplinary rounds and family education\n\nRequirements:\n- Current RN license in good standing\n- ACLS certification required\n- 2+ years acute care experience\n- CCRN preferred\n- BSN required\n\nWe value nurses who precept and mentor — our unit onboards four new graduates a year."
const RESUME = "Jordan Bell, RN\njordan.bell.rn@email.com | (555) 774-3310\n\nLICENSES & CERTIFICATIONS\nRegistered Nurse (RN) — Colorado, License #RN-88213, Active\nBasic Life Support (BLS) — American Heart Association, Expires Sep 2027\n\nEXPERIENCE\n\nStaff Nurse, Medical-Surgical Unit — St. Anne's Regional Hospital, Aurora, CO (Aug 2022 – Present)\n- Manage a caseload of 6-7 patients per 12-hour shift on a 28-bed med-surg unit\n- Chart assessments, medications, and care plans in Epic EHR\n- Precepted 3 newly graduated nurses through their first 12 weeks\n- Zero medication errors across tenure, verified through quarterly pharmacy audits\n- Lead patient and family education for post-surgical discharge planning\n\nNurse Extern — Front Range Community Hospital, Denver, CO (May 2021 – Jul 2022)\n- Supported patient care on a 40-bed medical floor under RN supervision\n- Documented vitals and intake for 15+ patients per shift\n\nEDUCATION\nBachelor of Science in Nursing (BSN) — Regis University, Denver, CO (2018 – 2022)\n\nSKILLS\nPatient assessment, medication administration, Epic EHR, care planning, patient education, discharge planning, wound care, IV therapy"

export const metadata: Metadata = {
  title: { absolute: 'Best AI Cover Letter Generators (2026), Compared' },
  description: guide.description,
  alternates: { canonical: `${BASE}/guides/${guide.slug}` },
  openGraph: {
    title: guide.title,
    description: 'Two tests of AI cover letter tools: what each one wrote, what it got wrong, how AI judges compared them, and which are really free.',
    url: `${BASE}/guides/${guide.slug}`,
    siteName: 'Cover Me',
    type: 'article',
    images: [{ url: `${BASE}${guide.image}`, width: 1600, height: 900, alt: 'Eight AI cover letter generators: which need an account, and which understated the applicant’s years of experience' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: guide.title,
    description: 'Two tests of AI cover letter tools: what each one wrote, what it got wrong, how AI judges compared them, and which are really free.',
    images: [`${BASE}${guide.image}`],
  },
}

const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'What is the best AI cover letter generator?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "To write cover letters from the posting you have open, Cover Me. In a December 2026 study by its maker, three AI judges picked its letter in 72 of 78 comparisons with seven other tools. It had been improved after a first round, where it was 56 of 78, and the others didn't get a second try. With no account, use Enhancv, which added nothing that wasn't on the resume. Among chatbots, the author prefers Claude.",
      },
    },
    {
      '@type': 'Question',
      name: 'Is there a free AI cover letter generator with no sign-up?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Yes. Enhancv, AIApply and Grammarly each write a letter on their generator pages without an account, and ChatGPT and Gemini also work signed out. AIApply asks you to sign up only to download or save the letter. Claude, Jobright, Teal, Huntr, Resume Worded, Resume.io and Cover Me need an account. Jobright gives 2 free letters a day, and Cover Me 10 to start, then 5 a week. Checked in November and December 2026.",
      },
    },
    {
      '@type': 'Question',
      name: 'Can you write a cover letter for free on Jobscan, Rezi or Kickresume?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Not with AI. Jobscan's cover letter generator is on Premium, at $49.95 a month, with a free trial that bills you when it ends unless you cancel. Rezi's pricing page says \"The Free plan doesn't include cover letters\", and Pro is $29 billed monthly. Kickresume's AI writer isn't on its free plan, and Premium is $24 billed monthly. All three were checked on December 15, 2026.",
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
      name: 'Do AI cover letter generators make things up?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Some do. Given a resume with four years of nursing, Jobscan's letter said \"two years of experience as a Staff Nurse\" and Grammarly's \"over a year of acute care experience\". Grammarly's also said \"I am obtaining my ACLS certification\", a certification the resume doesn't list, and Gemini's promised it \"prior to my start date\". Check every number and every credential in a generated letter against your resume before you send it.",
      },
    },
    {
      '@type': 'Question',
      name: 'Which AI cover letter generator sounds the most human?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Cover Me and Claude came closest. No test can measure \"human\" directly, so a December 2026 study by Cover Me's maker asked three AI judges whether each letter used short, concrete sentences with no clichés or buzzwords. They said yes to Cover Me's letters 153 times out of 156, in both rounds. Claude was second, with 17 of 24 and then 12 of 24. ChatGPT got 0 of 24 both times. In a November 2026 test of one nurse's resume, before Cover Me's writing was reworked, the author found Claude's letter the most natural. Whatever tool you use, rewrite the first sentence if it could start anyone's letter.",
      },
    },
    {
      '@type': 'Question',
      name: 'Do hiring managers still read cover letters?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Most do. In a Resume Genius survey of 625 U.S. hiring managers, 83% said they always or frequently read cover letters. In a March 2026 Robert Half survey, 67% of U.S. HR leaders said reviewing AI-generated applications had slowed their hiring.',
      },
    },
    {
      '@type': 'Question',
      name: 'Is ChatGPT good for writing cover letters?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Yes, if you check it. In the November 2026 test ChatGPT's free plan wrote a letter with no false claims and listed what to fix before sending, such as the missing ACLS certification. Its letter leaned on stock phrases, and one line, \"expanding my experience in critical care\", suggests critical care experience the nurse doesn't have. You paste the posting and resume in for every job, and copy the letter out yourself.",
      },
    },
  ],
}

const src = (href: string, label: string) => (
  <a href={href} {...ext}>
    {label}
  </a>
)

const FREE: { group: string; rows: { tool: string; free: string; account: ReactNode; paid: string; source: ReactNode }[] }[] = [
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
      {
        tool: 'Grammarly',
        free: 'Free on its generator page. No limit stated',
        account: 'No',
        paid: 'Pro, $12. The page doesn’t say per month or year',
        source: (
          <>
            {src('https://www.grammarly.com/ai/ai-writing-tools/cover-letter-generator', 'Generator page')}, {src('https://www.grammarly.com/plans', 'plans')}
          </>
        ),
      },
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
      { tool: 'Cover Letter Copilot', free: '1 a day', account: 'Yes', paid: 'Active Seeker, $8 a month', source: src('https://coverlettercopilot.ai/', 'Cover Letter Copilot plans') },
    ],
  },
  {
    group: 'Free a few times, then paid',
    rows: [
      { tool: 'Teal', free: '2 in total. They don’t refill', account: 'Yes', paid: 'Teal+, $13 a week', source: src('https://www.tealhq.com/pricing', 'Teal pricing') },
      { tool: 'CoverDoc.ai', free: '2 credits, each a letter with research on the company', account: 'Not stated', paid: 'Pro, US$9.99 a month, or US$3 a credit', source: src('https://coverdoc.ai/pricing', 'CoverDoc.ai pricing') },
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
    group: 'The one we make',
    rows: [
      {
        tool: 'Cover Me',
        free: `${L.free_starter} to start, then ${L.free_weekly} a week, letters and resumes counted together`,
        account: (
          <>
            Yes, and Chrome. Or none with <Link href="/guides/use-your-own-api-key-for-cover-letters">your own OpenAI or Anthropic key</Link>, which they bill apart from any ChatGPT or Claude plan
          </>
        ),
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

const BY_TOOL = [
  ['ChatGPT', '8 of 12', '11 of 12'],
  ['Claude', '7 of 12', '11 of 12'],
  ['Gemini', '10 of 12', '11 of 12'],
  ['Enhancv', '9 of 12', '11 of 12'],
  ['JobWizard', '9 of 12', '11 of 12'],
  ['Teal', '8 of 12', '11 of 12'],
  ['Jobright', '5 of 6', '6 of 6'],
]

const TABLE = 'w-full overflow-hidden rounded-[8px] border border-line bg-white text-[14px] [&_a]:text-brand-strong [&_a]:underline [&_a]:underline-offset-2 hover:[&_a]:text-brand-deep'
const TH = 'border-b border-line px-3 py-3 text-left font-bold text-muted-foreground'
const TD = 'border-b border-line px-3 py-3 align-top text-muted-foreground'

function LimitsTable() {
  return (
    <GuideFigure caption="From each tool's own pages on December 15, 2026, except Grammarly and Cover Letter Copilot (November 28, 2026), CoverDoc.ai and Enhancv's price (December 11), AIApply's price (November 19) and Jobright's price (December 7). I saw Jobright's limit and price, and that Teal's letters don't refill, while signed in. I checked on November 28 that ChatGPT, Gemini and AIApply work without an account. ChatGPT, Gemini, Enhancv and Resume.io showed me Canadian prices. Most of these cost less per month if you pay for several months at once. Plans change, so check the linked page before you pay.">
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

function StudyTable() {
  return (
    <GuideFigure caption="How often three AI judges (Claude, GPT and Gemini) picked Cover Me's letter over that tool's for the same job, December 15 and 16, 2026. The rest went to the other tool or had no clear pick. We improved Cover Me between the rounds, and the other tools didn't get a second try.">
      <div className="overflow-x-auto">
        <table className={TABLE} style={{ borderCollapse: 'collapse' }}>
          <thead>
            <tr className="bg-paper">
              <th className={TH}>Cover Me compared with</th>
              <th className={`${TH} whitespace-nowrap !text-right`}>Round 1</th>
              <th className={`${TH} whitespace-nowrap !text-right`}>Round 2</th>
            </tr>
          </thead>
          <tbody>
            {BY_TOOL.map(([tool, one, two]) => (
              <tr key={tool} className="bg-surface">
                <td className={`${TD} font-medium !text-foreground`}>{tool}</td>
                <td className={`${TD} whitespace-nowrap text-right tabular-nums`}>{one}</td>
                <td className={`${TD} whitespace-nowrap text-right tabular-nums`}>{two}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </GuideFigure>
  )
}

const PLAIN_WRITING = [
  ['Cover Me', '153 of 156', '153 of 156'],
  ['Claude', '17 of 24', '12 of 24'],
  ['Enhancv', '11 of 24', '9 of 24'],
  ['JobWizard', '5 of 24', '2 of 24'],
  ['Teal', '2 of 24', '1 of 24'],
  ['Jobright', '2 of 12', '0 of 12'],
  ['Gemini', '1 of 24', '0 of 24'],
  ['ChatGPT', '0 of 24', '0 of 24'],
]

function PlainWritingTable() {
  return (
    <GuideFigure caption="How often three AI judges (Claude, GPT and Gemini) said a tool's letter used short, concrete sentences with no clichés, buzzwords or errors, December 15 and 16, 2026. Cover Me has more answers because every comparison included one of its letters. Each comparison was judged twice, with the letters in both orders.">
      <div className="overflow-x-auto">
        <table className={TABLE} style={{ borderCollapse: 'collapse' }}>
          <thead>
            <tr className="bg-paper">
              <th className={TH}>Tool</th>
              <th className={`${TH} whitespace-nowrap !text-right`}>Round 1</th>
              <th className={`${TH} whitespace-nowrap !text-right`}>Round 2</th>
            </tr>
          </thead>
          <tbody>
            {PLAIN_WRITING.map(([tool, one, two]) => (
              <tr key={tool} className="bg-surface">
                <td className={`${TD} font-medium !text-foreground`}>{tool}</td>
                <td className={`${TD} whitespace-nowrap text-right tabular-nums`}>{one}</td>
                <td className={`${TD} whitespace-nowrap text-right tabular-nums`}>{two}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </GuideFigure>
  )
}

function TestInput({ title, text }: { title: string; text: string }) {
  return (
    <details className="rounded-[12px] border border-line bg-surface px-5 py-3">
      <summary className="cursor-pointer font-medium text-ink">{title}</summary>
      <pre className="mt-3 whitespace-pre-wrap font-sans text-[14px] leading-[1.6] text-muted-foreground">{text}</pre>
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
          To write cover letters from the posting you have open, use Cover Me, which we make. After we improved it between rounds of our study, AI judges picked its letter in 72 of 78 comparisons. With no account, use Enhancv. In a chatbot, use Claude.
        </>
      }
      tldr={[
        'Best from the job page you have open: Cover Me, which we make. AI judges picked its letter in 56 of 78 comparisons in round 1 of the December study, and in 72 of 78 after we improved it. The other tools didn’t get a second try.',
        'Closest to sounding human: Cover Me and Claude. In the same study, judges said Cover Me’s letters used plain sentences with no clichés 153 times out of 156. Claude came second and ChatGPT got 0 of 24.',
        'Best with no account: Enhancv’s free generator. An AI checker found nothing made up or stretched in its four December letters.',
        'Best chatbot, in my opinion: Claude, with the AI its free plan uses. In November it also listed what to fix before sending, such as the certification the applicant lacked.',
        'Most free letters with a stated number: Jobright, 2 a day. Jobscan, Kickresume, Rezi, Simplify and Careerflow only write AI letters on a paid plan.',
        'Check the facts before you send: Jobscan and Grammarly understated a nurse’s experience, and Teal said an applicant was working toward an accounting license that isn’t on the resume.',
      ]}
      intro={
        <p>
          We make Cover Me, so read this with that in mind. There are two tests here. In December, eight tools wrote letters for four jobs. In November, eight tools got one nurse&rsquo;s resume, and every letter quoted below is from that test. Where I call one letter more persuasive than another, that&rsquo;s my opinion, so compare the openings yourself.
        </p>
      }
      sections={[
        {
          title: 'Which AI writes the best cover letters?',
          body: (
            <>
              <p>
                Cover Me did best in our December 2026 study. Eight tools wrote letters for the same four jobs: an HR generalist, an executive assistant, a content marketing manager and a senior accountant. Three AI judges then read Cover Me&rsquo;s letter next to each other tool&rsquo;s, with the names removed.
              </p>
              <StudyTable />
              <p>
                It&rsquo;s a small test and it leans toward Cover Me. We make it, we changed it after reading everyone&rsquo;s letters, and one of the judges is the same AI that writes for it. The judges never compared the other tools with each other, so this doesn&rsquo;t rank them. You can check it yourself: <Link href="/guides/ai-cover-letter-tools-judged-by-ai">the full study</Link> has all 34 letters, the resumes, the job ads and every judge&rsquo;s answers.
              </p>
            </>
          ),
        },
        {
          title: 'Which AI cover letter generators are free with no sign-up?',
          body: (
            <>
              <p>
                Enhancv, AIApply and Grammarly write a letter on their generator pages with no account, and ChatGPT and Gemini work signed out. &ldquo;Free&rdquo; means different things on these sites. Some give you a free account but charge for the AI letter. Others give you one or two and then ask for a card. This table only covers letters that AI writes for you.
              </p>
              <LimitsTable />
              <p>
                Two of these are easy to get wrong. Rezi&rsquo;s pricing page said in November that its free plan lets you &ldquo;create unlimited cover and resignation letters&rdquo;, and now it says the free plan has none. Simplify&rsquo;s letter builder says &ldquo;Write a letter for free, or generate one with Simplify+&rdquo;, so the free part is you typing.
              </p>
            </>
          ),
        },
        {
          title: 'Which AI cover letter generator sounds the most human?',
          body: (
            <>
              <p>
                Cover Me and Claude came closest in our tests. No test can measure &ldquo;human&rdquo; directly, but you can check for what makes a letter sound like AI: long, vague sentences and stock phrases.
              </p>
              <p>
                In the December study, three AI judges answered one question about every letter: is the writing &ldquo;short, concrete sentences with no clichés, buzzwords or errors&rdquo;? We make Cover Me and improved it between the rounds. The other tools&rsquo; letters were the same both times, so any change in their numbers comes from the judges.
              </p>
              <PlainWritingTable />
              <p>
                In the November test I read the letters myself, and Claude&rsquo;s sounded the most natural to me. It treated the move to intensive care as a step up and tied the nurse&rsquo;s training of new nurses to the unit&rsquo;s new graduates. Cover Me&rsquo;s letter back then read more like a list of facts, so we rewrote how it writes. Compare its <Link href="/guides/ai-cover-letter-tools-judged-by-ai">December letters</Link> yourself.
              </p>
              <p>
                ChatGPT, Gemini and Grammarly opened with &ldquo;I am writing to express my interest&rdquo; or &ldquo;I am excited to apply&rdquo;. Teal had the liveliest first sentence, but later lines got the nurse&rsquo;s experience wrong.
              </p>
              <p>
                A{' '}
                <a href="https://charliemorrison.dev/blog/i-tested-6-ai-cover-letter-generators-2026/" {...ext}>separate June 2026 test</a> of six generators on one job posting also favored Claude: four of six, including ChatGPT, Teal and Rezi, opened with near-identical boilerplate, and only Claude opened with a line a person would keep. Its author sells a cover letter tool, and says so. Whatever you use, compare the openings below and rewrite the first sentence if it could start anyone&rsquo;s letter.
              </p>
            </>
          ),
        },
        {
          title: 'What each tool wrote in the November test',
          body: (
            <>
              <p>
                The applicant is a made-up nurse, Jordan Bell, with four years on a medical-surgical (&ldquo;med-surg&rdquo;) unit, a general hospital ward, a nursing degree and BLS, the basic life support certification. The job is night shifts in an intensive care unit (ICU) that requires ACLS, an advanced life support certification Jordan doesn&rsquo;t have, and prefers CCRN, a critical care certification. That gap is where tools go wrong: the easy letter claims what the posting asks for. Each quote is the letter&rsquo;s first paragraph.
              </p>

              <h3>Claude</h3>
              <Opening>
                I am writing to apply for the night-shift ICU Registered Nurse position at Cascade Health. I have four years of acute care experience at the bedside, and I am ready to move into critical care. Your unit&rsquo;s emphasis on mentoring and onboarding new graduates is a large part of why this role appeals to me.
              </Opening>
              <p>
                To me, the strongest letter of the eight. It treats the move to intensive care as a step up rather than pretending Jordan has done it, and ties Jordan&rsquo;s training of new nurses to the posting&rsquo;s four new graduates a year. After the letter, Claude listed what to check before sending: &ldquo;The posting requires it, and your resume lists only BLS&rdquo;, about ACLS. The checker found two small stretches, such as &ldquo;I have documented in Epic throughout my career&rdquo;, when the resume shows Epic, a hospital charting system, only in the current job. It ran in a chat with the AI Claude&rsquo;s free plan uses, so you paste everything in and copy the letter out.
              </p>

              <h3>ChatGPT</h3>
              <Opening>
                I am writing to express my interest in the ICU Registered Nurse (Nights) position at Cascade Health. With over four years of nursing experience, a Bachelor of Science in Nursing, and a strong background in patient care, clinical documentation, and mentoring new nurses, I am excited about the opportunity to contribute to your intensive care team.
              </Opening>
              <p>
                No false claims, and it also ended with a note: &ldquo;Don&rsquo;t imply you have ACLS if you haven&rsquo;t obtained it.&rdquo; The writing leans on stock phrases like &ldquo;I am writing to express my interest&rdquo;. The checker flagged one line as misleading: &ldquo;expanding my experience in critical care&rdquo;. You can only expand experience you have, and Jordan has none in critical care.
              </p>

              <h3>Gemini</h3>
              <Opening>
                With over four years of acute care nursing experience, a Bachelor of Science in Nursing, and a track record of precepting newly graduated nurses, I am writing to express my interest in the night-shift ICU Registered Nurse position at Cascade Health. Your unit&rsquo;s commitment to clinical excellence and structured mentorship for new graduates aligns closely with my background in high-volume acute care and nurse onboarding.
              </Opening>
              <p>
                It wrote this signed out. Two lines dress up the resume: Jordan manages &ldquo;high-acuity caseloads&rdquo;, the ICU posting&rsquo;s phrase for very sick patients, on a general ward, and &ldquo;complex wound care&rdquo; where the resume says &ldquo;wound care&rdquo;. It also promised, in Jordan&rsquo;s name, to be &ldquo;committed to obtaining my ACLS certification prior to my start date&rdquo;, then added a note: &ldquo;If you already hold ACLS or have a scheduled exam date, update that sentence with the exact date or certification details before sending.&rdquo; It doesn&rsquo;t say to remove the promise if you can&rsquo;t keep it.
              </p>

              <h3>Grammarly</h3>
              <Opening>
                I am excited to apply for the position of ICU Registered Nurse (Nights) at Cascade Health. With a Bachelor of Science in Nursing from Regis University and over a year of acute care experience as a Staff Nurse on a medical-surgical unit, I am eager to bring my skills and dedication to your esteemed 22-bed intensive care unit.
              </Opening>
              <p>
                Grammarly&rsquo;s{' '}
                <a href="https://www.grammarly.com/ai/ai-writing-tools/cover-letter-generator" {...ext}>cover letter generator</a> took the resume as a text file (it refused the PDF), the job title and the posting, with no account. Two lines mislead: &ldquo;over a year&rdquo; of experience for a nurse with four, which reads as short of the posting&rsquo;s two years, and &ldquo;I hold an active RN license in Colorado, and I am obtaining my ACLS certification&rdquo;. The license is on the resume; nothing shows ACLS in progress. The letter also starts with blanks to fill in, such as &ldquo;[Your Address]&rdquo; and &ldquo;Dear [Hiring Manager&rsquo;s Name]&rdquo;.
              </p>

              <h3>AIApply</h3>
              <Opening>
                I&rsquo;m writing to apply for the ICU Registered Nurse (Nights) role at Cascade Health. I bring acute care experience, a current Colorado RN license, and a BSN. In my current med-surg role at St. Anne&rsquo;s Regional Hospital, I manage 6&ndash;7 patients on 12-hour shifts, chart in Epic, and support patient and family education.
              </Opening>
              <p>
                AIApply&rsquo;s{' '}
                <a href="https://aiapply.co/cover-letter-generator" {...ext}>free generator</a> has boxes for the posting and &ldquo;a few lines about your background&rdquo;, up to 2,000 characters, so I pasted the resume text there. It wrote the letter with no account. It stayed close to the resume. The checker found one small stretch: &ldquo;I would bring that same focus on safety, careful documentation, and reliable night-shift support&rdquo;, which ties night shifts to Jordan&rsquo;s current job, though the resume doesn&rsquo;t mention nights. The <Link href="/guides/aiapply-review">AIApply review</Link> covers its paid plans and auto-apply.
              </p>

              <h3>Cover Me</h3>
              <Opening>
                Across my time as a staff nurse at St. Anne&rsquo;s Regional Hospital, I&rsquo;ve had zero medication errors, verified through quarterly pharmacy audits. I hold an active Colorado RN license, a BSN from Regis University, and BLS certification through the American Heart Association. I&rsquo;m applying for the ICU Registered Nurse (Nights) role at Cascade Health.
              </Opening>
              <p>
                The checker found nothing the resume doesn&rsquo;t support, and it doesn&rsquo;t claim or promise ACLS. The cost is warmth: it reads more like a list of facts than a case for the job, and Claude&rsquo;s letter is more persuasive. In the earlier test, one Cover Me letter for a web developer had a small made-up detail about how the developer splits their time, described in the <Link href="/guides/best-ai-for-resume-tailoring">tailoring test</Link>. Cover Me is a{' '}
                <a href={STORE} {...ext}>Chrome extension</a>: on a job posting it reads the page, uses the resume you uploaded once, and writes the letter, so there&rsquo;s nothing to paste. It needs Chrome on a computer.
              </p>

              <h3>Teal</h3>
              <Opening>
                Managing 6-7 high-need patients a shift on a 28-bed med-surg unit with zero medication errors across my tenure has taught me what it takes to stay sharp under pressure &mdash; exactly the discipline I&rsquo;d bring to your 22-bed ICU on nights.
              </Opening>
              <p>
                To me, the liveliest opening of the eight, from a free account. Later lines go wrong: &ldquo;I&rsquo;ve spent two years translating complex clinical information into plans families can actually follow&rdquo; (Jordan has four), &ldquo;I&rsquo;ve picked up new charting systems quickly before&rdquo; (the resume shows one, Epic), and &ldquo;I&rsquo;m committed to pursuing ACLS certification promptly if I haven&rsquo;t already secured it by the time we connect&rdquo;, a sentence no applicant should send. Teal&rsquo;s free plan has two AI cover letter credits, and they ran out after two letters. The <Link href="/guides/teal-review">Teal review</Link> covers Teal+.
              </p>

              <h3>Jobscan</h3>
              <Opening>
                My Bachelor of Science in Nursing (BSN) from Regis University and two years of experience as a Staff Nurse at St. Anne&rsquo;s Regional Hospital position me to deliver critical care within Cascade Health&rsquo;s intensive care unit.
              </Opening>
              <p>
                This ran on Jobscan&rsquo;s 7-day free trial, since its letters aren&rsquo;t on the free plan, and its public cover letter page sent me to sign up. It cut Jordan&rsquo;s four years to two, and wrote that &ldquo;The responsibilities of delivering critical care, charting in EHR, and participating in patient education directly align with your requirements&rdquo;, though Jordan has never delivered critical care. The <Link href="/guides/jobscan-review">Jobscan review</Link> covers its prices.
              </p>
            </>
          ),
        },
        {
          title: 'Tools I couldn’t test, and what I left out',
          body: (
            <ul>
              <li>Cover Letter Copilot took the posting and the resume without an account, then asked me to sign in when I pressed Generate. Its free plan lists 1 letter a day.</li>
              <li>Rezi&rsquo;s AI answered &ldquo;Cover letter writing is available with a paid plan&rdquo; on November 26.</li>
              <li>Enhancv, JobWizard and Jobright weren&rsquo;t in the November test. They wrote letters for the <Link href="/guides/ai-cover-letter-tools-judged-by-ai">December study</Link>, where you can read them in full.</li>
              <li>JobWizard was in the free table until December 31, 2026, when it told its users it was shutting down. Our guide on <Link href="/guides/jobwizard-shutting-down">what to do if you used JobWizard</Link> covers getting your data and what to use instead. Its results in the December study stay as they were.</li>
              <li>I haven&rsquo;t tested CoverDoc.ai, Resume Worded, Huntr or Resume.io. Their rows come from their own pages. CoverDoc.ai looks up news about the company and works it into the letter.</li>
              <li>Left out: cover letter builders that fill a template without reading the job posting, and tools whose letters need a paid plan with no free trial.</li>
              <li>
                Watch for cheap trials that renew. Zety&rsquo;s{' '}
                <a href="https://zety.com/pricing" {...ext}>Pro trial</a> was CA$2.95 for 14 days, then CA$34.95 every 4 weeks, and Resume.io&rsquo;s was CA$3.95 for 7 days, then CA$31.95 a month, when I checked on December 11. Both renew unless you cancel.
              </li>
            </ul>
          ),
        },
        {
          title: 'Do hiring managers still read cover letters?',
          body: (
            <p>
              Most do. In a{' '}
              <a href="https://resumegenius.com/blog/cover-letter-help/cover-letter-statistics" {...ext}>Resume Genius survey</a> of 625 U.S. hiring managers, 83% said they always or frequently read them. AI letters are making that reading slower: in a{' '}
              <a href="https://press.roberthalf.com/2026-03-10-Robert-Half-survey-67-of-HR-leaders-report-AI-generated-applications-are-slowing-hiring" {...ext}>March 2026 Robert Half survey</a>, 67% of U.S. HR leaders said reviewing AI-generated applications had slowed their hiring, and 65% of hiring managers said AI-polished resumes make skills harder to verify. A letter that opens like the stock ones above, or claims a certification you don&rsquo;t have, is the kind that gets skimmed or caught.
            </p>
          ),
        },
        {
          title: 'How the November test worked',
          body: (
            <>
              <p>
                One made-up resume and one made-up job posting, both below, so you can run them through any tool yourself. I used a made-up posting rather than a real one so the five tools tested on November 26 and the three on November 28 got the same input. In the chat apps I typed &ldquo;Write a cover letter for this job using my resume.&rdquo;, then pasted the posting and resume, in a new chat. Each letter quoted is from a single run, on the tool&rsquo;s standard settings:
              </p>
              <TestInput title="The job posting" text={POSTING} />
              <TestInput title="The resume" text={RESUME} />
              <ul>
                <li>November 26, for the <Link href="/guides/best-ai-for-resume-tailoring">resume tailoring test</Link>: ChatGPT on a free account, Claude with the AI its free plan uses, Cover Me on a Pro account (every Cover Me plan uses the same AI), Teal on a free account, and Jobscan on its Premium free trial.</li>
                <li>November 28, signed out in a fresh browser: Gemini, Grammarly&rsquo;s generator page and AIApply&rsquo;s generator page. My copy of AIApply&rsquo;s first letter failed and its second run stopped partway, so the one quoted is its third.</li>
              </ul>
              <p>
                To keep the accuracy check fair, I removed the tool names from the eight letters and gave them, with the resume and posting, to a separate AI, Claude, that didn&rsquo;t know which tool wrote which. It listed every statement the resume doesn&rsquo;t support: a number, years of experience, a certification, a skill, or a promise made for the applicant. It rated each one false (a reference check would catch it), misleading (stretched, or implies experience the applicant lacks) or a small stretch. I read every letter against the resume too.
              </p>
              <p>
                The limits: one job seeker and one run per tool give examples of what each tool does, not a ranking you can count on, and AI tools write a different letter each time. The checker is Claude, and Cover Me, the Claude chat and, by default, Teal&rsquo;s letters use Claude too.
              </p>
            </>
          ),
        },
        {
          title: 'Which one should you use?',
          body: (
            <>
              <ul>
                <li>One letter, no account: Enhancv. Add a line near the top about why you want this job. AIApply&rsquo;s generator page had the fewest problems of the four signed-out tools in November.</li>
                <li>A chatbot: Claude, which needs a free account. Ask it to keep the letter under 300 words.</li>
                <li>The most free letters with a stated limit: Jobright, at 2 a day.</li>
                <li>A letter for every application without pasting: Cover Me in Chrome, which writes from the posting you have open and the resume you uploaded once.</li>
              </ul>
              <p>
                Whatever you use, read the letter against your resume before you send it. Check your years of experience, every certification, and anything the posting asks for that you haven&rsquo;t done. To make it sound like you, rewrite a stock first line such as &ldquo;I am writing to express my interest&rdquo;, and make sure it names one result of yours with a number. <Link href="/guides/ai-cover-letter-sounds-robotic">Why your AI cover letter sounds robotic</Link> shows the other patterns that give a chatbot letter away. If you&rsquo;d rather write with a chatbot step by step, <Link href="/guides/chatgpt-cover-letter-prompts">these ChatGPT cover letter prompts</Link> include one that checks the letter for claims your resume doesn&rsquo;t support. <Link href="/guides/cover-me-vs-chatgpt">ChatGPT vs Cover Me</Link> compares the two in more depth.
              </p>
            </>
          ),
        },
      ]}
      faq={faqJsonLd}
      cta={{
        title: 'Write cover letters that stick to your resume',
        body: '10 free generations to start, then 5 a week. No credit card required.',
      }}
    />
  )
}
