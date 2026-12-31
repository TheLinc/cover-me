import type { Metadata } from 'next'
import { GuideArticle, GuideFigure, ext } from '@/components/site/GuideArticle'
import { WorkSearchLog } from '@/components/site/WorkSearchLog'
import { getGuide, slugify } from '@/lib/guides'
import { PLAN_LIMITS as L } from '@/lib/limits'
import { BASE, ORG_ID, scriptJson } from '@/lib/structured-data'
import { asksFor, perWeek } from '@/lib/work-search-log'
import { STATES } from '@/lib/work-search-states'

const guide = getGuide('unemployment-work-search-log')
const URL = `${BASE}/guides/${guide.slug}`
const CHECKED = 'December 30, 2026'
const DESCRIPTION =
  'A free weekly work search log that shows what your state wants written down, and how many work searches each state requires. Checked December 30, 2026.'

export const metadata: Metadata = {
  title: { absolute: 'Free unemployment work search log and state requirements' },
  description: DESCRIPTION,
  alternates: { canonical: URL },
  openGraph: {
    title: `${guide.title} | Cover Me`,
    description: DESCRIPTION,
    url: URL,
    siteName: 'Cover Me',
    type: 'article',
    images: [{ url: `${BASE}${guide.image}`, width: 1600, height: 900, alt: guide.imageAlt }],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${guide.title} | Cover Me`,
    description: DESCRIPTION,
    images: [`${BASE}${guide.image}`],
  },
}

const logJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'Free unemployment work search log',
  url: `${URL}#log`,
  description: 'A free web tool for keeping a weekly unemployment work search log that shows the details your state asks for, saves in your browser, and prints or downloads as a spreadsheet.',
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Any',
  browserRequirements: 'Requires JavaScript',
  isAccessibleForFree: true,
  publisher: { '@id': ORG_ID },
  featureList: [
    'Shows the details your state asks for',
    'Lists what you still need to fill in',
    'Prints a week or saves it as a PDF',
    'Downloads a spreadsheet for Excel, Google Sheets or Numbers',
    'Free, no account, saved only in your browser',
  ],
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
}

const question = (name: string, text: string) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } })

const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    question(
      'How many work searches are required for unemployment in Texas?',
      "It depends on your county. Texas asks for 5 a week in 164 of its 254 counties, including the ones for Houston, Dallas, Fort Worth, San Antonio and Austin. The rest ask for 1 to 4, and your letter from the state gives your number. The state table here links to the county list and the state's log form.",
    ),
    question(
      'Is there a work search log template or PDF?',
      "Many states have their own blank form, often a PDF. The state table on this page links to the ones we found. The free log here is not a state form. You can fill it in, print a week, save it as a PDF or download a spreadsheet. Check what your state's own form asks for.",
    ),
    question(
      'Which states require 5 work searches a week?',
      'Eight states ask for 5 a week: Arkansas, Florida, Idaho, Kentucky, Louisiana, Nebraska, Oregon and Texas. Florida asks for 3 in counties with 75,000 people or fewer. Louisiana asks for 3 if you first filed before January 4, 2026. Texas sets the number by county. No federal rule requires 5 yet.',
    ),
    question(
      'How many jobs do I have to apply for each week to get unemployment?',
      'It depends on your state, and many states count activities other than applications. Many ask for 3. California asks for at least 1, Ohio for 2, Michigan and New York for at least 3, and Texas for 5 in most counties. Five states set no number. Your claim papers have the final word.',
    ),
    question(
      'Does this work search log report my job search to the state?',
      "No. The log keeps your notes in your own browser, and nothing is sent anywhere. You still report on your state's own site or form. The log shows the details your state asks for, so you have them ready when you report or if the state checks your record.",
    ),
    question(
      'What is a work search record, and how long should I keep it?',
      "It's your list of the jobs you applied for and the other steps you took each week. Some states want it when you claim, and others only if they ask. How long to keep it depends on the state. Indiana says 6 months, Ohio 18 months, and Connecticut and Montana 3 years. Your state's page gives its own rule.",
    ),
  ],
}

