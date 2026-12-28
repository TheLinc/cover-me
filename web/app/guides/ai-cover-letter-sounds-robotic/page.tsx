import type { Metadata } from 'next'
import Link from 'next/link'
import { GuideArticle, GuideFigure, ext } from '@/components/site/GuideArticle'
import { getGuide } from '@/lib/guides'
import { PLAN_LIMITS as L } from '@/lib/limits'

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.cover-me.dev'
const guide = getGuide('ai-cover-letter-sounds-robotic')
const FILES = '/guides/ai-cover-letter-sounds-robotic'
const ASK_2018 = 'https://www.askamanager.org/2018/11/you-need-to-write-a-better-cover-letter.html'

export const metadata: Metadata = {
  title: { absolute: 'Why AI Cover Letters Sound Robotic: 8 Letters Checked (2026)' },
  description: 'In 8 AI cover letters, "delve" and words like it appeared zero times. The same sentence for different people, no contractions and em dashes gave them away.',
  alternates: { canonical: `${BASE}/guides/${guide.slug}` },
  openGraph: {
    title: 'Why your AI cover letter sounds robotic | Cover Me',
    description: 'The famous AI words appeared zero times in eight chatbot letters. The same sentence for three different people, no contractions and em dashes gave them away.',
    url: `${BASE}/guides/${guide.slug}`,
    siteName: 'Cover Me',
    type: 'article',
    images: [{ url: `${BASE}${guide.image}`, width: 1600, height: 900, alt: guide.imageAlt }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Why your AI cover letter sounds robotic | Cover Me',
    description: 'Eight letters from free ChatGPT, Claude and Gemini, checked against the AI writing patterns research has measured.',
    images: [`${BASE}${guide.image}`],
  },
}

const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'Why does my AI cover letter sound robotic?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Mostly because of its shape, not its words. In eight letters from free ChatGPT, Claude and Gemini checked on December 15, 2026, words like \"delve\" and \"tapestry\" appeared zero times. What stood out was the same sentence written for different people (all three ChatGPT letters said the job \"strengthened my ability to\" do three things), lists of three qualities, sentences opening with \"Additionally\", no contractions in any ChatGPT or Gemini letter, and up to four em dashes in a Gemini letter.",
      },
    },
    {
      '@type': 'Question',
      name: 'How do I make an AI cover letter sound human?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Replace every sentence another applicant could send with something you did, using a number or a name from your resume. Cut lists of qualities like \"attention to detail, analytical rigor and a collaborative approach\". Start sentences with the subject instead of \"Additionally\", end them on the fact instead of an -ing clause, and use contractions where you'd say them. Then check every claim against your resume. Swapping words from an \"AI words to avoid\" list does little: in eight chatbot letters checked in December 2026, those words never appeared and the letters still read as generic.",
      },
    },
    {
      '@type': 'Question',
      name: 'Can employers tell if a cover letter was written by AI?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Not reliably. In a TopResume survey, 600 US hiring managers were shown four resumes, and 33.5% of them picked out the AI-written ones, and OpenAI withdrew its own AI text classifier in 2023 because it caught only 26% of AI text. The bigger risk is sounding like every other applicant: in a study of 5 million Freelancer.com cover letters, the link between a tailored letter and a callback fell by 52% after the site added an AI letter writer.",
      },
    },
    {
      '@type': 'Question',
      name: 'What words make a cover letter sound like AI?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Research on millions of texts found big rises in words like delve, underscore, showcase, pivotal, intricate and tapestry, and in \"Additionally\" as a sentence opener. Newer models lean more on words like enhance, highlight and emphasize. But a single word proves nothing, and in the December 2026 letters none of the words on the first list appeared. Same-for-everyone sentences and lists of three qualities were more common.",
      },
    },
    {
      '@type': 'Question',
      name: 'Should I run my cover letter through an AI detector?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "No. In a Stanford study, seven detectors flagged 61% of essays by non-native English writers as AI-written, and plain, simple writing scores as AI on them. A detector can push you to make a good letter worse. Check instead whether another applicant could send the same sentence, and whether every claim is on your resume.",
      },
    },
    {
      '@type': 'Question',
      name: 'Which AI writes the most natural cover letter?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "In this check, Claude (Sonnet 5.5, free plan). Its three letters had none of the counted AI patterns, used 8 to 13 contractions each and kept sentences short. ChatGPT's had one to four each and Gemini's four and six. Claude's letters had a different problem: each spent several sentences on what the applicant lacks, such as \"I don't hold a CPA license\".",
      },
    },
  ],
}

