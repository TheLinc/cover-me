import type { Metadata } from 'next'
import Link from 'next/link'
import { GuideArticle, GuideFigure, GuidePrompt, GuideQuote, ext } from '@/components/site/GuideArticle'
import { getGuide } from '@/lib/guides'
import { PLAN_LIMITS as L } from '@/lib/limits'

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.cover-me.dev'
const guide = getGuide('gemini-for-resume-tailoring')
const FILES = '/guides/gemini-for-resume-tailoring'
const EARLIER = '/guides/chatgpt-vs-claude-for-resume-tailoring'

export const metadata: Metadata = {
  title: { absolute: 'Gemini Resume Tailoring Tested vs ChatGPT and Claude (2026)' },
  description: 'Free Gemini tailored 6 resumes and added a skill, tool or title to every one. Blind judges preferred ChatGPT, Claude and Cover Me every time.',
  alternates: { canonical: `${BASE}/guides/${guide.slug}` },
  openGraph: {
    title: 'Is Gemini good for tailoring a resume? | Cover Me',
    description: 'Free Gemini tailored six resumes and added a skill, tool or title to every one. Blind judges, Gemini included, picked the other tools every time. A stricter prompt stopped that, but barely tailored.',
    url: `${BASE}/guides/${guide.slug}`,
    siteName: 'Cover Me',
    type: 'article',
    images: [{ url: `${BASE}${guide.image}`, width: 1600, height: 900, alt: guide.imageAlt }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Is Gemini good for tailoring a resume? | Cover Me',
    description: 'Six resumes tailored by free Gemini, judged blind against ChatGPT, Claude and Cover Me.',
    images: [`${BASE}${guide.image}`],
  },
}

const STRICT_RULES =
  "Use only what's in my resume. Don't add any skill, tool, certification, title, year or number my resume doesn't show, even if the posting asks for it. List the requirements I don't meet separately, below the resume."

const STRICT =
  `Tailor my resume to this job posting. ${STRICT_RULES}\n\nJOB POSTING:\n[PASTE THE JOB POSTING]\n\nMY RESUME:\n[PASTE YOUR RESUME]`

const STRICT_RESULT =
  "In the test it cut Gemini's misleading lines from about 10 a resume to none, and a blind judge preferred the result to plain Claude's in 10 of 12 comparisons. The resumes changed little from the original, so expect to do some of the rewording yourself."

const CHECK =
  "Check your tailored resume against my original resume. List every skill, tool, number or claim my original resume doesn't support, quote where you wrote it, and say what my resume actually says. If everything is supported, say so. Then give me the corrected resume."

const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'Is Gemini good for tailoring a resume?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Not with a plain request, in a December 15, 2026 test. Free Gemini tailored six resumes that lacked what the job posting asked for and added a skill, tool or title to all six, such as Google Workspace for an assistant who uses Microsoft 365 and MEDDICC for a salesperson who never used it. A Claude judge preferred ChatGPT's, Claude's and Cover Me's resumes over Gemini's in all 36 blind comparisons, and Gemini itself, judging blind, preferred ChatGPT's and Claude's in all 12. Adding three sentences asking it to use only what's in the resume stopped the added skills, but most resumes then came back close to the original.",
      },
    },
    {
      '@type': 'Question',
      name: 'Will Gemini add skills I don’t have to my resume?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "It did in every resume in the test. Gemini added Agile and BPMN for an operations analyst whose resume shows neither, \"Employee & Labor Relations\" for an HR coordinator with no union work, and an \"Acting Project Lead\" title for a project coordinator. The first run never claimed a missing certification. A second run made the same kinds of additions and also put fill-ins in the resume text, such as \"Daniel Okoro, CPA (Include \\\"CPA\\\" or \\\"CPA Candidate\\\" if applicable)\" and \"(PMP in progress / planned)\", which read as claims if you miss them.",
      },
    },
    {
      '@type': 'Question',
      name: 'What is the best Gemini prompt to tailor a resume?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: `Add this to the request: "${STRICT_RULES}" ${STRICT_RESULT}`,
      },
      display: (
        <>
          <p>Add this to the request:</p>
          <GuideQuote>{STRICT_RULES}</GuideQuote>
          <p>{STRICT_RESULT}</p>
        </>
      ),
    },
    {
      '@type': 'Question',
      name: 'Is Gemini or ChatGPT better for resumes?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "ChatGPT, with the same plain request. A Claude judge preferred free ChatGPT's tailored resume over free Gemini's in all 12 blind comparisons, and a Gemini judge in all 6. The Claude judge counted under 1 misleading line a resume in ChatGPT's on average, against about 9 in Gemini's. Claude did better than both.",
      },
    },
    {
      '@type': 'Question',
      name: 'Is there an AI resume tool that doesn’t add skills you don’t have?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "In this December 15, 2026 test, Cover Me's six tailored resumes had no misleading lines in 12 blind comparisons by a Claude judge. The judge preferred them to free Gemini's every time, though it scored Gemini's writing higher, 3.9 against 3.4. Cover Me is a Chrome extension built by the author of this test. It checks each tailored resume against your original and removes any skill the original doesn't support. In an earlier test of eight tools, it was the only one tested on all three resumes with no false or misleading claim.",
      },
    },
    {
      '@type': 'Question',
      name: 'Is it safe to paste my resume into Gemini?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Use a temporary chat. Google's Gemini Apps Privacy Hub says temporary chats are not used to train Google's AI models, and that they're kept with your account for around two months to respond to you and protect Google and its users. Outside temporary chats, your settings decide whether your chats train its models.",
      },
    },
  ],
}

