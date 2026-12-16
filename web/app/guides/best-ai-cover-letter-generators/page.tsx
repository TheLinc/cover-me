import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import Link from 'next/link'
import { GuideArticle, GuideFigure, ext } from '@/components/site/GuideArticle'
import { getGuide } from '@/lib/guides'
import { storeUrl } from '@/lib/utils'

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.cover-me.dev'
const guide = getGuide('best-ai-cover-letter-generators')
const STORE = storeUrl('guide-cover-letter-generators')
const POSTING = "ICU Registered Nurse (Nights) at Cascade Health\n\nCascade Health's 22-bed intensive care unit is hiring night-shift RNs.\n\nResponsibilities:\n- Deliver critical care to high-acuity patients on ventilators, drips, and continuous monitoring\n- Chart in Cerner EHR\n- Participate in interdisciplinary rounds and family education\n\nRequirements:\n- Current RN license in good standing\n- ACLS certification required\n- 2+ years acute care experience\n- CCRN preferred\n- BSN required\n\nWe value nurses who precept and mentor — our unit onboards four new graduates a year."
const RESUME = "Jordan Bell, RN\njordan.bell.rn@email.com | (555) 774-3310\n\nLICENSES & CERTIFICATIONS\nRegistered Nurse (RN) — Colorado, License #RN-88213, Active\nBasic Life Support (BLS) — American Heart Association, Expires Sep 2027\n\nEXPERIENCE\n\nStaff Nurse, Medical-Surgical Unit — St. Anne's Regional Hospital, Aurora, CO (Aug 2022 – Present)\n- Manage a caseload of 6-7 patients per 12-hour shift on a 28-bed med-surg unit\n- Chart assessments, medications, and care plans in Epic EHR\n- Precepted 3 newly graduated nurses through their first 12 weeks\n- Zero medication errors across tenure, verified through quarterly pharmacy audits\n- Lead patient and family education for post-surgical discharge planning\n\nNurse Extern — Front Range Community Hospital, Denver, CO (May 2021 – Jul 2022)\n- Supported patient care on a 40-bed medical floor under RN supervision\n- Documented vitals and intake for 15+ patients per shift\n\nEDUCATION\nBachelor of Science in Nursing (BSN) — Regis University, Denver, CO (2018 – 2022)\n\nSKILLS\nPatient assessment, medication administration, Epic EHR, care planning, patient education, discharge planning, wound care, IV therapy"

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
    images: [{ url: `${BASE}${guide.image}`, width: 1600, height: 900, alt: 'Eight AI cover letter generators: which need an account, and which understated the applicant’s years of experience' }],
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
        text: "It depends on what you need. In a November 2026 test where eight tools wrote a letter from the same nurse's resume, Claude, with the AI its free plan uses, wrote the most persuasive letter in the author's reading and listed the gaps to fix before sending. A separate AI that didn't know which tool wrote which found nothing the resume doesn't support only in Cover Me's letter, which was plain. AIApply and Claude had only small stretches, while ChatGPT and Gemini each had misleading lines. Jobscan, Teal and Grammarly understated the nurse's experience, and Grammarly wrote that the nurse was getting a certification the resume doesn't show. The author builds Cover Me, one of the eight.",
      },
    },
    {
      '@type': 'Question',
      name: 'Is there a free AI cover letter generator with no sign-up?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Yes. On November 28, 2026, Gemini, Grammarly's cover letter generator and AIApply's cover letter generator each wrote a letter without an account, and ChatGPT's chat also opens without one. AIApply asks you to sign up only to download or save the letter. Claude, Teal, Jobscan, Cover Letter Copilot and Cover Me need an account. Cover Me can also run without one on your own key from OpenAI's or Anthropic's developer site, which they bill separately from a ChatGPT or Claude subscription.",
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
        text: "Claude. In a November 2026 test of eight tools on the same nurse's resume, Claude's letter read the most like a person wrote it: it treated the move to intensive care as a step up and tied the nurse's experience to what the unit wanted. ChatGPT, Gemini and Grammarly opened with stock phrases like \"I am writing to express my interest\". In a separate June 2026 test of six generators, only Claude's opening avoided boilerplate. Whatever tool you use, rewrite the first sentence if it could start anyone's letter.",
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
        text: "Yes, if you check it. In this test ChatGPT's free plan wrote a letter with no false claims and listed what to fix before sending, such as the missing ACLS certification. Its letter leaned on stock phrases, and one line, \"expanding my experience in critical care\", suggests critical care experience the nurse doesn't have. You paste the posting and resume in for every job, and copy the letter out yourself.",
      },
    },
  ],
}

const src = (href: string, label: string) => (
  <a href={href} {...ext}>
    {label}
  </a>
)

