import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import Link from 'next/link'
import { GuideArticle, GuideFigure, ext } from '@/components/site/GuideArticle'
import { getGuide } from '@/lib/guides'
import { storeUrl } from '@/lib/utils'

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.cover-me.dev'
const guide = getGuide('best-ai-cover-letter-generators')
const STORE = storeUrl('guide-cover-letter-generators')

export const metadata: Metadata = {
  title: { absolute: 'Best AI Cover Letter Generators, Tested November 2026' },
  description: guide.description,
  alternates: { canonical: `${BASE}/guides/${guide.slug}` },
  openGraph: {
    title: guide.title,
    description: 'One nurse’s resume, one ICU job posting, eight AI tools. What each one wrote, what it got wrong, and what it costs.',
    url: `${BASE}/guides/${guide.slug}`,
    siteName: 'Cover Me',
    type: 'article',
    images: [{ url: `${BASE}${guide.image}`, width: 1600, height: 900, alt: 'Eight AI cover letter generators: which need an account and which wrote a line the resume does not back up' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: guide.title,
    description: 'One nurse’s resume, one ICU job posting, eight AI tools. What each one wrote, what it got wrong, and what it costs.',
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
        text: "It depends on what you need. In a November 2026 test where eight tools wrote a letter from the same nurse's resume, Claude, with the AI its free plan uses, wrote the strongest letter and listed the gaps to fix before sending. Cover Me's letter was the only one with no line the resume doesn't back up, though it was plain. Grammarly, Jobscan and Teal got the nurse's years of experience wrong, and Grammarly wrote that the nurse was getting a certification the resume doesn't show. The author builds Cover Me, one of the eight.",
      },
    },
    {
      '@type': 'Question',
      name: 'Is there a free AI cover letter generator with no sign-up?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Yes. On November 28, 2026, Gemini, ChatGPT, Grammarly's cover letter generator and AIApply's cover letter generator all wrote a letter without an account. AIApply asks you to sign up only to download or save the letter. Claude, Teal, Jobscan, Cover Letter Copilot and Cover Me need an account, though Cover Me works with no account if you use your own OpenAI or Anthropic key.",
      },
    },
    {
      '@type': 'Question',
      name: 'Do AI cover letter generators make things up?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Some do. Given a resume with four years of nursing, Grammarly's letter said \"over a year of acute care experience\" and Jobscan's said \"two years of experience as a Staff Nurse\". Grammarly's also said \"I am obtaining my ACLS certification\", a certification the resume doesn't list. Check every number and every credential in a generated letter against your resume before you send it.",
      },
    },
    {
      '@type': 'Question',
      name: 'Is ChatGPT good for writing cover letters?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Yes, if you check it. In this test ChatGPT's free plan wrote an accurate letter and listed what to fix before sending, such as the missing ACLS certification. Its letter leaned on stock phrases, and one line, \"expanding my experience in critical care\", suggests critical care experience the nurse doesn't have. You paste the posting and resume in for every job, and copy the letter out yourself.",
      },
    },
  ],
}

type Row = { tool: string; free: ReactNode; account: ReactNode; paid: ReactNode; source: ReactNode }

const src = (href: string, label: string) => (
  <a href={href} {...ext}>
    {label}
  </a>
)

