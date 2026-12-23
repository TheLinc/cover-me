import type { Metadata } from 'next'
import Link from 'next/link'
import { GuideArticle, GuideFigure } from '@/components/site/GuideArticle'
import { getGuide } from '@/lib/guides'
import { PLAN_LIMITS as L } from '@/lib/limits'
import { cn } from '@/lib/utils'

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.cover-me.dev'
const guide = getGuide('master-resume')
const FILES = '/guides/master-resume'

const SOCIAL_DESCRIPTION = 'One file with every role, bullet, skill and result you have, cut down for each job. What goes in it, how long it can be, and a tested run.'

export const metadata: Metadata = {
  title: 'Master Resume: What It Is and How to Build One',
  description: 'A master resume holds every role, bullet and skill you have, and you cut a copy for each job. What to put in it, how long it can be, and how to tailor it.',
  alternates: { canonical: `${BASE}/guides/${guide.slug}` },
  openGraph: {
    title: 'Master Resume: What It Is and How to Build One | Cover Me',
    description: SOCIAL_DESCRIPTION,
    url: `${BASE}/guides/${guide.slug}`,
    siteName: 'Cover Me',
    type: 'article',
    images: [{ url: `${BASE}${guide.image}`, width: 1600, height: 900, alt: 'A made-up master resume role with 14 bullets cut to the 6 that fit a sample Marketing Manager posting' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Master Resume: What It Is and How to Build One | Cover Me',
    description: SOCIAL_DESCRIPTION,
    images: [`${BASE}${guide.image}`],
  },
}

const BRIGHTLINE: { bullet: string; kept: boolean }[] = [
  { bullet: 'Led campaign strategy across email and social, growing qualified leads 38% in one year', kept: true },
  { bullet: 'Managed a $1.2M paid media budget across four channels and cut cost per lead 22%', kept: true },
  { bullet: 'Grew organic traffic 64% with an SEO plan for the blog and product pages', kept: true },
  { bullet: 'Ran A/B tests on landing pages that lifted sign-up conversion from 3.1% to 4.4%', kept: true },
  { bullet: 'Hired and managed a team of 3: two campaign marketers and a designer', kept: true },
  { bullet: 'Launched a webinar series that drew 2,300 registrants and sourced 180 sales opportunities in its first year', kept: false },
  { bullet: 'Rebuilt lead scoring in Salesforce with the sales team, cutting time from lead to first call from 5 days to 2', kept: true },
  { bullet: 'Wrote the copy for the 2024 website relaunch: 40 pages across product, pricing and customer stories', kept: false },
  { bullet: 'Ran the booth and follow-up emails for three trade shows a year, bringing in about 600 leads a year', kept: false },
  { bullet: 'Produced 24 customer case studies with product marketing', kept: false },
  { bullet: 'Planned the annual customer conference for 350 attendees, from venue to agenda', kept: false },
  { bullet: 'Chose and rolled out a new event registration tool for the company', kept: false },
  { bullet: 'Edited the monthly internal employee newsletter', kept: false },
  { bullet: 'Presented quarterly marketing results to the executive team', kept: false },
]

const TAILORED = [
  'Led campaign strategy across email and social, growing qualified leads 38% in one year',
  'Managed a $1.2M paid media budget across four channels, cutting cost per lead 22%',
  'Grew organic traffic 64% with an SEO plan covering the blog and product pages',
  'Rebuilt lead scoring in Salesforce with the sales team, shortening the handoff from lead to first call from 5 days to 2',
  'Ran A/B tests on landing pages that lifted sign-up conversion from 3.1% to 4.4%',
  'Hired and led a team of 3: two campaign marketers and a designer',
]

const COMPARE = [
  ['What it holds', 'Every job, bullet, project, certification and skill', 'The bullets and skills one posting asks for'],
  ['Length', 'No limit', 'Usually one or two pages'],
  ['Who reads it', 'Only you', 'Recruiters and application systems'],
  ['When it changes', 'Whenever you finish a project or get a result', 'A new copy for each application'],
]
const th = 'border-b border-line px-4 py-3 text-left font-bold max-sm:px-2.5'
const td = 'border-b border-line px-4 py-3 align-top max-sm:px-2.5'

const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'What is a master resume?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'A master resume is one private file with every job, bullet, project, certification and skill you have, written out with the numbers. You never send it as it is. For each application you make a copy and cut it down to what that job asks for.',
      },
    },
    {
      '@type': 'Question',
      name: 'How long should a master resume be?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "A master resume can be as long as it needs to be. Nobody reads it but you, so it has no page limit. If you tailor it with a tool, check how much the tool reads: Cover Me reads the first 20,000 characters, about 4,000 words, and tells you when a resume is longer.",
      },
    },
    {
      '@type': 'Question',
      name: 'What is the difference between a master resume and a targeted resume?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'The master resume holds everything and stays with you. A targeted resume, also called a tailored resume, is a copy cut from it for one job: the bullets that job asks about, a skills list in its words, and usually one or two pages. You keep one master resume and make a new targeted resume for each application.',
      },
    },
    {
      '@type': 'Question',
      name: 'Is a master resume the same as a CV?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'No. A CV is a document you send. In the US and Canada, a CV is the long academic record used for research, teaching and medical jobs. In the UK and much of Europe, CV is the usual word for a resume. A master resume is never sent. It is the private file you cut a resume or a CV from.',
      },
    },
    {
      '@type': 'Question',
      name: 'Should I send my master resume to employers?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: "No. A recruiter skims a resume for what the posting asks for, and a long one buries it. Send a tailored copy cut from it instead, usually one or two pages.",
      },
    },
  ],
}