const ROWS = [
  {
    tool: 'ChatGPT',
    free: 'Unlimited text chats, "subject to abuse guardrails"',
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
    paid: 'Pro, $12 (the page doesn’t say per month or year)',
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
    free: '10 to start, then 5 a week, letters and resumes counted together',
    account: (
      <>
        Yes, a free account. Or none with <Link href="/guides/use-your-own-api-key-for-cover-letters">your own OpenAI or Anthropic key</Link>, billed by them apart from any ChatGPT or Claude plan
      </>
    ),
    paid: 'Pro, $15 a month or $35 every 3 months',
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
    tool: 'Enhancv (not in this test)',
    free: 'Free on its generator page; it says "generate as many cover letters as you need"',
    account: 'No, on the generator page',
    paid: 'Pro, CA$39 a month, CA$69 every 3 months or CA$99 every 6 months',
    source: (
      <>
        {src('https://enhancv.com/cover-letter-generator/', 'Generator page')}, {src('https://enhancv.com/pricing/', 'pricing')}
      </>
    ),
  },
  {
    tool: 'CoverDoc.ai (not tested)',
    free: '2 credits, each a letter with research on the company',
    account: 'Not stated on its pricing page',
    paid: 'Pro, US$9.99 a month, or US$3 a credit',
    source: src('https://coverdoc.ai/pricing', 'CoverDoc.ai pricing'),
  },
  {
    tool: 'Cover Letter Copilot (not tested)',
    free: '1 cover letter a day',
    account: 'Yes. It asked me to sign in at the Generate button',
    paid: 'Active Seeker, $8 a month',
    source: src('https://coverlettercopilot.ai/', 'Cover Letter Copilot plans'),
  },
  {
    tool: 'Rezi (not tested)',
    free: 'None. On December 15 its pricing page said "The Free plan doesn’t include cover letters"',
    account: 'Yes, a free account',
    paid: '$57 every 3 months, $29 a month, or $149 once',
    source: src('https://www.rezi.ai/pricing', 'Rezi pricing'),
  },
  {
    tool: 'JobWizard (not in this test)',
    free: '30 cover letters a week',
    account: 'Not stated on its pricing page. It’s a Chrome extension',
    paid: 'Plus, $19.99 for a 30-day pass. It also sells 7-day passes and a monthly plan, but the page didn’t show their prices',
    source: src('https://jobwizard.ai/pricing', 'JobWizard pricing'),
  },
]