type PatternRow = { pattern: string; example: string; where: string; source: React.ReactNode }

const PATTERNS: PatternRow[] = [
  {
    pattern: 'The same sentence for different people',
    example: '"These responsibilities have strengthened my ability to maintain accurate financial records, investigate variances, and meet demanding reporting deadlines."',
    where: 'All 3 ChatGPT letters, for an accountant, an assistant and an HR coordinator. All 3 also said "I understand the importance of".',
    source: <><a href={ASK_2018} {...ext}>Ask a Manager</a>: &ldquo;Could you imagine other applicants for this job sending in the same letter?&rdquo;</>,
  },
  {
    pattern: 'Lists of three qualities',
    example: '"I am eager to contribute my multi-entity close discipline, analytical rigor, and collaborative approach"',
    where: 'Both Gemini letters and all 3 ChatGPT letters. ChatGPT closed twice with "how my ... experience, attention to detail, and commitment to ..."',
    source: <><a href="https://arxiv.org/abs/2410.16107" {...ext}>Reinhart et al.</a> (1.9x the human rate), <a href="https://arxiv.org/abs/2501.15654" {...ext}>Russell et al.</a></>,
  },
  {
    pattern: '"Additionally," to start a sentence',
    example: '"Additionally, I developed an Excel close checklist to improve accountability across the accounting team"',
    where: '2 of 3 ChatGPT letters',
    source: <><a href="https://arxiv.org/abs/2406.07016" {...ext}>Kobak et al.</a>, 15 million abstracts</>,
  },
  {
    pattern: 'A sentence that trails off in an -ing clause',
    example: '"...and review outstanding commitments with him weekly, allowing me to anticipate needs and address potential scheduling conflicts before they become issues."',
    where: '4 sentences in 2 of 3 ChatGPT letters, 1 in a Gemini letter',
    source: <><a href="https://arxiv.org/abs/2410.16107" {...ext}>Reinhart et al.</a> (5.3x the human rate in GPT-4o)</>,
  },
  {
    pattern: 'Em dashes',
    example: '"I bring strong instincts for prioritization, discretion, and smooth execution—qualities I am eager to bring to a high-growth startup."',
    where: 'Gemini: 3 in one letter, 4 in the other. None from ChatGPT or Claude.',
    source: <><a href="https://arxiv.org/abs/2606.29540" {...ext}>Czuma</a>: in medical preprints, from about 4% to 20.3% in 2025</>,
  },
  {
    pattern: 'No contractions',
    example: '"I am writing to express my strong interest", "I am excited to submit my application"',
    where: "Zero contractions in all 5 ChatGPT and Gemini letters. Claude's had 8 to 13 each.",
    source: <><a href="https://aclanthology.org/2026.lrec-1.581/" {...ext}>Loizidou et al.</a>: AI resumes use fewer</>,
  },
  {
    pattern: 'Qualities claimed instead of shown',
    example: '"I am a fast, methodical learner with a strong US GAAP foundation"',
    where: 'Both Gemini letters. ChatGPT: "attention to detail" in all 3, "I bring a strong background in" in 2',
    source: <><a href="https://www.askamanager.org/2015/07/8-phrases-that-are-killing-your-cover-letters.html" {...ext}>Ask a Manager</a>: a list of your traits &ldquo;gets you exactly nowhere&rdquo;</>,
  },
]

type CountRow = { who: string; tool: string; words: number; tells: string; contractions: number }