const ROWS: Row[] = [
  {
    tool: 'ChatGPT',
    free: 'No set number; free chats are "subject to abuse guardrails"',
    account: 'No. The chat works signed out (I used a free account)',
    paid: 'Go, CA$11 a month',
    source: src('https://chatgpt.com/pricing', 'ChatGPT pricing'),
  },
  {
    tool: 'Claude',
    free: '"Limited usage every 5 hours and every week"',
    account: 'Yes, a free account',
    paid: 'Pro, $20 a month or $17 a month billed yearly',
    source: src('https://claude.com/pricing', 'Claude pricing'),
  },
  {
    tool: 'Gemini',
    free: 'No set number; the limit refreshes every 5 hours, up to a weekly limit',
    account: 'No. It worked signed out',
    paid: 'Google AI Plus, CA$6.99 a month',
    source: src('https://gemini.google/subscriptions/', 'Gemini plans'),
  },
  {
    tool: 'Grammarly',
    free: 'Free on its generator page, no limit stated',
    account: 'No, on the generator page',
    paid: 'Pro, $12 a month',
    source: (
      <>
        {src('https://www.grammarly.com/ai/ai-writing-tools/cover-letter-generator', 'Generator page')}, {src('https://www.grammarly.com/plans', 'plans')}
      </>
    ),
  },
  {
    tool: 'AIApply',
    free: 'Free on its generator page, no limit stated',
    account: 'No, except to download or save the letter',
    paid: 'Premium, $29 a month (checked November 19)',
    source: (
      <>
        {src('https://aiapply.co/cover-letter-generator', 'Generator page')}, {src('https://support.aiapply.co/en/articles/15126913-premium-plans-account', 'help center')}
      </>
    ),
  },
  {
    tool: 'Cover Me',
    free: '10 to start, then 5 a week, letters and resumes counted together. Unlimited with your own AI key',
    account: 'Yes, Google sign-in in a Chrome extension. None with your own OpenAI or Anthropic key',
    paid: 'Pro, $15 a month',
    source: (
      <>
        {src(STORE, 'Chrome Web Store')}, <Link href="/#pricing">pricing</Link>
      </>
    ),
  },
  {
    tool: 'Teal',
    free: '2 AI cover letter credits',
    account: 'Yes, a free account',
    paid: 'Teal+, $13 a week or $29 every 30 days',
    source: src('https://www.tealhq.com/pricing', 'Teal pricing'),
  },
  {
    tool: 'Jobscan',
    free: 'None. Letters are on paid plans and the 7-day free trial',
    account: 'Yes, plus the trial or a paid plan',
    paid: '$49.95 a month, or $89.95 every 3 months',
    source: src('https://app.jobscan.co/plan', 'Jobscan plans'),
  },
  {
    tool: 'Cover Letter Copilot (not tested)',
    free: '1 cover letter a day',
    account: 'Yes. It asked me to sign in at the Generate button',
    paid: '$8 a month',
    source: src('https://coverlettercopilot.ai/pricing', 'Cover Letter Copilot pricing'),
  },
  {
    tool: 'Rezi (not tested)',
    free: 'Its pricing page says unlimited letters, but its AI asked me to upgrade on November 26',
    account: 'Yes, a free account',
    paid: '$57 every 3 months, $29 a month, or $149 once',
    source: src('https://www.rezi.ai/pricing', 'Rezi pricing'),
  },
  {
    tool: 'JobWizard (not tested)',
    free: '30 cover letters a week',
    account: 'Not stated on its pricing page. It’s a Chrome extension',
    paid: '$19.99 for 30 days, no auto-renewal',
    source: src('https://jobwizard.ai/pricing', 'JobWizard pricing'),
  },
]