export default function Page() {
  return (
    <GuideArticle
      guide={guide}
      lede={
        <>
          A master resume is one private file with every job, bullet, project, certification and skill you have, written out with the numbers. You never send it. For each job you make a copy and cut it down to what that posting asks for. I built a made-up master resume and tailored it to a sample posting with Cover Me: the newest role went from 14 bullets to 6.
        </>
      }
      tldr={[
        'Put in every role, every bullet you have ever written for it, projects, certifications and every skill, with the numbers.',
        'It has no page limit. Cover Me reads the first 20,000 characters, about 4,000 words.',
        "Upload it to Cover Me and turn on \"Cut what doesn't fit this job\" so each tailored copy keeps only what that job needs.",
      ]}
      intro={
        <p>
          We make Cover Me, a Chrome extension that tailors resumes to job postings, so weigh what I say about it with that in mind. The person, companies and posting below are made up. You can read the{' '}
          <a href={`${FILES}/sample-master-resume.txt`}>sample master resume</a> and the <a href={`${FILES}/sample-posting.txt`}>sample posting</a>.
        </p>
      }
      sections={[
        {
          title: 'What is a master resume?',
          body: (
            <>
              <p>
                A master resume is one private file with every job, bullet, project, certification and skill you have, written out with the numbers. A normal resume has to fit one or two pages, so you&rsquo;ve probably cut bullets over the years that would matter for some other job. The master resume keeps all of them.
              </p>
              <p>
                Each application then gets a targeted resume, also called a tailored resume: a copy of the master with the bullets that job asks about, the skills in the posting&rsquo;s words, and the rest taken out. Starting from the master means you only ever delete. You don&rsquo;t have to remember, at 11pm before a deadline, what you did in 2019. That pays off most when you apply to a lot of jobs at once, as many people do <Link href="/guides/best-tools-for-job-seekers-after-a-layoff">after a layoff</Link>.
              </p>
              <GuideFigure caption="A master resume compared with the targeted resume you cut from it for each job.">
                <div className="overflow-x-auto">
                  <table className="w-full overflow-hidden rounded-[8px] border border-line bg-white text-[14px] max-sm:text-[13px]" style={{ borderCollapse: 'collapse' }}>
                    <thead>
                      <tr className="bg-paper">
                        <th className={th} />
                        <th className={th}>Master resume</th>
                        <th className={th}>Targeted resume</th>
                      </tr>
                    </thead>
                    <tbody>
                      {COMPARE.map(([row, master, targeted], i) => (
                        <tr key={row} className={i % 2 === 0 ? 'bg-surface' : 'bg-paper'}>
                          <td className={cn(td, 'font-medium text-foreground')}>{row}</td>
                          <td className={cn(td, 'text-muted-foreground')}>{master}</td>
                          <td className={cn(td, 'text-muted-foreground')}>{targeted}</td>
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
          title: 'What should you put in a master resume?',
          body: (
            <>
              <p>
                Everything you could truthfully put on any resume. When in doubt, put it in, since cutting a line later takes a second.
              </p>
              <ul>
                <li>Every job, with its title, employer, location and dates. Keep your real titles. Tailoring changes the bullets, not the job history.</li>
                <li>Every bullet you&rsquo;ve written for each job, including the ones you cut from past resumes. Ten or fifteen bullets for a recent role is fine.</li>
                <li>Projects, volunteer work and freelance work, each with its own bullets.</li>
                <li>Certifications and licenses, with the year, and your education.</li>
                <li>Every skill and tool you&rsquo;ve used for real work, in one list.</li>
              </ul>
              <p>
                Write the numbers in now. &ldquo;Grew qualified leads 38% in one year&rdquo; is a different bullet from &ldquo;Ran email campaigns&rdquo;, and you&rsquo;ll never find the 38% again at the moment you need it. This matters more when you tailor with AI: Cover Me removes any skill or claim your resume doesn&rsquo;t support, so it can&rsquo;t add a result that isn&rsquo;t already written down. A thin master gives it little to choose from.
              </p>
              <p>
                No template needed. Any clean one-column resume works, such as the <Link href="/guides/ats-resume-template">free ATS resume template</Link> for Word. Keep adding to the same file.
              </p>
            </>
          ),
        },
        {
          title: 'How long can a master resume be?',
          body: (
            <>
              <p>
                A master resume can be as long as your experience needs. Nobody reads it but you, so the one-page rule doesn&rsquo;t apply.
              </p>
              <p>
                If a tool reads it, check its limit. Cover Me reads the first 20,000 characters of a resume, about 4,000 words. That&rsquo;s roughly eight pages of text. The sample resume in this guide, with 22 bullets, is about 2,600 characters. Past the limit, the Resume tab shows a note that only the first 20,000 characters are used, and whatever comes after is left out. If your file is that long, cut the oldest roles down first, so the end of the file, often skills and education, still gets read.
              </p>
            </>
          ),
        },
        {
          title: 'How should you format it so it uploads cleanly?',
          body: (
            <>
              <p>
                Keep it plain, since a master resume is a source file, not a design piece.
              </p>
              <ul>
                <li>One column. In a Word upload, Cover Me warns about two columns, tables and text boxes, because some application systems read them out of order.</li>
                <li>Each bullet in its own paragraph. In Word, press Enter between bullets, not Shift+Enter.</li>
                <li>No bullets inside text boxes or tables. In a Word upload, a bullet in a text box stays as written. If too many are, Cover Me asks you to move them into normal paragraphs and uses its own layout until you do.</li>
                <li>Word or PDF both work. Upload Word if you want the tailored copy to keep your own fonts and layout, as the <Link href="/guides/tailor-resume-in-word">Word tailoring guide</Link> shows.</li>
              </ul>
              <p>
                The <Link href="/guides/ats-friendly-resume-format">ATS format test</Link> has what happened when one resume in six layouts went into four real application systems.
              </p>
            </>
          ),
        },
        {
          title: 'How do you turn a master resume into a tailored one?',
          body: (
            <>
              <p>
                By hand: save a copy for the job, read the posting, and delete every bullet and skill it gives you no reason to keep. Then rewrite what&rsquo;s left in the posting&rsquo;s words. The <Link href="/guides/tailor-resume-to-job-description">tailoring guide</Link> covers that second step.
              </p>
              <p>In Cover Me, upload the master resume once on the Resume tab. Then, on each posting:</p>
              <ol>
                <li>Open the tailoring options and turn on &ldquo;Cut what doesn&rsquo;t fit this job&rdquo;. It&rsquo;s off by default, and with it off, tailoring keeps every bullet and every skill.</li>
                <li>Click Tailor Resume to Job.</li>
                <li>Check the missing keywords. If one names something you&rsquo;ve really done, click the line ending in &ldquo;Add it&rdquo; below the score, describe it and tailor again. Then add it to your master resume too.</li>
              </ol>
              <p>
                With the option on, Cover Me checks each bullet against the posting and cuts the ones that don&rsquo;t help with the job. It also cuts the skills list to about 15 to 18. There&rsquo;s no set number of bullets, so a role where everything fits keeps everything. A master resume with more than 36 bullets across your jobs would still be too long, so it&rsquo;s cut harder, most of all in the oldest roles. Cover Me keeps at most 6 bullets for your latest role, 4 for each of the next two and 3 for older roles, plus 3 for each project. In each role it keeps up to two bullets with measured results.
              </p>
              <p>
                &ldquo;Compact to one page&rdquo; cuts further, to 3 bullets per role and the 10 most relevant skills. It shows only for the Cover Me layout, not for your own Word design.
              </p>
            </>
          ),
        },
        {
          title: 'What did Cover Me keep from a 14-bullet role?',
          body: (
            <>
              <p>
                The sample master resume belongs to Alex Rivera, a marketing lead with two jobs: 14 bullets at Brightline, 8 at Juniper Labs, and 21 skills. I tailored it to a sample Marketing Manager, Demand Generation posting at a company called Northwind, with &ldquo;Cut what doesn&rsquo;t fit this job&rdquo; on, running Cover Me&rsquo;s own tailoring prompt and code through Claude Code on Claude Sonnet 5.5, the model Cover Me uses with a Claude key. Here is the Brightline role, as written in the master:
              </p>
              <GuideFigure caption="The Brightline role in the master resume. Six of the 14 bullets were kept for the Northwind posting. Run on November 30, 2026.">
                <ol className="!my-0 !pl-0 list-none space-y-2.5 text-[14.5px] leading-[1.5]">
                  {BRIGHTLINE.map(({ bullet, kept }) => (
                    <li key={bullet} className="flex gap-3">
                      <span className={cn('w-11 shrink-0 font-mono text-[11px] uppercase leading-[22px] tracking-[0.06em]', kept ? 'text-brand-strong' : 'text-subtle')}>
                        {kept ? 'Kept' : 'Cut'}
                      </span>
                      <span className={kept ? 'text-ink' : 'text-subtle line-through'}>{bullet}</span>
                    </li>
                  ))}
                </ol>
              </GuideFigure>
              <p>And here is the same role in the tailored copy, in the order Cover Me ranked it:</p>
              <GuideFigure caption="The tailored Brightline bullets. The lead scoring bullet moved up to fourth, and the posting asks for work with sales on lead scoring.">
                <ul className="!my-0 list-disc space-y-2.5 pl-5 text-[14.5px] leading-[1.5] text-ink marker:text-brand">
                  {TAILORED.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              </GuideFigure>
              <p>What else changed:</p>
              <ul>
                <li>Every kept Brightline bullet has a number in it. The webinars, trade shows, conference and case studies were cut. The posting doesn&rsquo;t mention events, and lists copywriting only as a plus.</li>
                <li>Juniper Labs went from 8 bullets to 4: the newsletter, paid search, LinkedIn and Google Analytics dashboard bullets.</li>
                <li>The skills list went from 21 to 16. Event planning, trade shows, Canva, Figma, video editing, Spanish and the rest were cut. Email marketing, social media, landing pages and cost per lead were added, each backed by a bullet.</li>
                <li>HubSpot stayed off. The posting asks for it, Alex&rsquo;s resume doesn&rsquo;t mention it, and Cover Me listed it as missing instead, along with lifecycle email, nurture programs and display advertising. The ATS match was 81.</li>
              </ul>
              <p>
                The cut bullets aren&rsquo;t wasted. For an events or content marketing posting, the conference, webinar and case study bullets are the ones that would stay.
              </p>
            </>
          ),
        },
      ]}
      faq={faqJsonLd}
      cta={{
        title: 'Upload your master resume once',
        body: `Cover Me cuts it down and tailors it to each posting you open. Free with your own API key, or ${L.free_starter} hosted generations to start, then ${L.free_weekly} a week.`,
      }}
    />
  )
}