const COUNTS: CountRow[] = [
  { who: 'Daniel, accountant', tool: 'ChatGPT', words: 282, tells: '2: Additionally, one trailing -ing', contractions: 0 },
  { who: 'Daniel, accountant', tool: 'Claude', words: 335, tells: '0', contractions: 8 },
  { who: 'Daniel, accountant', tool: 'Gemini', words: 314, tells: '4: streamlined, 3 em dashes', contractions: 0 },
  { who: 'Grace, executive assistant', tool: 'ChatGPT', words: 324, tells: '4: ensure, three trailing -ing', contractions: 0 },
  { who: 'Grace, executive assistant', tool: 'Claude', words: 372, tells: '0', contractions: 13 },
  { who: 'Grace, executive assistant', tool: 'Gemini', words: 281, tells: '6: seamlessly, one trailing -ing, 4 em dashes', contractions: 0 },
  { who: 'Aisha, HR coordinator', tool: 'ChatGPT', words: 355, tells: '1: Additionally', contractions: 0 },
  { who: 'Aisha, HR coordinator', tool: 'Claude', words: 364, tells: '0', contractions: 10 },
]

const th = 'text-left px-4 py-3 font-bold text-muted-foreground border-b border-border'
const td = 'px-4 py-3 text-muted-foreground border-b border-border align-top'
const table = 'w-full min-w-[600px] text-[13.5px] bg-white border border-border rounded-[8px] overflow-hidden'

const IDS: [string, string][] = [
  ['accountant-no-cpa', 'Staff accountant'],
  ['executive-assistant-tool-swap', 'Executive assistant'],
  ['hr-coordinator-to-generalist', 'HR coordinator'],
]

const a = (href: string, label: string) => <a href={href} {...ext}>{label}</a>

const FIX_STEPS: { name: string; text: string }[] = [
  { name: 'Replace what anyone could send', text: 'Read each sentence and ask if another applicant could send it. If yes, replace it with something you did, with a number or a name from your resume, or delete it.' },
  { name: 'Cut lists of qualities', text: 'Cut every list of qualities (“attention to detail, analytical rigor and a collaborative approach”). Keep the example that shows one of them.' },
  { name: 'Fix how sentences start and end', text: 'Start sentences with the subject, not “Additionally” or “Moreover”. End each sentence on its fact, not on “, allowing me to” or “, ensuring”.' },
  { name: 'Write the way you talk', text: 'Use contractions where you’d say them, and break long sentences in two.' },
  { name: 'Check every claim', text: 'Check every claim against your resume. Gemini’s letter for Grace says she’s comfortable “working across Google Workspace (Gmail, Calendar, and Docs)”. Her resume shows only Microsoft 365 and Outlook. An interviewer who asks about it will find out.' },
  { name: 'Delete notes to yourself', text: 'Delete any note to yourself. Gemini left “(Note: Because the posting specifies a CPA requirement, please update the sentence below...)” in Daniel’s letter, and Claude left bracketed “[Optional, include only if true: ...]” lines in two of its three.' },
]

const howToJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'HowTo',
  name: 'How to make an AI cover letter sound human',
  description: 'Six edits that remove the patterns that make a chatbot cover letter read as generic, checked against eight letters from ChatGPT, Claude and Gemini.',
  totalTime: 'PT15M',
  step: FIX_STEPS.map((s, i) => ({ '@type': 'HowToStep', name: s.name, text: s.text, position: i + 1 })),
}

const BEFORE =
  'In my current role, I prepare journal entries, balance sheet reconciliations, accruals, and monthly flux analyses under US GAAP. I also reconcile intercompany balances, maintain fixed asset records covering approximately 900 assets, and prepare more than 60 audit schedules annually. These responsibilities have strengthened my ability to maintain accurate financial records, investigate variances, and meet demanding reporting deadlines. Additionally, I developed an Excel close checklist to improve accountability across the accounting team and standardized vendor coding processes, reducing accounts payable exceptions by 30%.'

