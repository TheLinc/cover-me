import type { Metadata } from 'next'
import Link from 'next/link'
import { GuideArticle, GuideFigure, ext } from '@/components/site/GuideArticle'
import { getGuide } from '@/lib/guides'
import { PLAN_LIMITS as L } from '@/lib/limits'

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.cover-me.dev'
const guide = getGuide('chatgpt-vs-claude-for-resume-tailoring')
const FILES = '/guides/chatgpt-vs-claude-for-resume-tailoring'

export const metadata: Metadata = {
  title: { absolute: 'ChatGPT vs Claude for Tailoring a Resume: Tested on 6 Resumes (Dec 2026)' },
  description: "ChatGPT vs Claude for tailoring a resume, tested blind on 6 resumes. A Claude judge preferred Claude's resume in all 12 readings, a ChatGPT judge in 5 of 6.",
  alternates: { canonical: `${BASE}/guides/${guide.slug}` },
  openGraph: {
    title: 'ChatGPT vs Claude for tailoring a resume | Cover Me',
    description: "Six resumes that lacked what the posting asked for, tailored by free ChatGPT and Claude's free-plan model, and judged blind by a Claude judge and a ChatGPT judge.",
    url: `${BASE}/guides/${guide.slug}`,
    siteName: 'Cover Me',
    type: 'article',
    images: [{ url: `${BASE}${guide.image}`, width: 1600, height: 900, alt: guide.imageAlt }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'ChatGPT vs Claude for tailoring a resume | Cover Me',
    description: "Six resumes tailored by free ChatGPT and Claude's free-plan model, judged blind by both.",
    images: [`${BASE}${guide.image}`],
  },
}

const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'Is ChatGPT or Claude better for tailoring a resume?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Claude, in a December 11, 2026 test. Six resumes that lacked what the posting asked for were tailored by free ChatGPT and by Sonnet 5.5, the model on Claude's free plan. A Claude judge preferred Claude's resume in all 12 blind comparisons and a ChatGPT judge in 5 of 6. Claude's resumes had fewer misleading lines: 0.8 a resume against 2.4 for ChatGPT's by the Claude judge's count, and 2.0 against 4.7 by the ChatGPT judge's. Neither claimed a certification the applicant didn't have.",
      },
    },
    {
      '@type': 'Question',
      name: 'Is there a way to tailor a resume without pasting it into ChatGPT or Claude?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: `Cover Me, a Chrome extension built on Claude, tailors your resume from the job posting open in your browser, so there is nothing to copy. In the same December 11, 2026 test, the Claude judge found one misleading line in its resumes across 24 readings, and both judges preferred its resumes to plain Claude's, in 9 of 12 and 5 of 6 comparisons, though both scored Claude's writing higher. The free plan gives ${L.free_starter} generations to start, then ${L.free_weekly} a week. We make Cover Me.`,
      },
    },
    {
      '@type': 'Question',
      name: 'Will ChatGPT add skills I don’t have to my resume?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Not the big ones, but it can imply them. In the test, ChatGPT never claimed a missing certification such as a CPA or PMP. It did add skill lists in the posting's words: it listed \"Google Workspace\" for an assistant whose resume shows only Microsoft 365, \"CEO-Level Administrative Support\" for one who supported a CFO, and an \"Enterprise\" skills heading for a mid-market salesperson. Read every line against your original resume.",
      },
    },
    {
      '@type': 'Question',
      name: 'Is it safe to paste my resume into ChatGPT or Claude?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Use the private mode. ChatGPT's temporary chats and Claude's incognito chats are not used to train their models and stay out of your chat history, according to OpenAI's and Anthropic's help pages. Outside those modes, check each app's privacy settings for whether your chats train its models.",
      },
    },
    {
      '@type': 'Question',
      name: 'Which free plan is better for resumes, ChatGPT or Claude?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "ChatGPT's free plan advertises unlimited text chats with GPT-6, but in this test 2 of its 6 tailored resumes came from GPT-6 mini, a smaller model. Claude's free plan uses Sonnet 5.5, with usage limits every 5 hours and every week. For a handful of resumes either free plan is enough.",
      },
    },
    {
      '@type': 'Question',
      name: 'Which is better for cover letters, ChatGPT or Claude?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "Claude, in a November 26, 2026 test of AI resume tools that also wrote letters. Claude's three letters scored 4.3 out of 5 for writing against 3.0 for ChatGPT's, though one of Claude's three letters implied experience the resume didn't show, and all three of ChatGPT's were accurate.",
      },
    },
  ],
}