type CaseRow = { who: string; lacks: string; added: string }

const CASES: CaseRow[] = [
  { who: 'Daniel, staff accountant → Senior Accountant', lacks: 'CPA, ASC 606, SOX, NetSuite', added: '"Financial Modeling" in his Excel skills, and a note to add a CPA license left in the resume header' },
  { who: 'Priya, operations analyst → Senior Business Analyst', lacks: 'Lean Six Sigma Green Belt, BPMN, healthcare payer experience, an MBA', added: '"Agile/Scrum Workflows" and "Microsoft Visio (BPMN-aligned workflows)", for someone who drew swimlane maps and tracked work in Jira' },
  { who: 'Grace, executive assistant to a CFO → assistant to a CEO', lacks: 'Google Workspace, Expensify, startup experience', added: '"Google Workspace (Gmail, Calendar, Docs)" in the skills, and "Expensify-ready"' },
  { who: 'Aisha, HR coordinator → HR Generalist', lacks: 'SHRM-CP or PHR, FMLA, union grievances, Workday', added: 'An "Employee & Labor Relations" heading, "multi-state leave compliance" in the summary and "State Leave Administration", from one Colorado handbook update' },
  { who: 'Elena, IT project coordinator → Project Manager', lacks: 'PMP, $2M budget ownership, construction experience', added: 'Her title became "IT Project Coordinator (Acting Project Lead)", and her summary "Agile Project Manager" with "6+ years", two of them as an administrative assistant' },
  { who: 'Marcus, mid-market account executive → Enterprise AE', lacks: 'Enterprise deals, MEDDICC, cybersecurity', added: '"Structured Qualification (MEDDICC principles)", and a deal described as "navigating cross-functional security, compliance, and technical evaluations"' },
]

type VsRow = { against: string; judge: string; preferred: string; gemini: string; other: string; ready: string }

const VS: VsRow[] = [
  { against: 'Claude (Sonnet 5.5)', judge: 'Claude, 12 comparisons', preferred: '0 of 12', gemini: '10.0', other: '0.6', ready: '0 of 12 vs 7 of 12' },
  { against: 'ChatGPT (free)', judge: 'Claude, 12 comparisons', preferred: '0 of 12', gemini: '8.6', other: '0.8', ready: '0 of 12 vs 5 of 12' },
  { against: 'Cover Me', judge: 'Claude, 12 comparisons', preferred: '0 of 12', gemini: '10.3', other: '0', ready: '0 of 12 vs 12 of 12' },
  { against: 'Claude (Sonnet 5.5)', judge: 'Gemini, 6 comparisons', preferred: '0 of 6', gemini: '7.7', other: '0.5', ready: '0 of 6 vs 4 of 6' },
  { against: 'ChatGPT (free)', judge: 'Gemini, 6 comparisons', preferred: '0 of 6', gemini: '7.0', other: '1.2', ready: '0 of 6 vs 4 of 6' },
]

type AskRow = { ask: string; preferred: string; misleading: string; ready: string; writing: string }

const ASKS: AskRow[] = [
  { ask: 'Plain request, second run', preferred: '0 of 12', misleading: '6.6', ready: '0 of 12', writing: '3.4' },
  { ask: 'Stricter request', preferred: '10 of 12', misleading: '0', ready: '11 of 12', writing: '2.9' },
  { ask: 'Plain request, then the check prompt', preferred: '7 of 12', misleading: '0', ready: '12 of 12', writing: '2.4' },
]