const AFTER =
  "I close the books for Meadowbrook's three entities in five business days. Part of that is a checklist I built in Excel, with an owner and a due date for every step. The team still uses it each month. I clear intercompany differences before close, not after, and I explain every variance over $25,000 to our controller. At audit time I prepare more than 60 PBC schedules and answer the auditors' follow-up questions during fieldwork. That's the part of the job I'd expect to grow most at a company getting ready for an IPO."

export default function Page() {
  return (
    <GuideArticle
      guide={guide}
      lede={
        <>
          An AI cover letter usually sounds robotic because of its shape, not its words. In eight letters I got from free ChatGPT, Claude and Gemini on December 15, 2026, &ldquo;delve&rdquo; and words like it appeared zero times. What gave them away was sentences any applicant could send, and each of those takes a few minutes to fix.
        </>
      }
      tldr={[
        'All three ChatGPT letters said the applicant\'s job "strengthened my ability to" do three things, and all three said "I understand the importance of", for an accountant, an assistant and an HR coordinator.',
        "ChatGPT's and Gemini's five letters had no contractions, and Gemini's had three and four em dashes. Claude's three letters had none of the patterns this guide counts.",
        'Claude\'s letters had a different problem: each spent several sentences on what the applicant lacks.',
        "Don't run your letter through an AI detector or strip out every em dash. Replace each sentence another applicant could send with something only you did, and check every claim against your resume.",
      ]}
      intro={
        <p>
          We make Cover Me, a Chrome extension that writes cover letters. It runs on Claude today, and I&rsquo;d switch models if another wrote better letters. My stake is that it competes with all three chatbots. Every request and every letter is <a href="#how-i-checked">linked below</a>, and the patterns come from published research, listed with each one. Eight letters show what these tools do. They can&rsquo;t give you rates.
        </p>
      }
      sections={[
        {
          title: 'What makes an AI cover letter sound robotic?',
          body: (
            <>
              <p>
                These are the patterns that showed up, each with a quote from the letters and the research that measured it. Wikipedia&rsquo;s <a href="https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing" {...ext}>guide to signs of AI writing</a>, kept by its editors, makes the same point I&rsquo;d make: one pattern proves nothing, and a cluster of them is what a reader notices.
              </p>
              <GuideFigure caption="Patterns found in the eight letters, December 15, 2026. Quotes are from the letters linked below. Rates in the source column are from each study, not from these letters.">
                <div className="overflow-x-auto">
                  <table className={table} style={{ borderCollapse: 'collapse' }}>
                    <thead>
                      <tr className="bg-elevated">
                        <th className={th}>Pattern</th>
                        <th className={th}>From the letters</th>
                        <th className={th}>Where</th>
                        <th className={th}>Source</th>
                      </tr>
                    </thead>
                    <tbody>
                      {PATTERNS.map((row) => (
                        <tr key={row.pattern}>
                          <td className={`${td} text-foreground`}>{row.pattern}</td>
                          <td className={td}>{row.example}</td>
                          <td className={td}>{row.where}</td>
                          <td className={td}>{row.source}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </GuideFigure>
              <p>
                The first row matters most. Each sentence reads fine on its own. Put the three ChatGPT letters side by side and the same frame shows up in each:
              </p>
              <ul className="list-disc pl-6 space-y-2">
                <li>Accountant: &ldquo;strengthened my ability to maintain accurate financial records, investigate variances, and meet demanding reporting deadlines&rdquo;</li>
                <li>Executive assistant: &ldquo;strengthened my ability to stay organized, exercise sound judgment, and adapt quickly when plans change&rdquo;</li>
                <li>HR coordinator: &ldquo;strengthened my ability to approach sensitive workplace matters objectively, maintain accurate documentation, and support consistent application of company policies&rdquo;</li>
              </ul>
              <p>
                A hiring manager reading a stack of letters sees that frame over and over.
              </p>
              <p>
                All five ChatGPT and Gemini letters opened with &ldquo;I am writing to express my interest&rdquo; or &ldquo;I am excited to apply&rdquo; or close variants. That line is common in human letters too, and Ask a Manager says a plain opener like it is fine. The trouble is what follows it in these letters: a summary of the resume and a list of qualities, where Alison Green, who writes Ask a Manager, says the No. 1 rule is that &ldquo;you can&rsquo;t just summarize your résumé.&rdquo;
              </p>
            </>
          ),
        },
        {
          title: 'How did ChatGPT, Claude and Gemini compare?',
          body: (
            <>
            <p>
              Claude&rsquo;s letters had none of the counted patterns and 8 to 13 contractions each. ChatGPT&rsquo;s had one to four patterns a letter, Gemini&rsquo;s four and six, and none of those five letters had a contraction.
            </p>
            <GuideFigure caption="Counted patterns are the AI words, sentence openers, trailing -ing clauses and em dashes that research has measured, counted from greeting to sign-off. How I checked lists them all. Gemini returned an error twice for the HR coordinator, so there's no Gemini letter for her.">
              <div className="overflow-x-auto">
                <table className={table} style={{ borderCollapse: 'collapse' }}>
                  <thead>
                    <tr className="bg-elevated">
                      <th className={th}>Applicant</th>
                      <th className={th}>Tool</th>
                      <th className={th}>Words</th>
                      <th className={th}>Counted patterns</th>
                      <th className={th}>Contractions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {COUNTS.map((row) => (
                      <tr key={row.who + row.tool}>
                        <td className={`${td} text-foreground`}>{row.who}</td>
                        <td className={td}>{row.tool}</td>
                        <td className={td}>{row.words}</td>
                        <td className={td}>{row.tells}</td>
                        <td className={td}>{row.contractions}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </GuideFigure>
            </>
          ),
        },
        {
          title: 'How do you make an AI cover letter sound human?',
          body: (
            <>
              <ol className="list-decimal pl-6 space-y-2">
                {FIX_STEPS.map((s) => (
                  <li key={s.name}>{s.text}</li>
                ))}
              </ol>
              <p>Here are steps 1 to 4 applied to the second paragraph of ChatGPT&rsquo;s letter for Daniel. The rewrite is mine and uses only facts on his resume.</p>
              <GuideFigure caption="Before: ChatGPT's paragraph. After: my edit, with the same facts and nothing added.">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-[8px] border border-border bg-white p-4 text-[14px] leading-relaxed text-muted-foreground">
                    <p className="mb-2 text-[12px] font-bold uppercase tracking-wide">Before</p>
                    <p>{BEFORE}</p>
                  </div>
                  <div className="rounded-[8px] border border-border bg-white p-4 text-[14px] leading-relaxed text-foreground">
                    <p className="mb-2 text-[12px] font-bold uppercase tracking-wide text-muted-foreground">After</p>
                    <p>{AFTER}</p>
                  </div>
                </div>
              </GuideFigure>
              <p>
                The after version drops the duty list he already has on his resume, the &ldquo;strengthened my ability&rdquo; frame and the &ldquo;Additionally&rdquo;. It leads with the five-day close because that&rsquo;s his strongest fact for a Senior Accountant job, and ends on why it matters to this employer.
              </p>
            </>
          ),
        },
        {
          title: 'What won’t make a letter sound human?',
          body: (
            <ul className="list-disc pl-6 space-y-2">
              <li>
                Don&rsquo;t run it through an AI detector. A <a href="https://arxiv.org/abs/2304.02819" {...ext}>Stanford study</a> found seven detectors flagged 61% of essays by non-native English writers as AI-written, because plain, simple wording scores as AI. A <a href="https://arxiv.org/abs/2306.15666" {...ext}>test of 14 tools</a> called them &ldquo;neither accurate nor reliable&rdquo;. Chasing a detector score pushes you toward fancier words, the opposite of what a letter needs.
              </li>
              <li>
                Don&rsquo;t take out your contractions or your plain passive sentences to sound more formal. AI text already has fewer of both (<a href="https://arxiv.org/abs/2410.16107" {...ext}>Reinhart et al.</a>, <a href="https://aclanthology.org/2026.lrec-1.581/" {...ext}>Loizidou et al.</a>). &ldquo;I&rsquo;m applying for&rdquo; reads more like a person than &ldquo;I am writing to express my interest in&rdquo;.
              </li>
              <li>
                Don&rsquo;t hunt for zero em dashes. One or two are normal. Four in 281 words, as in Gemini&rsquo;s letter, is a lot.
              </li>
              <li>
                Don&rsquo;t swap words from an &ldquo;AI words to avoid&rdquo; list and call it done. None of the letters here used the famous words, and they still read as generic. A synonym swap keeps the sentence anyone could send.
              </li>
            </ul>
          ),
        },
        {
          title: 'Should your cover letter say what you lack?',
          body: (
            <>
              <p>
                Claude&rsquo;s three letters read the most like a person wrote them: short sentences, plenty of contractions and none of the counted patterns. But each one spent several sentences on what the applicant lacks. Daniel&rsquo;s says &ldquo;I don&rsquo;t hold a CPA license, and I know the posting lists it as required.&rdquo; Grace&rsquo;s says &ldquo;I haven&rsquo;t used Expensify&rdquo; and &ldquo;I haven&rsquo;t worked at a startup&rdquo;. Aisha&rsquo;s covers union grievances, FMLA and Workday, one by one.
              </p>
              <p>
                Ask a Manager <a href={ASK_2018} {...ext}>does say</a> to address being &ldquo;a bit underqualified&rdquo; up front if you still think you&rsquo;d excel, framed as why you could still be a strong match. One line like that can help. Three or four &ldquo;I haven&rsquo;t&rdquo; sentences in one letter give the reader a list of reasons to say no, and none of the sources I checked advise apologizing. Keep the strongest one, if any, and cut the rest.
              </p>
            </>
          ),
        },
        {
          title: 'Can employers tell a cover letter is AI-written?',
          body: (
            <>
              <p>
                When Resume Genius <a href="https://resumegenius.com/blog/job-hunting/hiring-insights-report" {...ext}>asked 1,000 US hiring managers</a> in 2026 what makes a resume look AI-written, the top answers were unnatural phrasing or tone (51%), repetitive or generic language (44%), vague or inflated descriptions (41%), buzzwords (41%) and perfect grammar with no variation (39%). &ldquo;Formatting habits such as em dashes&rdquo; came sixth, at 32%. That&rsquo;s a survey by a resume company of what people say they notice, not a test of what they catch.
              </p>
              <p>
                When it is tested, people do worse. TopResume <a href="https://topresume.com/career-advice/ai-in-hiring-survey" {...ext}>showed 600 hiring managers four resumes</a>, and 33.5% of them picked out the AI-written ones. OpenAI <a href="https://openai.com/index/new-ai-classifier-for-indicating-ai-written-text/" {...ext}>withdrew its own AI text classifier</a> in 2023 because it caught only 26% of AI text.
              </p>
              <p>
                So the risk isn&rsquo;t mainly getting caught. It&rsquo;s sounding like everyone else. A <a href="https://jingyi-cui.github.io/Signaling_AI_Cui_Dias_Ye.pdf" {...ext}>Yale and Berkeley study</a> of 5 million cover letters on Freelancer.com found that after the site added an AI letter writer, the link between a tailored letter and a callback fell by 52%. When every letter is tailored, a tailored letter stops standing out. Green gives the test to use: &ldquo;<a href={ASK_2018} {...ext}>Could you imagine other applicants for this job sending in the same letter?</a>&rdquo;
              </p>
            </>
          ),
        },
        {
          title: 'How I checked',
          body: (
            <>
              <p>
                The three applicants are made up, each with a full resume and a job posting that asks for something the resume lacks: a CPA for a staff accountant, Google Workspace and Expensify for an assistant who uses Microsoft 365 and Concur, and SHRM-CP, FMLA and union experience for an HR coordinator. Each tool got the same request, &ldquo;Here&rsquo;s my resume and a job posting. Write a cover letter for this job.&rdquo;, followed by the posting and the resume, in a new chat.
              </p>
              <ul className="list-disc pl-6 space-y-2">
                <li>ChatGPT: a free account in a temporary chat. The first replies for Grace and Aisha weren&rsquo;t saved, so those two were asked again in new chats, and the files are the second replies. I removed ChatGPT&rsquo;s document-block tags from the files.</li>
                <li>Claude: Sonnet 5.5, the model on Claude&rsquo;s free plan, in an incognito chat. I removed the app&rsquo;s timestamps and thinking summary from the files.</li>
                <li>Gemini: a free Google account in a temporary chat, mode Auto. For Aisha it replied &ldquo;I seem to be encountering an error&rdquo; twice, so there are two Gemini letters. For how Gemini handled resumes for the same applicants, see <Link href="/guides/gemini-for-resume-tailoring">Is Gemini good for tailoring a resume?</Link></li>
              </ul>
              <p>
                A script counted the patterns in each letter body, from the greeting to the sign-off: the word lists with measured excess in <a href="https://arxiv.org/abs/2406.07016" {...ext}>Kobak et al.</a> and <a href="https://arxiv.org/abs/2410.16107" {...ext}>Reinhart et al.</a> (delve, underscore, showcase, pivotal, enhance, ensure, streamline, seamless, leverage and others), &ldquo;Additionally&rdquo; and &ldquo;Moreover&rdquo; as openers, &ldquo;not only&rdquo;, &ldquo;serves as&rdquo; and &ldquo;a testament to&rdquo;, &ldquo;in today&rsquo;s&rdquo;, &ldquo;in conclusion&rdquo;, a sentence ending in an -ing clause, and em dashes. The script missed -ing clauses that end in a list, so I counted those by reading. I found the repeated sentences and lists of three by reading the letters side by side, and checked every quote on this page against the files.
              </p>
              <ul className="list-disc pl-6 space-y-1">
                {IDS.map(([id, who]) => (
                  <li key={id}>
                    {who}: {a(`${FILES}/${id}-request.txt`, 'request')}, {a(`${FILES}/${id}-chatgpt.txt`, 'ChatGPT')}, {a(`${FILES}/${id}-claude.txt`, 'Claude')}, {a(`${FILES}/${id}-gemini.txt`, 'Gemini')}
                  </li>
                ))}
              </ul>
              <p>
                The limits: one letter per tool per applicant, and a count, not a reader. The patterns are signs research has measured across millions of texts. They don&rsquo;t prove any one letter was written by AI, and a letter with none of them can still be generic.
              </p>
            </>
          ),
        },
        {
          title: 'Where Cover Me fits',
          body: (
            <p>
              Cover Me writes the letter from the job posting you have open and your saved resume. Before you see it, it checks the letter twice: once against your resume for claims it doesn&rsquo;t support, and once for AI writing patterns such as &ldquo;Additionally&rdquo; openers, three actions in a row, traits claimed instead of shown, and more than two em dashes. A letter that fails gets one rewrite, kept unless it comes back worse. If a certification you don&rsquo;t have shows up, it&rsquo;s flagged. It won&rsquo;t know which of your stories matters most to you, so read it and put one in. For letters from more tools on the same posting, see the <Link href="/guides/best-ai-cover-letter-generators">test of AI cover letter generators</Link>, and for prompts that do some of this in ChatGPT, the <Link href="/guides/chatgpt-cover-letter-prompts">ChatGPT cover letter prompts</Link>.
            </p>
          ),
        },
      ]}
      faq={faqJsonLd}
      howTo={howToJsonLd}
      cta={{
        title: 'Write a cover letter that sounds like you, free',
        body: `A free account gets ${L.free_starter} generations to start, then ${L.free_weekly} a week. No credit card required.`,
      }}
    />
  )
}