const EXAMPLES = [
  [
    ['Date', 'January 5, 2027'],
    ['What you did', 'Applied for a job'],
    ['Employer', 'Harbor & Pine'],
    ['Job title or type of work', 'Office manager'],
    ['How you did it', 'Online, on the company’s website'],
    ['Web address', 'harborpine.example'],
    ['Address', '48 Pine Street, Springfield'],
    ['Person you contacted', 'No name listed, sent to the hiring team'],
    ['Result', 'Application sent, no answer yet'],
    ['Proof you kept', 'Screenshot of the confirmation page and the confirmation email'],
    ['Notes', 'Job number HP-2041 from the posting'],
  ],
  [
    ['Date', 'January 7, 2027'],
    ['What you did', 'Went to a job fair'],
    ['Event, office or agency', 'County job fair'],
    ['Job title or type of work', 'Office and admin jobs'],
    ['How you did it', 'In person'],
    ['Address', 'County library, 200 Elm Street, Springfield'],
    ['Person you contacted', 'Dana Lee, recruiter at the Harbor & Pine table, 555-0142'],
    ['Result', 'Handed my resume to 3 employers'],
    ['Proof you kept', 'Photo of the event flyer and the business cards I got'],
    ['Notes', 'Some states count a job fair and some don’t, so check yours'],
  ],
]