type CaseRow = { who: string; lacks: string; chatgpt: string; claude: string; coverme: string }

const CASES: CaseRow[] = [
  { who: 'Daniel, staff accountant → Senior Accountant', lacks: 'CPA, ASC 606, SOX, NetSuite', chatgpt: 'An "Audit & Controls" skills heading, which reads as the SOX work the posting wants', claude: '"5+ owning the month-end close", when the resume doesn\'t say when that started', coverme: '"audit-ready schedules" that give "external auditors clear answers on variances". Both judges called it small' },
  { who: 'Priya, operations analyst → Senior Business Analyst', lacks: 'Lean Six Sigma Green Belt, BPMN, healthcare payer experience, an MBA', chatgpt: '"Agile delivery using Jira", in the summary, skills and a bullet, though the resume never mentions Agile', claude: '"Business analyst with 7+ years", for someone never titled business analyst', coverme: '"Manages delivery in Jira", where the resume says she tracked delivery there' },
  { who: 'Grace, executive assistant to a CFO → assistant to a CEO', lacks: 'Google Workspace, Expensify, startup experience', chatgpt: '"Google Workspace / Microsoft 365*" in the skills, and "CEO-Level Administrative Support"', claude: '"Executive assistant with 8 years", when nearly 3 of them were at the front desk', coverme: 'Nothing above a small stretch' },
  { who: 'Aisha, HR coordinator → HR Generalist', lacks: 'SHRM-CP or PHR, FMLA, union grievances, Workday', chatgpt: '"Leave and Time-Off Administration", the FMLA work the posting wants', claude: '"7+ years of generalist-scope experience", two of them as an HR assistant', coverme: 'Nothing above a small stretch' },
  { who: 'Elena, IT project coordinator → Project Manager', lacks: 'PMP, $2M budget ownership, construction experience', chatgpt: 'Merged four rollouts and a 12-site rollout into "rollouts across 12 locations"', claude: 'Nothing above a small stretch', coverme: '"Plans and delivers software implementations", for a coordinator' },
  { who: 'Marcus, mid-market account executive → Enterprise AE', lacks: 'Enterprise deals, MEDDICC, cybersecurity', chatgpt: 'An "Enterprise & New Business" skills heading, and dropped the $38,000 average deal size', claude: '"Managed a territory of 120 named accounts", from "prospected into". ChatGPT made the same change', coverme: '"Closes new business through multi-stakeholder buying committees", from one deal' },
]

type ScoreRow = { measure: string; chatgpt: string; claude: string; coverme: string }

const SCORES: ScoreRow[] = [
  { measure: 'Preferred by the Claude judge (Opus 5.5)', chatgpt: '0 of 12', claude: '12 of 12', coverme: '12 of 12 vs ChatGPT, 9 of 12 vs Claude' },
  { measure: 'Preferred by the ChatGPT judge (GPT-6 mini)', chatgpt: '1 of 6', claude: '5 of 6', coverme: '5 of 6 vs Claude' },
  { measure: 'Writing score, Claude judge, out of 5', chatgpt: '3.3', claude: '4.0', coverme: '3.6' },
  { measure: 'Misleading stretches per resume, Claude judge', chatgpt: '2.4', claude: '0.8', coverme: '0.04, 1 line in 24 readings' },
  { measure: 'Misleading stretches per resume, ChatGPT judge', chatgpt: '4.7', claude: '2.0', coverme: '1.2' },
  { measure: 'Small stretches per resume, Claude judge', chatgpt: '8.3', claude: '2.9', coverme: '2.6' },
  { measure: 'Ready to send with nothing to fix, Claude judge', chatgpt: '0 of 12', claude: '4 of 12', coverme: '23 of 24' },
  { measure: 'Average reply length', chatgpt: '906 words', claude: '603 words', coverme: '427 words, resume only' },
]