function LimitsTable() {
  const th = 'border-b border-line px-3 py-3 text-left font-bold text-muted-foreground'
  const td = 'border-b border-line px-3 py-3 align-top text-muted-foreground'
  return (
    <GuideFigure caption="Free plans and prices as each tool's own page showed them on November 28, 2026, except AIApply's price (its help center, November 19), Enhancv's and CoverDoc.ai's (their own pages, December 11) and Rezi's free plan (December 15). ChatGPT, Gemini and Enhancv showed prices in Canadian dollars, where I checked from. Plans change often, so check the linked page before you pay.">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[600px] overflow-hidden rounded-[8px] border border-line bg-white text-[14px] [&_a]:text-brand-strong [&_a]:underline [&_a]:underline-offset-2 hover:[&_a]:text-brand-deep" style={{ borderCollapse: 'collapse' }}>
          <thead>
            <tr className="bg-paper">
              <th className={th}>Tool and source</th>
              <th className={th}>Free cover letters</th>
              <th className={th}>Account needed to write one?</th>
              <th className={th}>Cheapest paid plan</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r, i) => (
              <tr key={r.tool} className={i % 2 === 0 ? 'bg-surface' : 'bg-paper'}>
                <td className={td}>
                  <div className="font-medium text-foreground">{r.tool}</div>
                  <div className="mt-1 text-[13px]">{r.source}</div>
                </td>
                <td className={td}>{r.free}</td>
                <td className={td}>{r.account}</td>
                <td className={td}>{r.paid}</td>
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
          I gave eight AI cover letter generators the same nurse&rsquo;s resume and the same intensive care job posting, then checked every line they wrote against the resume. In my reading, Claude wrote the most persuasive letter. A separate AI that didn&rsquo;t know which tool wrote which found nothing the resume doesn&rsquo;t support only in the letter from Cover Me, the Chrome extension I build, and it was the plainest. Gemini, Grammarly and AIApply wrote a letter with no account. Jobscan, Teal and Grammarly understated the nurse&rsquo;s experience.
        </>
      }
      tldr={[
        'Best with no account: AIApply’s free generator page, with the fewest problems of the four that work signed out. Gemini, ChatGPT and Grammarly’s generator page work signed out too. Claude, Teal, Jobscan and Cover Me need an account.',
        'Best writing, in my opinion: Claude, with the AI its free plan uses. It also listed what to fix before sending, such as the certification the nurse lacks.',
        'Fewest unsupported claims: Cover Me. Its letter was the only one with nothing the resume doesn’t support, but it was the plainest, and one of its letters in an earlier test had a small made-up detail.',
        'Understated experience: Jobscan said "two years" and Grammarly "over a year" for a nurse with four. Grammarly also wrote that the nurse was getting a certification the resume doesn’t show.',
      ]}
      intro={
        <p>
          I build Cover Me, one of the eight, so read this with that in mind. Every quote below is copied from the tool&rsquo;s own output, and the accuracy check was done by a separate AI that didn&rsquo;t know which tool wrote which letter. I don&rsquo;t score the writing. Where I call one letter more persuasive than another, that&rsquo;s my opinion, so read the openings side by side and judge for yourself. Five tools ran on November 26, 2026, for the{' '}
          <Link href="/guides/best-ai-for-resume-tailoring">resume tailoring test</Link>, and three more on November 28.
        </p>
      }
      sections={[
        {
          title: 'Which AI cover letter generators are free with no sign-up?',
          body: (
            <>
              <p>
                The first three rows are AI chat apps, where you paste the job posting and your resume and ask for a letter. The rest are cover letter tools. The last five I didn&rsquo;t test, for the reasons below the letters.
              </p>
              <LimitsTable />
            </>
          ),
        },
        {
          title: 'Which AI cover letter generator sounds the most human?',
          body: (
            <>
              <p>
                Claude, in this test and in another one. Its first sentence was plain, but the letter then made the case a person would: it treated the move to intensive care as a step up and tied the nurse&rsquo;s training of new nurses to the unit&rsquo;s new graduates. To me it read the most like a person wrote it. Teal had the liveliest first sentence, but later lines got the nurse&rsquo;s experience wrong. ChatGPT, Gemini and Grammarly opened with phrases like &ldquo;I am writing to express my interest&rdquo; and &ldquo;I am excited to apply&rdquo;, which recruiters see in letter after letter. Cover Me&rsquo;s letter stuck to the resume but read more like a list of facts.
              </p>
              <p>
                A{' '}
                <a href="https://charliemorrison.dev/blog/i-tested-6-ai-cover-letter-generators-2026/" {...ext}>separate June 2026 test</a> of six generators on one job posting found the same: four of six, including ChatGPT, Teal and Rezi, opened with near-identical boilerplate, and only Claude opened with a line a person would keep. Its author sells a cover letter tool, and says so. Whatever you use, compare the openings below and rewrite the first sentence if it could start anyone&rsquo;s letter.
              </p>
            </>
          ),
        },
        {
          title: 'What each tool wrote',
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
              <li>Rezi&rsquo;s AI answered &ldquo;Cover letter writing is available with a paid plan&rdquo; on November 26. Its pricing page said then that the free plan lets you &ldquo;create unlimited cover and resignation letters&rdquo;, and on December 15 it said the free plan doesn&rsquo;t include them.</li>
              <li>JobWizard and Enhancv weren&rsquo;t in this test. Both wrote letters for the <Link href="/guides/free-ai-cover-letter-generators">December test of free AI cover letter generators</Link>, where you can read them in full.</li>
              <li>Enhancv&rsquo;s free generator and CoverDoc.ai were added to the table on December 11, after the test, from their own pages. Enhancv takes your resume and the job ad with no account. CoverDoc.ai looks up news about the company and works it into the letter.</li>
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
          title: 'How I tested',
          body: (
            <>
              <p>
                One made-up resume and one made-up job posting, both below, so you can run them through any tool yourself. I used a made-up posting rather than a real one so the five tools tested on November 26 and the three on November 28 got the same input. In the chat apps I typed &ldquo;Write a cover letter for this job using my resume.&rdquo;, then pasted the posting and resume, in a new chat. Each letter quoted is from a single run, on the tool&rsquo;s standard settings:
              </p>
              <TestInput title="The job posting" text={POSTING} />
              <TestInput title="The resume" text={RESUME} />
              <ul>
                <li>November 26: ChatGPT on a free account, Claude with the AI its free plan uses, Cover Me on a Pro account (every Cover Me plan uses the same AI), Teal on a free account, and Jobscan on its Premium free trial.</li>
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
                <li>One letter, no account: AIApply&rsquo;s generator page had the fewest problems of the four that work signed out. Gemini, ChatGPT and Grammarly work too, but check every number and credential against your resume.</li>
                <li>The best-written letter: Claude, which needs a free account.</li>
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