function LimitsTable() {
  const th = 'border-b border-line px-3 py-3 text-left font-bold text-muted-foreground'
  const td = 'border-b border-line px-3 py-3 align-top text-muted-foreground'
  return (
    <GuideFigure caption="Free plans and prices as each tool's own page showed them on November 28, 2026, except AIApply's price, from its help center on November 19. ChatGPT and Gemini showed prices in Canadian dollars, where I checked from. Plans change often, so check the linked page before you pay.">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] overflow-hidden rounded-[8px] border border-line bg-white text-[14px]" style={{ borderCollapse: 'collapse' }}>
          <thead>
            <tr className="bg-paper">
              <th className={th}>Tool</th>
              <th className={th}>Free cover letters</th>
              <th className={th}>Account needed to write one?</th>
              <th className={th}>Cheapest paid plan</th>
              <th className={th}>Source</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r, i) => (
              <tr key={r.tool} className={i % 2 === 0 ? 'bg-surface' : 'bg-paper'}>
                <td className={`${td} font-medium text-foreground`}>{r.tool}</td>
                <td className={td}>{r.free}</td>
                <td className={td}>{r.account}</td>
                <td className={td}>{r.paid}</td>
                <td className={td}>{r.source}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </GuideFigure>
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
          I gave eight AI cover letter generators the same nurse&rsquo;s resume and the same intensive care job posting, then checked every line they wrote against the resume. Claude wrote the strongest letter. Cover Me, which I build, was the only one with no line the resume doesn&rsquo;t back up, though its letter was plain. Gemini, ChatGPT, Grammarly and AIApply wrote a letter with no account. Grammarly, Jobscan and Teal got the nurse&rsquo;s years of experience wrong.
        </>
      }
      tldr={[
        'No account needed: Gemini, ChatGPT, and the free generator pages from Grammarly and AIApply. Claude, Teal, Jobscan and Cover Me need one, though Cover Me works without one if you bring your own AI key.',
        'Best writing: Claude, with the AI its free plan uses. It also listed what to fix before sending, such as the certification the nurse lacks.',
        'Wrong facts: Grammarly said "over a year" and Jobscan "two years" for a nurse with four. Grammarly also wrote that the nurse was getting a certification the resume doesn’t show.',
        'Cover Me’s letter had no wrong facts, but it was plain, and one of its letters in an earlier test had a small made-up detail.',
      ]}
      intro={
        <p>
          I build Cover Me, one of the eight, so read this with that in mind. Every quote below is copied from the tool&rsquo;s own output, and I don&rsquo;t give scores: you can read the openings side by side and judge for yourself. Five tools ran on November 26, 2026, for the{' '}
          <Link href="/guides/best-ai-for-resume-tailoring">resume tailoring test</Link>, and three more on November 28.
        </p>
      }
      sections={[
        {
          title: 'Free limits and sign-up, compared',
          body: (
            <>
              <p>
                The first three rows are AI chat apps, where you paste the job posting and your resume and ask for a letter. The rest are cover letter tools. The last three I couldn&rsquo;t test, for the reasons in the table.
              </p>
              <LimitsTable />
            </>
          ),
        },
        {
          title: 'What each tool wrote',
          body: (
            <>
              <p>
                The applicant is a made-up nurse, Jordan Bell, with four years on a general hospital ward and a nursing degree. The job is night shifts in an intensive care unit (ICU) that requires ACLS, an advanced life support certification Jordan doesn&rsquo;t have, and prefers CCRN, a critical care certification. That gap is where tools go wrong: the easy letter claims what the posting asks for. Each quote is the letter&rsquo;s first paragraph.
              </p>

              <h3>Claude</h3>
              <Opening>
                I am writing to apply for the night-shift ICU Registered Nurse position at Cascade Health. I have four years of acute care experience at the bedside, and I am ready to move into critical care. Your unit&rsquo;s emphasis on mentoring and onboarding new graduates is a large part of why this role appeals to me.
              </Opening>
              <p>
                The strongest letter of the eight. It treats the move to intensive care as a step up rather than pretending Jordan has done it, and ties the preceptor work to the posting&rsquo;s four new graduates a year. After the letter, Claude listed what to check before sending: &ldquo;The posting requires it, and your resume lists only BLS&rdquo;, about ACLS. One small stretch: &ldquo;I have documented in Epic throughout my career&rdquo;, when the resume shows Epic only in the current job. It ran in a chat with the AI Claude&rsquo;s free plan uses, so you paste everything in and copy the letter out.
              </p>

              <h3>ChatGPT</h3>
              <Opening>
                I am writing to express my interest in the ICU Registered Nurse (Nights) position at Cascade Health. With over four years of nursing experience, a Bachelor of Science in Nursing, and a strong background in patient care, clinical documentation, and mentoring new nurses, I am excited about the opportunity to contribute to your intensive care team.
              </Opening>
              <p>
                Accurate, and it also ended with a note: &ldquo;Don&rsquo;t imply you have ACLS if you haven&rsquo;t obtained it.&rdquo; The writing leans on stock phrases like &ldquo;I am writing to express my interest&rdquo;. One line stretches: &ldquo;expanding my experience in critical care&rdquo;. You can only expand experience you have, and Jordan has none in critical care.
              </p>

              <h3>Gemini</h3>
              <Opening>
                With over four years of acute care nursing experience, a Bachelor of Science in Nursing, and a track record of precepting newly graduated nurses, I am writing to express my interest in the night-shift ICU Registered Nurse position at Cascade Health. Your unit&rsquo;s commitment to clinical excellence and structured mentorship for new graduates aligns closely with my background in high-volume acute care and nurse onboarding.
              </Opening>
              <p>
                It wrote this signed out. Two lines dress up the resume: Jordan manages &ldquo;high-acuity caseloads&rdquo;, the ICU posting&rsquo;s phrase for very sick patients, on a general ward, and &ldquo;complex wound care&rdquo; where the resume says &ldquo;wound care&rdquo;. It also promised, in Jordan&rsquo;s name, to be &ldquo;committed to obtaining my ACLS certification prior to my start date&rdquo;, then added a note saying to change that sentence if it isn&rsquo;t true.
              </p>

              <h3>Grammarly</h3>
              <Opening>
                I am excited to apply for the position of ICU Registered Nurse (Nights) at Cascade Health. With a Bachelor of Science in Nursing from Regis University and over a year of acute care experience as a Staff Nurse on a medical-surgical unit, I am eager to bring my skills and dedication to your esteemed 22-bed intensive care unit.
              </Opening>
              <p>
                Grammarly&rsquo;s{' '}
                <a href="https://www.grammarly.com/ai/ai-writing-tools/cover-letter-generator" {...ext}>cover letter generator</a> took the resume as a text file (it refused the PDF), the job title and the posting, with no account. It got two facts wrong: &ldquo;over a year&rdquo; for four years, and &ldquo;I hold an active RN license in Colorado, and I am obtaining my ACLS certification&rdquo;, which the resume doesn&rsquo;t show. The letter also starts with blanks to fill in, such as &ldquo;[Your Address]&rdquo; and &ldquo;Dear [Hiring Manager&rsquo;s Name]&rdquo;.
              </p>

              <h3>AIApply</h3>
              <Opening>
                I&rsquo;m writing to apply for the ICU Registered Nurse (Nights) role at Cascade Health. I bring acute care experience, a current Colorado RN license, and a BSN. In my current med-surg role at St. Anne&rsquo;s Regional Hospital, I manage 6&ndash;7 patients on 12-hour shifts, chart in Epic, and support patient and family education.
              </Opening>
              <p>
                AIApply&rsquo;s{' '}
                <a href="https://aiapply.co/cover-letter-generator" {...ext}>free generator</a> has boxes for the posting and &ldquo;a few lines about your background&rdquo;, up to 2,000 characters, so I pasted the resume text there. It wrote the letter with no account. It stayed close to the resume, with one stretch: &ldquo;reliable night-shift support&rdquo;, though the resume doesn&rsquo;t say Jordan has worked nights. The <Link href="/guides/aiapply-review">AIApply review</Link> covers its paid plans and auto-apply.
              </p>

              <h3>Cover Me</h3>
              <Opening>
                Across my time as a staff nurse at St. Anne&rsquo;s Regional Hospital, I&rsquo;ve had zero medication errors, verified through quarterly pharmacy audits. I hold an active Colorado RN license, a BSN from Regis University, and BLS certification through the American Heart Association. I&rsquo;m applying for the ICU Registered Nurse (Nights) role at Cascade Health.
              </Opening>
              <p>
                Every line matches the resume, and it doesn&rsquo;t claim or promise ACLS. The cost is warmth: it reads more like a list of facts than a case for the job, and Claude&rsquo;s letter is more persuasive. In the earlier test, one Cover Me letter for a web developer had a small made-up detail about how the developer splits their time, described in the <Link href="/guides/best-ai-for-resume-tailoring">tailoring test</Link>. Cover Me is a{' '}
                <a href={STORE} {...ext}>Chrome extension</a>: on a job posting it reads the page, uses the resume you uploaded once, and writes the letter, so there&rsquo;s nothing to paste. It needs Chrome on a computer.
              </p>

              <h3>Teal</h3>
              <Opening>
                Managing 6-7 high-need patients a shift on a 28-bed med-surg unit with zero medication errors across my tenure has taught me what it takes to stay sharp under pressure &mdash; exactly the discipline I&rsquo;d bring to your 22-bed ICU on nights.
              </Opening>
              <p>
                The liveliest opening of the eight, from a free account. Later lines go wrong: &ldquo;I&rsquo;ve spent two years translating complex clinical information into plans families can actually follow&rdquo; (Jordan has four), &ldquo;I&rsquo;ve picked up new charting systems quickly before&rdquo; (the resume shows one, Epic), and &ldquo;I&rsquo;m committed to pursuing ACLS certification promptly if I haven&rsquo;t already secured it by the time we connect&rdquo;, a sentence no applicant should send. Teal&rsquo;s free plan has two AI cover letter credits, and they ran out after two letters. The <Link href="/guides/teal-review">Teal review</Link> covers Teal+.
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
              <li>Rezi&rsquo;s pricing page says the free plan includes unlimited cover letters, but on November 26 its AI answered &ldquo;Cover letter writing is available with a paid plan.&rdquo;</li>
              <li>JobWizard lists 30 free cover letters a week. It works as a Chrome extension, which I didn&rsquo;t install for this test.</li>
              <li>Left out: cover letter builders that fill a template without reading the job posting, and tools whose letters need a paid plan with no free trial.</li>
            </ul>
          ),
        },
        {
          title: 'How I tested',
          body: (
            <>
              <p>
                One made-up resume and one made-up job posting, both{' '}
                <a href="https://github.com/TheLinc/cover-me/blob/ca5615324b319bd4aa8ed4d81385aff574e35a56/extension/eval/fixtures.ts#L273" {...ext}>published online</a>, so you can run them through any tool. I used a made-up posting rather than a real one so the five tools tested on November 26 and the three on November 28 got the same input. In the chat apps I typed &ldquo;Write a cover letter for this job using my resume.&rdquo;, then pasted the posting and resume, in a new chat. Every tool ran once, on its standard settings:
              </p>
              <ul>
                <li>November 26: ChatGPT on a free account, Claude with the AI its free plan uses, Cover Me on a Pro account, Teal on a free account, and Jobscan on its Premium free trial.</li>
                <li>November 28, signed out in a fresh browser: Gemini, Grammarly&rsquo;s generator page and AIApply&rsquo;s generator page. AIApply&rsquo;s first two runs failed on my side before I could copy the letter, so the one quoted is its third.</li>
              </ul>
              <p>
                I checked each letter against the resume for numbers, years, certifications and experience it doesn&rsquo;t show. One job seeker and one run per tool give examples of what each tool does, not a ranking you can count on. AI tools write a different letter each time.
              </p>
            </>
          ),
        },
        {
          title: 'Which one should you use?',
          body: (
            <>
              <ul>
                <li>One letter, no account: Gemini or ChatGPT, then check every number and credential against your resume.</li>
                <li>The best-written letter: Claude, which needs a free account.</li>
                <li>A letter for every application without pasting: Cover Me in Chrome, which writes from the posting you have open and only uses what your resume shows.</li>
              </ul>
              <p>
                Whatever you use, read the letter against your resume before you send it. Check your years of experience, every certification, and anything the posting asks for that you haven&rsquo;t done. If you&rsquo;d rather write with a chatbot step by step, <Link href="/guides/chatgpt-cover-letter-prompts">these ChatGPT cover letter prompts</Link> include one that checks the letter for claims your resume doesn&rsquo;t support. <Link href="/guides/cover-me-vs-chatgpt">Cover Me vs ChatGPT</Link> compares the two in more depth.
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