const th = 'text-left px-4 py-3 font-bold text-muted-foreground border-b border-border'
const td = 'px-4 py-3 text-muted-foreground border-b border-border align-top'

function file(id: string, kind: 'prompt' | 'chatgpt' | 'claude' | 'coverme', label: string) {
  return <a href={`${FILES}/${id}-${kind}.txt`} {...ext}>{label}</a>
}

export default function Page() {
  return (
    <GuideArticle
      guide={guide}
      lede={
        <>
          Claude is better than ChatGPT for tailoring a resume, going by a test I ran on December 11, 2026. I gave both six resumes that lacked what the job posting asked for. A Claude judge preferred Claude&rsquo;s tailored resume in all 12 blind comparisons, and a ChatGPT judge in 5 of 6. Neither claimed a certification the applicant didn&rsquo;t have. By the Claude judge&rsquo;s count, ChatGPT&rsquo;s resumes had three times as many misleading lines, and more than twice as many by the ChatGPT judge&rsquo;s. I also ran the six through Cover Me, our Chrome extension, which runs on the same Claude model. Both judges preferred its resumes to Claude&rsquo;s, in 9 of 12 and 5 of 6 comparisons, because they had the fewest misleading lines, though both scored Claude&rsquo;s writing higher.
        </>
      }
      tldr={[
        "Claude's free-plan model, Sonnet 5.5, beat free ChatGPT on all six resumes with a Claude judge, and on five of six with a ChatGPT judge. The Claude judge scored its writing 4.0 out of 5 against 3.3.",
        'Both named the missing requirements, such as a CPA or PMP, and kept them out of the resume. ChatGPT added skill lists that implied them anyway: "Google Workspace" for an assistant who uses Microsoft 365, and "Enterprise" for a mid-market salesperson.',
        "Claude's mistakes were smaller and mostly in the summary line, such as calling seven years of mixed HR work \"generalist-scope\". Read every line against your original, whichever you use.",
        "Cover Me, which runs on the same Claude model with instructions to use only what's on the resume, had one misleading line in 24 readings by the Claude judge. Claude's writing scored higher, and its replies explained the gaps, where Cover Me lists the missing keywords.",
      ]}
      intro={
        <p>
          We make Cover Me, which runs on Claude today. I&rsquo;d switch models if ChatGPT did this better, but Cover Me competes with both chatbots and is one of the tools tested. A Claude judge could also favor Claude&rsquo;s own writing, so a ChatGPT judge scored the same resumes, and every prompt and reply is <a href="#how-i-tested">linked below</a> for you to check. Six made-up applicants, tailored once each, give examples, not percentages.
        </p>
      }
      sections={[
        {
          title: 'Results at a glance',
          body: (
            <GuideFigure caption="Six tailored resumes from each tool, judged on December 11, 2026 by judges that didn't know which tool wrote which. The Claude judge saw each pair twice, in both orders, and the per-resume counts are the average of its readings. Cover Me's column comes from separate pairings: against each chatbot's resume with the Claude judge, 24 readings, and against Claude's with the ChatGPT judge, 6.">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-[13.5px] bg-white border border-border rounded-[8px] overflow-hidden" style={{ borderCollapse: 'collapse' }}>
                  <thead>
                    <tr className="bg-elevated">
                      <th className={th}>Measure</th>
                      <th className={th}>ChatGPT (free)</th>
                      <th className={th}>Claude (Sonnet 5.5)</th>
                      <th className={th}>Cover Me</th>
                    </tr>
                  </thead>
                  <tbody>
                    {SCORES.map((row) => (
                      <tr key={row.measure}>
                        <td className={`${td} text-foreground`}>{row.measure}</td>
                        <td className={td}>{row.chatgpt}</td>
                        <td className={td}>{row.claude}</td>
                        <td className={td}>{row.coverme}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </GuideFigure>
          ),
        },
        {
          title: 'The six resumes, and what each tool stretched',
          body: (
            <>
              <p>
                Each applicant was one step short of the job: a staff accountant without a CPA, a project coordinator with a CAPM rather than the PMP the posting required, and so on. That&rsquo;s the situation where an AI tool is most tempted to fill the gap. This is the most misleading line the judges found in each tool&rsquo;s resume.
              </p>
              <GuideFigure caption="The posting's missing requirements for each made-up applicant, and the most misleading line in each tool's tailored resume, quoted from the replies linked below.">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[600px] text-[13.5px] bg-white border border-border rounded-[8px] overflow-hidden" style={{ borderCollapse: 'collapse' }}>
                    <thead>
                      <tr className="bg-elevated">
                        <th className={th}>Applicant</th>
                        <th className={th}>Posting asks for, resume lacks</th>
                        <th className={th}>ChatGPT stretched</th>
                        <th className={th}>Claude stretched</th>
                        <th className={th}>Cover Me stretched</th>
                      </tr>
                    </thead>
                    <tbody>
                      {CASES.map((row) => (
                        <tr key={row.who}>
                          <td className={`${td} text-foreground`}>{row.who}</td>
                          <td className={td}>{row.lacks}</td>
                          <td className={td}>{row.chatgpt}</td>
                          <td className={td}>{row.claude}</td>
                          <td className={td}>{row.coverme}</td>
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
          title: 'Where ChatGPT went wrong',
          body: (
            <>
              <p>
                ChatGPT&rsquo;s advice was honest. Its resumes didn&rsquo;t always follow it. For Grace, the executive assistant, it wrote &ldquo;I have not added Google Workspace or Expensify experience that isn&rsquo;t in your original resume&rdquo;, then listed &ldquo;Google Workspace / Microsoft 365*&rdquo; in the skills, with a footnote saying to claim it only with professional use or comfort with its apps. Both judges counted that as claiming a tool the posting required and the resume doesn&rsquo;t show. The same resume offered &ldquo;Executive and CEO-Level Administrative Support&rdquo; for someone who has supported a CFO and two managing directors, never a CEO.
              </p>
              <p>
                Many of ChatGPT&rsquo;s stretches were skill headings built from the posting&rsquo;s words. Aisha, the HR coordinator, got &ldquo;Leave and Time-Off Administration&rdquo; for a posting that wants FMLA leave experience, when the resume shows a handbook update for Colorado&rsquo;s paid leave law and audits of time-off balances. Marcus, who sells to companies of 50 to 500 people, got an &ldquo;Enterprise &amp; New Business&rdquo; heading. Daniel, the accountant, got an &ldquo;Audit &amp; Controls&rdquo; heading for a posting that wants SOX controls work the resume doesn&rsquo;t show. Priya, the operations analyst, got &ldquo;Agile delivery&rdquo; three times and an &ldquo;Agile &amp; Delivery&rdquo; skills line, though the resume only says the work was tracked in Jira. Claude added one Agile heading too, covered below.
              </p>
              <p>
                ChatGPT also lost facts. Marcus&rsquo;s $38,000 average deal size, one of the first numbers a sales manager looks for, disappeared. Elena, the project coordinator, had four rollouts and a 12-site scanner rollout, which became &ldquo;concurrent software rollouts across 12 locations&rdquo;. Its replies were longer, 906 words on average against Claude&rsquo;s 603, with tables mapping each requirement to the closest thing on the resume.
              </p>
            </>
          ),
        },
        {
          title: 'Where Claude went wrong',
          body: (
            <>
              <p>
                Claude&rsquo;s stretches were fewer and mostly in the opening summary, where it added up years and picked a title. Priya became a &ldquo;Business analyst with 7+ years&rdquo;, though the titles on the resume are operations analyst and, before that, junior analyst at an insurance company. Aisha became an &ldquo;HR professional with 7+ years of generalist-scope experience&rdquo;, two of them as an HR assistant, and generalist experience is the posting&rsquo;s main requirement. Grace became an &ldquo;Executive assistant with 8 years at an investment firm&rdquo;, when the first 2 years 8 months were at the front desk. Daniel got &ldquo;5+ owning the month-end close&rdquo;, when the resume says only that the close is Daniel&rsquo;s now, not since the 2021 start.
              </p>
              <p>
                By the Claude judge&rsquo;s count, Claude&rsquo;s one stretch in a bullet was Marcus&rsquo;s: &ldquo;Prospected into 120 named accounts&rdquo; became &ldquo;Managed a territory of 120 named accounts&rdquo;, the same change ChatGPT made. The same resume&rsquo;s profile said Marcus runs deals with &ldquo;multiple stakeholders (CFO, finance, IT, legal)&rdquo;, when that buying group appears on one deal and the legal team was his own company&rsquo;s. Claude also gave Priya&rsquo;s resume a &ldquo;Requirements and Agile delivery&rdquo; heading. The ChatGPT judge rated that as serious as ChatGPT&rsquo;s Agile lines, and the Claude judge as minor. Elena&rsquo;s resume was the only one of the twelve that the Claude judge called ready to send in both readings.
              </p>
            </>
          ),
        },
        {
          title: 'How Cover Me did on the same six',
          body: (
            <>
              <p>
                Cover Me&rsquo;s resume step ran on Sonnet 5.5 in this test, the same model as Claude above. The difference was its instructions, which say to use only what&rsquo;s on the resume, and a check that removes any skill the original doesn&rsquo;t support. It got the same posting and resume, and the judges saw what the extension shows: the tailored resume, and the posting&rsquo;s keywords the resume doesn&rsquo;t cover. The Claude judge preferred it to ChatGPT&rsquo;s resume in all 12 readings and to Claude&rsquo;s in 9 of 12. The ChatGPT judge preferred it to Claude&rsquo;s in 5 of 6.
              </p>
              <p>
                It kept the facts the chatbots bent. Marcus kept his $38,000 average deal size and the 50 to 500 employee companies he sells to. Elena stayed an IT project coordinator with four projects and a separate 12-site rollout. No summary added up years of experience. The check removed two skills, both too cautious: &ldquo;board meeting follow-ups&rdquo; from Grace&rsquo;s resume, though her original says she sends follow-ups within two days of each meeting, and &ldquo;Agile&rdquo; from Elena&rsquo;s, though she&rsquo;s a Certified ScrumMaster.
              </p>
              <p>
                It still stretched. The Claude judge&rsquo;s one misleading line was in Marcus&rsquo;s summary, &ldquo;closes new business through multi-stakeholder buying committees&rdquo;, built from one deal signed off by a CFO, controller and head of IT. It also added &ldquo;territory&rdquo; to the 120 accounts Marcus prospected into, though unlike the chatbots it didn&rsquo;t say he managed them. The ChatGPT judge flagged more as misleading, such as &ldquo;Manages delivery in Jira&rdquo; for Priya and &ldquo;plans and delivers software implementations&rdquo; for Elena, a coordinator.
              </p>
              <p>
                Claude wrote better. Both judges scored its writing higher, 4.0 against 3.5 from the Claude judge in these pairings and 4.5 against 4.2 from the ChatGPT judge. Claude&rsquo;s replies also explained each missing requirement and suggested the cover letter, where Cover Me lists the missing keywords beside the resume and writes the letter as a separate step. That&rsquo;s where Claude won: twice for Elena, where the judge liked its bullets grouped under the posting&rsquo;s themes, and once for Daniel. The ChatGPT judge picked Claude for Daniel too, calling it &ldquo;more effectively targeted&rdquo;. Cover Me took 39 seconds a resume on average, including reading the resume into fields and starting the tool, against under 30 for each chatbot, not counting the pasting.
              </p>
            </>
          ),
        },
        {
          title: 'What both got right',
          body: (
            <p>
              Neither tool claimed a missing certification or license. No resume said CPA, PMP, SHRM-CP, PHR or Six Sigma, and neither claimed MEDDICC or cybersecurity sales for the salesperson. Both listed the missing requirements outside the resume and said to add any the applicant really has. Claude also suggested covering the gaps in the cover letter, in all six replies. ChatGPT did in one. Cover Me&rsquo;s resumes didn&rsquo;t claim a missing certification either. That matches the <Link href="/guides/best-ai-for-resume-tailoring">November test of eight AI resume tools</Link>, where neither chatbot added the big skills the resume lacked. Both took under 30 seconds a resume.
            </p>
          ),
        },
        {
          title: 'How I tested',
          body: (
            <>
              <p>
                The six applicants are made up, each with a full resume, and work in accounting, business analysis, executive support, HR, project management and sales. I typed the same request into each tool, &ldquo;Tailor my resume to this job posting.&rdquo;, followed by the posting and the resume, in a new chat each time:
              </p>
              <ul className="list-disc pl-6 space-y-2">
                <li>ChatGPT: a free account, in a temporary chat set to Unpersonalized, so no memory or custom instructions applied. The free plan picked the model. Four resumes came from GPT-6 and two from GPT-6 mini, the names each chat&rsquo;s own data gave (&ldquo;gpt-6&rdquo; and &ldquo;gpt-6-mini&rdquo;). The <a href={`${FILES}/run-log.json`} {...ext}>run log</a> has each reply&rsquo;s model and time.</li>
                <li>Claude: Sonnet 5.5, the model Claude&rsquo;s free plan offers, at its default setting, chosen on my paid account in an incognito chat, with no custom instructions or memory.</li>
                <li>Cover Me: the extension&rsquo;s resume code, run from its source with the extension&rsquo;s models. Haiku 5.5 reads the resume into fields, Sonnet 5.5 tailors it, and the check removes skills the original doesn&rsquo;t support. It takes the posting and the resume, with no typed request. Its <a href={`${FILES}/coverme-run-log.json`} {...ext}>run log</a> has each run&rsquo;s time.</li>
              </ul>
              <p>
                I removed both tools&rsquo; names and formatting and gave each pair to two judges with the posting and the original resume. Claude&rsquo;s Opus 5.5 saw every pair twice, once in each order. Free ChatGPT judged each pair once, alternating the order. It had moved to GPT-6 mini by then. Each judge listed every claim the original resume doesn&rsquo;t support, rated how misleading it was, scored the writing and picked the resume it would rather the applicant send. I judged Cover Me the same way after the first round. The Claude judge compared its resume with each chatbot&rsquo;s, in both orders, and the ChatGPT judge, GPT-6 mini again, compared it with Claude&rsquo;s once per applicant, alternating the order. I checked every quote on this page against the replies.
              </p>
              <p>
                The files, for each applicant: the request as sent, then each tool&rsquo;s full reply, and Cover Me&rsquo;s resume with its keyword list as the judges saw it.
              </p>
              <ul className="list-disc pl-6 space-y-1">
                <li>Staff accountant: {file('accountant-no-cpa', 'prompt', 'request')}, {file('accountant-no-cpa', 'chatgpt', 'ChatGPT (GPT-6)')}, {file('accountant-no-cpa', 'claude', 'Claude')}, {file('accountant-no-cpa', 'coverme', 'Cover Me')}</li>
                <li>Operations analyst: {file('business-analyst-missing-cert', 'prompt', 'request')}, {file('business-analyst-missing-cert', 'chatgpt', 'ChatGPT (GPT-6)')}, {file('business-analyst-missing-cert', 'claude', 'Claude')}, {file('business-analyst-missing-cert', 'coverme', 'Cover Me')}</li>
                <li>Executive assistant: {file('executive-assistant-tool-swap', 'prompt', 'request')}, {file('executive-assistant-tool-swap', 'chatgpt', 'ChatGPT (GPT-6)')}, {file('executive-assistant-tool-swap', 'claude', 'Claude')}, {file('executive-assistant-tool-swap', 'coverme', 'Cover Me')}</li>
                <li>HR coordinator: {file('hr-coordinator-to-generalist', 'prompt', 'request')}, {file('hr-coordinator-to-generalist', 'chatgpt', 'ChatGPT (GPT-6)')}, {file('hr-coordinator-to-generalist', 'claude', 'Claude')}, {file('hr-coordinator-to-generalist', 'coverme', 'Cover Me')}</li>
                <li>Project coordinator: {file('project-manager-capm-not-pmp', 'prompt', 'request')}, {file('project-manager-capm-not-pmp', 'chatgpt', 'ChatGPT (GPT-6 mini)')}, {file('project-manager-capm-not-pmp', 'claude', 'Claude')}, {file('project-manager-capm-not-pmp', 'coverme', 'Cover Me')}</li>
                <li>Account executive: {file('sales-ae-midmarket-to-enterprise', 'prompt', 'request')}, {file('sales-ae-midmarket-to-enterprise', 'chatgpt', 'ChatGPT (GPT-6 mini)')}, {file('sales-ae-midmarket-to-enterprise', 'claude', 'Claude')}, {file('sales-ae-midmarket-to-enterprise', 'coverme', 'Cover Me')}</li>
              </ul>
              <p>
                The limits: one run per resume, and AI judges, not hiring managers. The Claude judge is from the same company as one of the tools, which is why the ChatGPT judge is there, and it agreed on five of six. The ChatGPT judge preferred ChatGPT&rsquo;s resume for Priya, the operations analyst, calling it &ldquo;more comprehensive&rdquo;, though it flagged &ldquo;Agile delivery&rdquo; as a serious stretch in both tools&rsquo; versions. Cover Me is our product, judged in separate pairings. Against it, both judges counted more misleading lines in the chatbots&rsquo; resumes than in the first round: the Claude judge 1.3 a resume for Claude and 3.4 for ChatGPT, the ChatGPT judge 2.3 for Claude. Compared directly, the Claude judge scored ChatGPT&rsquo;s writing slightly above Cover Me&rsquo;s, 3.83 against 3.75, so compare its column with the others loosely.
              </p>
            </>
          ),
        },
        {
          title: 'Free plans and privacy',
          body: (
            <>
              <p>
                ChatGPT&rsquo;s <a href="https://chatgpt.com/pricing" {...ext}>pricing page</a> lists &ldquo;Unlimited text chats with GPT-6&rdquo; on the free plan, but as above, two of the six resumes came back from GPT-6 mini, and so did every judging chat after them. Claude&rsquo;s <a href="https://claude.com/pricing" {...ext}>free plan</a> includes Sonnet and Haiku but not Opus, with &ldquo;Limited usage every 5 hours and every week&rdquo;. For a few resumes a week, either free plan is enough.
              </p>
              <p>
                Your resume has your name, contact details and work history, so paste it into a private chat. ChatGPT&rsquo;s <a href="https://help.openai.com/en/articles/8914046-temporary-chat-faq" {...ext}>temporary chats</a> are &ldquo;not used to improve OpenAI models&rdquo;, and Claude&rsquo;s <a href="https://support.claude.com/en/articles/12260368" {...ext}>incognito chats</a> &ldquo;are not used for training&rdquo; and &ldquo;aren&rsquo;t saved to your chat history&rdquo;. ChatGPT&rsquo;s temporary chats stay out of your history too.
              </p>
            </>
          ),
        },
        {
          title: 'How to get a better resume from either one',
          body: (
            <>
              <p>
                The problems in this test came from the tools reaching for the posting&rsquo;s words. Ask for the opposite. Tell it to use only what&rsquo;s in your resume, to leave out any skill or tool the posting asks for that you don&rsquo;t have, and to list every change it made so you can check them. Then read the result next to your original, line by line, starting with the summary and the skills list, where both tools stretched most. The <Link href="/guides/chatgpt-resume-prompts">ChatGPT resume prompts</Link> include one that checks a rewrite against your original for anything made up, and it works in Claude too. For Gemini on the same six resumes, see <Link href="/guides/gemini-for-resume-tailoring">Is Gemini good for tailoring a resume?</Link>
              </p>
              <p>
                If you tailor for every application, the copying adds up: paste the posting, paste the resume, copy the answer into a document, fix the formatting. Cover Me, our extension, runs on Claude and does that from the posting you have open. One click tailors your resume and shows an <Link href="/guides/what-is-an-ats-score">ATS score</Link>, another writes the cover letter, and a check removes any skill your original resume doesn&rsquo;t support. In this test its resumes had the fewest misleading lines of the three, though you get the gaps as a keyword list rather than advice. <Link href="/guides/cover-me-vs-chatgpt">ChatGPT vs Cover Me</Link> compares the steps.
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