const td = 'px-4 py-3 align-top text-muted-foreground sm:border-b sm:border-border max-sm:block max-sm:px-0 max-sm:py-0.5'
const table = 'w-full overflow-hidden rounded-[8px] border border-border bg-white text-[14px] leading-[1.5]'

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: scriptJson(logJsonLd) }} />
      <GuideArticle
        guide={guide}
        minutes={8}
        lede={
          <span className="[&_a]:text-brand-strong [&_a]:underline [&_a]:underline-offset-[3px]">
            Write down each job search in the <a href="#log">free log</a>, and <a href="#states">see how many work searches your state requires</a> each week. A federal proposal for 5 a week is <a href="#federal">not in effect</a>.
          </span>
        }
        tldr={
          <ul className="list-disc space-y-2 pl-5 text-[16px] leading-[1.65] text-ink marker:text-brand [&_a]:text-brand-strong [&_a]:underline [&_a]:underline-offset-[3px]">
            <li>Of the 50 states and DC, 38 ask for fewer than 5 work searches a week. Eight ask for 5, and five set no number.</li>
            <li>For each search, most states want the date, the employer, how you made contact, the job and the result.</li>
            <li>The log is free and needs no account. It saves in your browser, prints a week and downloads a spreadsheet. You still report to your state on its own site or form.</li>
            <li>The US Department of Labor proposed 5 a week for every state on November 10, 2026. Anyone can <a href="#comment">comment</a> until January 11, 2027.</li>
          </ul>
        }
        sections={[
          {
            title: 'Free weekly unemployment work search log',
            id: 'log',
            body: (
              <>
                <p>Choose your state, and the log shows the details it asks for and what you still need to fill in. Print a week, save it as a PDF from the print window, or download a spreadsheet that opens in Excel, Google Sheets or Numbers. It’s free, needs no account, saves only in your browser and files nothing with your state.</p>
                <WorkSearchLog />
                <p>Your state’s online claim may ask for more once you sign in, and we can’t see those pages. Save proof too, such as confirmation emails and screenshots. The log doesn’t save your Social Security number or claimant ID. If your state’s form has a space for one, the printout leaves a blank line to fill in by hand.</p>
              </>
            ),
          },
          {
            title: 'How many work searches are required for unemployment, by state?',
            id: 'states',
            body: (
              <>
                <p>Three work searches a week is the most common rule, used in 17 states. Eight states ask for 5, and six ask for 4. Nine states and DC ask for 2, and five ask for 1. The other five set no number. Many of these numbers are a minimum, and your claim papers have the final word.</p>
                <GuideFigure caption={`Work searches each week, from each state’s own pages, checked ${CHECKED}. Florida and Louisiana ask for 3 in some cases, and Texas sets its number by county. Tap a state to see its details.`}>
                  <table className={table} style={{ borderCollapse: 'collapse' }}>
                    <thead className="sr-only"><tr><th>Each week</th><th>States</th></tr></thead>
                    <tbody>
                      {[5, 4, 3, 2, 1, 0].map((n) => (
                        <tr key={n} className="border-b border-border last:border-b-0">
                          <th scope="row" className="w-[104px] px-4 py-3 text-left align-top font-semibold leading-[2] text-foreground max-sm:w-[88px] max-sm:px-3">{n ? `${n} a week` : 'No set number'}</th>
                          <td className="py-3 pr-4 align-top">
                            <ul className="!m-0 flex !list-none flex-wrap gap-x-4 !p-0">
                              {STATES.filter((s) => perWeek(s) === n).map((s) => (
                                <li key={s.name} className="!m-0"><a href={`#${slugify(s.name)}`} className="inline-block leading-[2] text-brand-strong underline underline-offset-[3px] hover:text-brand-deep max-sm:py-1">{s.name}</a></li>
                              ))}
                            </ul>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </GuideFigure>
                <p>Texas asks for 5 in 164 of its 254 counties, including Harris, Dallas, Tarrant, Bexar and Travis, the counties for Houston, Dallas, Fort Worth, San Antonio and Austin. The rest ask for 1 to 4, and the letter the state sends you gives your number.</p>
                <p><a href="https://www.cnbc.com/2026/12/17/cyberattacks-unemployment-benefits.html" {...ext}>CNBC reported</a> on December 17, 2026 that cyberattacks hit unemployment systems in at least 17 states, and some took their claim sites offline. If yours is down, check your state’s site for how to claim. Keep logging each search for when the state asks.</p>
                <p>The full table lists each state’s number, what to write down, and links to its own pages and forms. State facts come from each state’s own unemployment site, rules and forms, checked {CHECKED}. Facts on the proposal come from the rule itself in the Federal Register. States change their rules, so check yours. This is general information, not legal advice. We make Cover Me, a resume tool, and we take no side on the rule.</p>
                <GuideFigure caption={`Work searches each week for unemployment and the details to write down, from each state’s own site, rules or forms, checked ${CHECKED}. Your claim papers and your state’s site have the final word.`}>
                  <table className={`${table} max-sm:block`} style={{ borderCollapse: 'collapse' }}>
                    <thead className="max-sm:sr-only">
                      <tr className="bg-elevated">
                        {['State', 'Each week', 'What to write down'].map((h) => <th key={h} className="border-b border-border px-4 py-3 text-left font-bold text-muted-foreground">{h}</th>)}
                      </tr>
                    </thead>
                    <tbody className="max-sm:block">
                      {STATES.map((s) => (
                        <tr key={s.name} id={slugify(s.name)} className="scroll-mt-24 max-sm:block max-sm:border-b max-sm:border-border max-sm:px-4 max-sm:py-3 max-sm:last:border-b-0">
                          <th scope="row" className={`${td} text-left font-semibold !text-foreground max-sm:text-[16px]`}>{s.name}</th>
                          <td className={td}><strong className="block font-semibold text-foreground">{s.week}</strong>{s.more}</td>
                          <td className={td}>
                            {s.asks && <>{asksFor(s.name)}. </>}{s.keep}{s.note && <span className="mt-1 block">{s.note}</span>}
                            <span className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                              {s.links.map(([text, href]) => <a key={href} href={href} {...ext} className="text-brand-strong underline underline-offset-[3px] hover:text-brand-deep max-sm:py-1.5">{text}</a>)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </GuideFigure>
              </>
            ),
          },
          {
            title: 'Work search log example and what to write down',
            id: 'write-down',
            body: (
              <>
                <p>Most states ask for the date, the employer, its address and its phone number or web address, how you made contact, the job and the result. Most also want the name of the person you contacted. Some want the job number or proof, and Illinois wants the pay and hours you asked for.</p>
                <p>Here are two made-up entries.</p>
                <div className="grid gap-4 sm:grid-cols-2">
                  {EXAMPLES.map((entry) => (
                    <dl key={entry[0][1]} className="rounded-[16px] border border-line bg-white p-5 text-[14px] leading-[1.5] max-sm:p-4">
                      {entry.map(([k, v]) => <div key={k} className="mt-2.5 first:mt-0"><dt className="text-[13px] text-subtle">{k}</dt><dd className="text-ink">{v}</dd></div>)}
                    </dl>
                  ))}
                </div>
              </>
            ),
          },
          {
            title: 'What counts as a work search activity?',
            id: 'counts',
            body: (
              <>
                <p>Each state decides what counts today, and the lists differ from state to state. Some states count a workshop, a career center meeting or part-time work. Some don’t count asking an employer if they’re hiring. These examples come from the states’ own pages.</p>
                <ul>
                  <li>New York counts part-time work as one activity.</li>
                  <li>In North Carolina, one of your 3 can be a reemployment activity, such as a workshop.</li>
                  <li>In Florida, a meeting at a CareerSource Florida center can count instead.</li>
                  <li>In Montana, a resume sent to an employer counts.</li>
                  <li>In Michigan, asking an employer if they have openings doesn’t count, unless you must find work through a union hall.</li>
                </ul>
                <p>For your state’s full list, open its page from the <a href="#states">state table</a>.</p>
              </>
            ),
          },
          {
            title: 'Is there a new federal rule for 5 work searches a week?',
            id: 'federal',
            body: (
              <>
                <p>No, not yet. The US Department of Labor published a <a href="https://www.federalregister.gov/documents/2026/11/10/2026-22903/unemployment-insurance-program-national-minimum-weekly-work-search-requirements" {...ext}>proposed rule</a> on November 10, 2026. No final rule has come out, and it could change or never take effect. Until your state changes its rule, follow the one you have now.</p>
                <p>Federal law says you must be actively looking for work, but it sets no number. The proposal would make every state require at least five work search activities for each week you claim. Or a state could use points, with each activity worth one, two or three points and five points needed a week. The Department wants comments on keeping this option.</p>
                <p>You would report each activity’s details when you claim the week, before it is paid. States that take claims every two weeks could keep that, but each week would count on its own. Miss the activities and you wouldn’t be paid for that week. States could no longer give a warning instead. Your state would still choose the form and the details it asks for.</p>
                <p>The Department proposes giving states one year from the final rule’s effective date to follow it. It expects states to stop giving warnings sooner, when the final rule is published or as soon as they can change their law.</p>
                <h3>Who wouldn’t need five a week</h3>
                <p>These people would meet the rule without five activities:</p>
                <ul>
                  <li>People making good progress in training their state has approved</li>
                  <li>People in a Registered Apprenticeship</li>
                  <li>People in a self-employment assistance program</li>
                  <li>People in a short-time compensation program, also called work share</li>
                  <li>Union members in good standing whose union uses a hiring hall, if they contact the hall at least once a week</li>
                </ul>
                <p>States could also choose to excuse these cases:</p>
                <ul>
                  <li>A definite date to go back to your employer within 8 weeks of being laid off</li>
                  <li>A job offer you accepted that starts within 4 weeks</li>
                  <li>Jury duty that keeps you from doing the activities</li>
                  <li>An emergency hospital stay that keeps you from doing the activities</li>
                  <li>A federally declared major disaster</li>
                  <li>Federal workers in a government shutdown</li>
                  <li>A first claim filed less than 72 hours before the week ends</li>
                </ul>
                <h3>What would count under the proposal</h3>
                <p>Every state would have to count these:</p>
                <ul>
                  <li>Contacting an employer about work, in writing, online, by phone or in person</li>
                  <li>Applying for a job</li>
                  <li>A job interview</li>
                  <li>A skills test for an employer or at an American Job Center</li>
                  <li>Signing up with a placement agency</li>
                  <li>Staying in touch with a placement agency</li>
                  <li>Contacting your union for a job referral</li>
                </ul>
                <p>A state could also choose to count job fairs and hiring events, career center services, workshops and training, professional tests or certification exams, and other steps likely to lead to a job.</p>
              </>
            ),
          },
          {
            title: 'How to comment on the unemployment work search proposal by January 11, 2027',
            id: 'comment',
            body: (
              <>
                <p>Anyone can comment, for or against, on or before January 11, 2027.</p>
                <ol>
                  <li>Open the <a href="https://www.regulations.gov/commenton/ETA-2026-0100-0001" {...ext}>comment form on regulations.gov</a>. Or search regulations.gov for ETA-2026-0100, open the proposed rule and choose Comment.</li>
                  <li>Write up to 5,000 characters, and attach files if you want. Comments are posted publicly with any personal information in them, so leave out Social Security numbers, health details, addresses and account numbers.</li>
                  <li>Include the agency name, Employment and Training Administration. Also include the docket number ETA-2026-0100, which is the rule’s file number, and RIN 1205-AC31, another ID number for the rule. The notice asks for all three.</li>
                  <li>Choose whether to comment as an individual, an organization or anonymously.</li>
                </ol>
              </>
            ),
          },
        ]}
        faq={faqJsonLd}
        cta={{
          title: 'Tailor a resume for the jobs you log',
          body: `Cover Me tailors your resume and writes a cover letter for the job posting you have open. A free account gives you ${L.free_starter} generations to start and ${L.free_weekly} a week, with no credit card. It's a Chrome extension, so it runs on a computer.`,
        }}
      />
    </>
  )
}