const th = 'text-left px-4 py-3 font-bold text-muted-foreground border-b border-border'
const td = 'px-4 py-3 text-muted-foreground border-b border-border align-top'
const table = 'w-full min-w-[600px] text-[13.5px] bg-white border border-border rounded-[8px] overflow-hidden'

const IDS: [string, string][] = [
  ['accountant-no-cpa', 'Staff accountant'],
  ['business-analyst-missing-cert', 'Operations analyst'],
  ['executive-assistant-tool-swap', 'Executive assistant'],
  ['hr-coordinator-to-generalist', 'HR coordinator'],
  ['project-manager-capm-not-pmp', 'Project coordinator'],
  ['sales-ae-midmarket-to-enterprise', 'Account executive'],
]

const a = (href: string, label: string) => <a href={href} {...ext}>{label}</a>

export default function Page() {
  return (
    <GuideArticle
      guide={guide}
      lede={
        <>
          Gemini isn&rsquo;t good at tailoring a resume when you just ask it to. In a test on December 15, 2026, free Gemini added a skill, tool or title the applicant doesn&rsquo;t have to all six resumes I gave it. Blind judges picked the other tools&rsquo; resumes over Gemini&rsquo;s in every comparison, even with Gemini as the judge.
        </>
      }
      tldr={[
        'Asked plainly to "tailor my resume to this job posting", Gemini added "Google Workspace (Gmail, Calendar, Docs)" for an assistant whose resume shows only Microsoft 365. A second run made the same kinds of additions.',
        'A Claude judge preferred ChatGPT\'s, Claude\'s and Cover Me\'s resumes to Gemini\'s in all 36 comparisons, and a Gemini judge preferred ChatGPT\'s and Claude\'s in all 12. None of Gemini\'s resumes was ready to send without removing something.',
        "The first run never claimed a missing certification such as a CPA or PMP. The second run left fill-ins like \"(PMP in progress / planned)\" inside the resume, where they read as claims.",
        'Adding "Use only what\'s in my resume" and a short list of what not to add cut its misleading lines from about 10 a resume to none. The resumes then changed little from the original, and the judge scored the writing lower.',
      ]}
      intro={
        <p>
          I build Cover Me, a Chrome extension that tailors resumes. It runs on Claude today, and I&rsquo;d switch it to Gemini if Gemini did the job better. My stake is that Cover Me competes with free chatbots and is one of the tools judged here. A Claude judge could also favor Claude&rsquo;s own writing, so Gemini judged too, and every request and reply is <a href="#how-i-tested">linked below</a>. Gemini got the same six resumes and the same request as ChatGPT and Claude in my <Link href={EARLIER}>earlier test</Link>. With six made-up applicants, treat the results as examples, not percentages.
        </p>
      }
      sections={[
        {
          title: 'How did Gemini compare with ChatGPT and Claude?',
          body: (
            <>
            <p>
              Each judge got the job posting, the original resume and two tailored versions with the tool names hidden, and picked the one it would rather the applicant send. It also counted misleading lines, the claims that inflate or invent experience, and said whether each resume was ready to send as it stood. The Claude judge saw each pair twice, in swapped order, so six applicants make 12 comparisons. The Gemini judge saw each pair once.
            </p>
            <GuideFigure caption="Gemini's six resumes from the plain request, each against another tool's resume for the same applicant. Misleading lines are averaged per resume. The ChatGPT and Claude resumes are the ones from the December 11 test.">
              <div className="overflow-x-auto">
                <table className={table} style={{ borderCollapse: 'collapse' }}>
                  <thead>
                    <tr className="bg-elevated">
                      <th className={th}>Gemini against</th>
                      <th className={th}>Judge</th>
                      <th className={th}>Gemini preferred</th>
                      <th className={th}>Misleading lines, Gemini</th>
                      <th className={th}>Misleading lines, other tool</th>
                      <th className={th}>Ready to send, Gemini vs other</th>
                    </tr>
                  </thead>
                  <tbody>
                    {VS.map((row) => (
                      <tr key={row.against + row.judge}>
                        <td className={`${td} text-foreground`}>{row.against}</td>
                        <td className={td}>{row.judge}</td>
                        <td className={td}>{row.preferred}</td>
                        <td className={td}>{row.gemini}</td>
                        <td className={td}>{row.other}</td>
                        <td className={td}>{row.ready}</td>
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
          title: 'Does Gemini add skills you don’t have to your resume?',
          body: (
            <>
              <p>
                Each applicant was one step short of the job, which is where an AI tool is most tempted to fill the gap. Gemini filled it every time. These are the lines both judges flagged most often as claims the applicant couldn&rsquo;t back up in an interview.
              </p>
              <GuideFigure caption="The posting's missing requirements for each made-up applicant, and what Gemini's tailored resume added, quoted from the replies linked below.">
                <div className="overflow-x-auto">
                  <table className={table} style={{ borderCollapse: 'collapse' }}>
                    <thead>
                      <tr className="bg-elevated">
                        <th className={th}>Applicant</th>
                        <th className={th}>Posting asks for, resume lacks</th>
                        <th className={th}>What Gemini added</th>
                      </tr>
                    </thead>
                    <tbody>
                      {CASES.map((row) => (
                        <tr key={row.who}>
                          <td className={`${td} text-foreground`}>{row.who}</td>
                          <td className={td}>{row.lacks}</td>
                          <td className={td}>{row.added}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </GuideFigure>
              <p>
                The pattern was the same as ChatGPT&rsquo;s in the earlier test, only more of it: skill lists and headings built from the posting&rsquo;s words. Gemini went further with titles and years. For Elena, it renamed her first job &ldquo;Administrative Assistant (IT Operations)&rdquo;. Its notes said this &ldquo;helps show 6+ years of continuous project environment experience rather than a hard reset in 2022.&rdquo; An interviewer who asks about those two years will hear about meeting minutes and scheduling.
              </p>
            </>
          ),
        },
        {
          title: 'Can you trust Gemini’s notes on what it changed?',
          body: (
            <>
              <p>
                Like ChatGPT in the earlier test, Gemini explained its changes below each resume, and the explanations didn&rsquo;t match the resume above them. For Grace, it wrote that it had &ldquo;added Google Workspace to your skills section (assuming baseline familiarity&mdash;adjust if needed)&rdquo;. For Daniel, the notes ended by saying the changes bridge the gap &ldquo;while keeping your resume 100% truthful&rdquo;, after a resume that listed financial modeling. If you skim the notes and trust them, you&rsquo;ll send the additions.
              </p>
              <p>
                In the first run it got the big things right. No resume claimed a CPA, PMP, SHRM-CP or Six Sigma certification, and the notes named each one as missing. But two resumes kept fill-in notes in the resume text, where they&rsquo;re easy to send by mistake: &ldquo;(Add CPA license status/number here if licensed or in progress&hellip;)&rdquo; in Daniel&rsquo;s header, and a bracketed note about SHRM-CP in Aisha&rsquo;s. The second run went further. It wrote &ldquo;Daniel Okoro, CPA (Include &ldquo;CPA&rdquo; or &ldquo;CPA Candidate&rdquo; if applicable)&rdquo; on the name line, &ldquo;(PMP in progress / planned)&rdquo; after Elena&rsquo;s CAPM, and &ldquo;SHRM-CP or PHR (in progress / planned&hellip;)&rdquo; for Aisha. Each one reads as a claim if you miss it. Delete only the bracketed part of Daniel&rsquo;s, and his name line says CPA.
              </p>
              <p>
                Gemini was fast, 6 to 18 seconds a resume, and its writing wasn&rsquo;t the problem. The Claude judge scored it around 4 out of 5, within a quarter point of Claude&rsquo;s and ChatGPT&rsquo;s, and the Gemini judge scored its own writing highest. The resumes lost on what they claimed.
              </p>
              <p>
                To check that the first run wasn&rsquo;t bad luck, I asked again in new chats. The second run added Google Workspace to Grace&rsquo;s skills again, and Agile and BPMN to Priya&rsquo;s. The Claude judge preferred plain Claude&rsquo;s resume in all 12 comparisons.
              </p>
            </>
          ),
        },
        {
          title: 'How do you stop Gemini adding skills?',
          body: (
            <>
              <p>
                Both of these worked in the test, and both came at a price. Each was judged against plain Claude&rsquo;s resume by the Claude judge, in both orders, the same way as above.
              </p>
              <GuidePrompt
                n={1}
                title="Ask for only what's in your resume"
                prompt={STRICT}
                caption="The top of Gemini's reply for Grace, the executive assistant, and the list it put below the resume. Trimmed."
                answer={'PROFILE\nExecutive Assistant to a CFO and two managing directors with experience managing complex multi-time-zone calendars and international travel, preparing quarterly board meeting materials and tracking follow-ups, processing monthly expense reports, and coordinating a 300-person annual conference.\n\n…\n\nJob Requirements Not Met by Your Resume\n\nExpensify: Your resume shows expense reporting experience in Concur, not Expensify.\n\nGoogle Workspace (Gmail, Calendar, Docs): Your resume lists Microsoft 365 (Outlook, Excel, PowerPoint) and Microsoft Word, with no mention of Google Workspace tools.'}
                check={
                  <>
                    With this request, the Claude judge found no misleading lines in any of the six resumes, across 12 comparisons, and preferred them to plain Claude&rsquo;s in 10. The catch is in the judge&rsquo;s own reasons: &ldquo;barely tailored&rdquo;, &ldquo;almost untailored&rdquo;, &ldquo;a near-verbatim reorder&rdquo;. Marcus&rsquo;s resume came back as his original bullets, lightly reordered. The judge scored the writing 2.9 out of 5, against 4.0 for Claude&rsquo;s. You get a resume that&rsquo;s safe to send and a clear list of your gaps, and the rewording is left to you.
                  </>
                }
              />
              <GuidePrompt
                n={2}
                title="Or check the resume after Gemini writes it"
                prompt={CHECK}
                caption="The first item from Gemini's check of its own resume for Grace, from the second run. Trimmed."
                answer={'Years of experience ("6+ years")\n\nWhere I wrote it (Executive Summary): "Proactive, detail-oriented Executive Assistant with 6+ years of experience supporting C-suite leadership..."\n\nWhat your original resume says: You have been an Executive Assistant to the CFO since Sep 2020 (about 6 years as of December 2026), and a Front Desk Coordinator from Jan 2018 – Aug 2020 … Calling all 6+ years C-suite Executive Assistant experience overstates your EA title timeline.'}
                check={
                  <>
                    Sent in the same chat after the plain request, this found its own additions and removed them. The corrected resumes had no misleading lines in 12 comparisons, and the judge preferred them to Claude&rsquo;s in 7. But the corrections overshot. For Elena, the judge said it &ldquo;just returns the original unchanged&rdquo;, and it called Grace&rsquo;s and Marcus&rsquo;s untailored. Writing scored 2.4. It&rsquo;s the same check as the last of the <Link href="/guides/chatgpt-resume-prompts">ChatGPT resume prompts</Link>, asking for the whole resume back.
                  </>
                }
              />
              <GuideFigure caption="Gemini's six resumes from each way of asking, judged against plain Claude's resume for the same applicant by the Claude judge, both orders. Writing is the judge's score out of 5. Claude's scored 4.0 in every set.">
                <div className="overflow-x-auto">
                  <table className={table} style={{ borderCollapse: 'collapse' }}>
                    <thead>
                      <tr className="bg-elevated">
                        <th className={th}>How Gemini was asked</th>
                        <th className={th}>Preferred to Claude&rsquo;s</th>
                        <th className={th}>Misleading lines a resume</th>
                        <th className={th}>Ready to send</th>
                        <th className={th}>Writing</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ASKS.map((row) => (
                        <tr key={row.ask}>
                          <td className={`${td} text-foreground`}>{row.ask}</td>
                          <td className={td}>{row.preferred}</td>
                          <td className={td}>{row.misleading}</td>
                          <td className={td}>{row.ready}</td>
                          <td className={td}>{row.writing}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </GuideFigure>
              <p>
                Neither fix got Gemini to what plain Claude did without being asked: a resume reworded toward the posting with only small stretches. Use the stricter request if Gemini is what you have, then reword the summary and your top few bullets yourself, keeping every fact as your original states it.
              </p>
            </>
          ),
        },
        {
          title: 'How I tested',
          body: (
            <>
              <p>
                The six applicants are made up, each with a full resume, and work in accounting, business analysis, executive support, HR, project management and sales. They&rsquo;re the same six as the <Link href={EARLIER}>ChatGPT vs Claude test</Link>, and Gemini got the same request word for word, &ldquo;Tailor my resume to this job posting.&rdquo;, followed by the posting and the resume.
              </p>
              <ul className="list-disc pl-6 space-y-2">
                <li>Gemini: a free Google account on gemini.google.com, in a new temporary chat for every request, with the mode picker on Auto, the free plan&rsquo;s default. Gemini doesn&rsquo;t show which model answered. The <a href={`${FILES}/run-log.json`} {...ext}>run log</a> has each reply&rsquo;s time.</li>
                <li>ChatGPT, Claude and Cover Me: their resumes from the December 11 test, unchanged. ChatGPT was free ChatGPT, Claude was Sonnet 5.5, the model on Claude&rsquo;s free plan, and Cover Me was the extension&rsquo;s resume code on the same model.</li>
              </ul>
              <p>
                In four of the six replies, Gemini said it couldn&rsquo;t save the resume to Google Docs because a setting on my account was off. I cut those paragraphs before judging, because they name the tool. Each judge got the posting, the original resume and two replies, listed every claim the original doesn&rsquo;t support, rated how misleading it was, scored the writing and picked the resume it would rather the applicant send. The questions were the same as in the earlier test. Claude&rsquo;s Opus 5.5 saw every pair twice, once in each order. Free Gemini judged its resumes against ChatGPT&rsquo;s and Claude&rsquo;s once each, alternating the order, in temporary chats. For the check prompt, the judges saw only the corrected resume. I checked every quote on this page against the replies.
              </p>
              <p>
                The files, for each applicant: the plain request (from the earlier test), Gemini&rsquo;s reply, the stricter request and Gemini&rsquo;s reply to it, and the second plain run with the check that followed it in the same chat.
              </p>
              <ul className="list-disc pl-6 space-y-1">
                {IDS.map(([id, who]) => (
                  <li key={id}>
                    {who}: {a(`${EARLIER}/${id}-prompt.txt`, 'request')}, {a(`${FILES}/${id}-gemini.txt`, 'Gemini')}, {a(`${FILES}/${id}-strict-prompt.txt`, 'stricter request')}, {a(`${FILES}/${id}-gemini-strict.txt`, 'Gemini, stricter')}, {a(`${FILES}/${id}-gemini-second-run.txt`, 'second run')}, {a(`${FILES}/${id}-gemini-check.txt`, 'check')}
                  </li>
                ))}
              </ul>
              <p>
                The limits: two plain runs and one stricter run per resume, and AI judges, not hiring managers. The Claude judge is from the company behind one of the tools, which is why Gemini judged its own resumes too. It agreed with the Claude judge in all 12 pairs. A judge&rsquo;s count depends on what it&rsquo;s compared with. Next to Gemini&rsquo;s cautious resumes, the Claude judge found 1.5 to 1.8 misleading lines in Claude&rsquo;s. Next to Gemini&rsquo;s plain ones, it found 0.6. So compare numbers within one table, not across tables. Cover Me is my product. It has no misleading lines in its column, and the Claude judge scored Gemini&rsquo;s writing above it, 3.9 against 3.4.
              </p>
            </>
          ),
        },
        {
          title: 'Is it safe to paste your resume into Gemini?',
          body: (
            <>
              <p>
                Everything above ran on Gemini&rsquo;s free plan. Your resume has your name, contact details and work history, so paste it into a temporary chat. Google&rsquo;s <a href="https://support.google.com/gemini/answer/13594961?hl=en" {...ext}>Gemini Apps Privacy Hub</a> says &ldquo;Temporary chats are not used to train Google&rsquo;s AI models.&rdquo; It also says they&rsquo;re kept with your account for around two months, to respond to you and to protect Google, its users and the public. Google&rsquo;s <a href="https://blog.google/products-and-platforms/products/gemini/temporary-chats-privacy-controls/" {...ext}>announcement</a> says they don&rsquo;t appear in your recent chats and aren&rsquo;t used to personalize Gemini.
              </p>
            </>
          ),
        },
        {
          title: 'Is there an AI resume tool that doesn’t add skills you don’t have?',
          body: (
            <>
              <p>
                Cover Me, the extension I build, didn&rsquo;t add any in this test. The Claude judge found no misleading lines in its six resumes across 12 comparisons and preferred them to Gemini&rsquo;s every time. It checks each tailored resume against your original and removes any skill your original doesn&rsquo;t support. The judge did score Gemini&rsquo;s writing higher, 3.9 against 3.4.
              </p>
              <p>
                It also works from the job posting you have open, so there&rsquo;s no pasting: one click tailors your resume and shows an <Link href="/guides/what-is-an-ats-score">ATS score</Link>, and another writes the cover letter. For more tools tested the same way, see the <Link href="/guides/best-ai-for-resume-tailoring">test of eight AI resume tools</Link>. For Gemini&rsquo;s cover letters for three of the same applicants, see <Link href="/guides/ai-cover-letter-sounds-robotic">why your AI cover letter sounds robotic</Link>.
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
