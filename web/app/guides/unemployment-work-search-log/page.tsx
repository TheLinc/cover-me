import type { Metadata } from 'next'
import { GuideArticle, GuideFigure, ext } from '@/components/site/GuideArticle'
import { WorkSearchLog } from '@/components/site/WorkSearchLog'
import { getGuide } from '@/lib/guides'
import { PLAN_LIMITS as L } from '@/lib/limits'

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.cover-me.dev'
const guide = getGuide('unemployment-work-search-log')
const CHECKED = 'December 30, 2026'
const DESCRIPTION =
  'A proposed federal rule would require 5 work search activities a week for unemployment. What would count, when it could start, and a free weekly log.'

export const metadata: Metadata = {
  title: { absolute: 'Unemployment work search rule (5 a week) and a free log' },
  description: DESCRIPTION,
  alternates: { canonical: `${BASE}/guides/${guide.slug}` },
  openGraph: {
    title: 'Unemployment work search rule and a free log | Cover Me',
    description: DESCRIPTION,
    url: `${BASE}/guides/${guide.slug}`,
    siteName: 'Cover Me',
    type: 'article',
    images: [{ url: `${BASE}${guide.image}`, width: 1600, height: 900, alt: guide.imageAlt }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Unemployment work search rule and a free log | Cover Me',
    description: DESCRIPTION,
    images: [`${BASE}${guide.image}`],
  },
}

const question = (name: string, text: string) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } })

const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    question(
      'How many jobs do I have to apply for to get unemployment?',
      "It depends on your state. Each state sets its own number today. Florida asks for 5 contacts, New York for 3 activities and Ohio for 2. Some states, such as California, set no number on their page. A proposed federal rule would set a minimum of 5 a week everywhere, or 5 points in states that score activities by points. It isn't final.",
    ),
    question(
      'Is there a new unemployment work search rule for 2027?',
      'There is a proposal, not a new rule. The US Department of Labor published it on November 10, 2026. It would require at least five work search activities a week, or five points in states that score activities by points. No final rule has been published. If one is, the Department proposes giving states a year from its effective date to follow it, but expects them to stop giving warnings sooner.',
    ),
    question(
      'What counts as a work search activity?',
      "For now, your state's own page says what counts. Under the federal proposal, every state would count contacting an employer about work, which includes job applications, interviews and skills tests. It would also count signing up with a placement agency, staying in touch with one and contacting your union for a referral. States could also choose to count job fairs, workshops, career center services and certification exams.",
    ),
    question(
      'How do I comment on the proposed unemployment work search rule?',
      'Search regulations.gov for ETA-2026-0100, open the proposed rule and choose Comment. You can write up to 5,000 characters and attach files. The deadline is January 11, 2027. Comments are posted publicly, so leave out Social Security numbers, health details, addresses and account numbers.',
    ),
    question(
      'Does this work search log report my job search to the state?',
      "No. The log keeps your notes in your own browser, and nothing is sent anywhere. You still report each week on your state's own site or form, so check what that form asks for. Some states, such as Texas, New York and Washington, have their own log form.",
    ),
  ],
}

type State = { name: string; count: string; weekly?: string; record: string; links: [string, string][] }

const STATES: State[] = [
  {
    name: 'California',
    count: 'No set number', weekly: 'The state\'s page says "most people are required to search for suitable work and show they are trying to find a job."',
    record: 'Your award notice has your instructions. The state suggests keeping a record of dates and contacts.',
    links: [['EDD eligibility page', 'https://edd.ca.gov/en/unemployment/eligibility/']],
  },
  {
    name: 'Florida',
    count: '5 work search contacts', weekly: 'Or 3 in counties with fewer than 75,000 people.',
    record: 'Reported every two weeks, when you request benefits.',
    links: [
      ['After you apply', 'https://www.floridajobs.org/workforce-resources/reemployment-assistance/claimants/after-applying-for-benefits'],
      ['Questions and answers', 'https://floridajobs.org/workforce-resources/reemployment-assistance/claimants/claimant-faq'],
    ],
  },
  {
    name: 'Georgia',
    count: 'At least 3 new employer contacts',
    record: 'Reported weekly. Record the date, company or job reference number, person contacted, address, phone, email or web link, job title, how you made contact and the result.',
    links: [['Work search requirements', 'https://dol.georgia.gov/learn-about-work-search-requirements']],
  },
  {
    name: 'Idaho',
    count: 'At least 5 actions',
    record: 'Reported when you claim.',
    links: [
      ['Requirements', 'https://www.labor.idaho.gov/unemployment-benefits/work-search-requirements/'],
      ['Work search log (PDF)', 'https://www.labor.idaho.gov/wp-content/uploads/2026/09/Work-search-log.pdf'],
    ],
  },
  {
    name: 'Illinois',
    count: 'No set number', weekly: 'You must be actively looking and register on IllinoisJobLink.com.',
    record: 'Keep a record of when and where you apply.',
    links: [['Work search handbook', 'https://ides.illinois.gov/unemployment/resources/unemployment-insurance-benefit-handbook/ui-benefit-handbook-work-search-and-availability.html']],
  },
  {
    name: 'Massachusetts',
    count: 'At least 3 activities',
    record: 'Reported when you claim.',
    links: [['Unemployment questions', 'https://www.mass.gov/info-details/faqs-about-unemployment-insurance-for-workers']],
  },
  {
    name: 'Michigan',
    count: 'At least 3 different activities', weekly: 'Up from 1 since July 19, 2026.',
    record: 'Reported when you claim.',
    links: [['Work search questions', 'https://www.michigan.gov/leo/bureaus-agencies/uia/frequently-asked-questions/for-employees/work-search']],
  },
  {
    name: 'New Jersey',
    count: 'No set number', weekly: 'The state\'s page says "you must make an active search for work and do all that is reasonable to secure reemployment."',
    record: 'The state can ask for your contacts at any time.',
    links: [
      ['Work search page', 'https://www.nj.gov/labor/myunemployment/before/about/howtoapply/worksearch.shtml'],
      ['Record sheet (PDF)', 'https://www.nj.gov/labor/forms_pdfs/ui/log.pdf'],
    ],
  },
  {
    name: 'New York',
    count: 'At least 3 activities', weekly: 'Part-time work counts as one.',
    record: 'Keep a record, and report when you claim. The week runs Monday to Sunday.',
    links: [
      ['Work search page', 'https://dol.ny.gov/services/ui/wsr'],
      ['Weekly claim page', 'https://dol.ny.gov/services/ui/pfg/certify'],
      ['Record form WS5 (PDF)', 'https://forms.labor.ny.gov/DEWS/WS5.pdf'],
    ],
  },
  {
    name: 'North Carolina',
    count: 'At least 3 job contacts', weekly: 'One can be a reemployment activity, such as a workshop.',
    record: 'Entered in your online account before you claim the week.',
    links: [['Work search page', 'https://www.des.nc.gov/worksearch']],
  },
  {
    name: 'Ohio',
    count: '2 activities',
    record: 'Reported on each weekly claim. Keep records for 18 months.',
    links: [
      ['Requirements', 'https://ohiomeansjobs.ohio.gov/job-seekers/learn-about-benefits/unemployment-claimants/unemployment-requirements'],
      ['State policy (PDF)', 'https://dam.assets.ohio.gov/image/upload/jfs.ohio.gov/EBS/Programs%20Rules%20and%20Resources/OUIO/Active_Work_Search_And_Reemployment_Activities.pdf'],
    ],
  },
  {
    name: 'Pennsylvania',
    count: '2 job applications and 1 other activity', weekly: 'Starting the third week of your benefit year.',
    record: 'Keep a record. The state form is optional.',
    links: [
      ['Eligibility page', 'https://www.pa.gov/agencies/dli/resources/for-claimants-workers/benefits-information/benefit-guide/eligibility-information'],
      ['Record form UC-304 (PDF)', 'https://www.pa.gov/content/dam/copapwp-pagov/en/dli/documents/uc/uc-forms/uc-304.pdf'],
    ],
  },
  {
    name: 'Texas',
    count: 'Up to 5, set by county', weekly: 'Harris County (Houston) asks for 5.',
    record: 'The state has its own log form. Send in a copy only if the state asks.',
    links: [
      ['Number by county', 'https://www.twc.texas.gov/programs/unemployment-benefits/required-number-work-search-activities-county'],
      ['Log form (PDF)', 'https://www.twc.texas.gov/sites/default/files/ui/docs/work-search-log-twc.pdf'],
    ],
  },
  {
    name: 'Virginia',
    count: 'At least 2 different employers',
    record: 'You report your contacts to the state. Keep your records for one year.',
    links: [
      ['Work search requirements', 'https://www.vec.virginia.gov/unemployed/benefits-information'],
      ['Eligibility page', 'https://www.vec.virginia.gov/benefits-eligibility'],
      ['Sample log (Excel)', 'https://www.vec.virginia.gov/sites/default/files/Sample-Work-Search-Log.xlsx'],
    ],
  },
  {
    name: 'Washington',
    count: '3 activities',
    record: "Keep a written log with everything the state's own log asks for. The state may deny benefits if your log is missing or not complete.",
    links: [
      ['Requirements', 'https://esd.wa.gov/get-financial-help/unemployment-benefits/weekly-unemployment-claims/job-search-requirements'],
      ['Job search log (PDF)', 'https://esd.wa.gov/media/pdf/1045/esd-job-search-log-251110-accessiblepdf'],
    ],
  },
]

const td = 'px-4 py-3 align-top text-muted-foreground sm:border-b sm:border-border max-sm:block max-sm:px-0 max-sm:py-0.5'

export default function Page() {
  return (
    <GuideArticle
      guide={guide}
      lede={
        <span className="[&_a]:text-brand-strong [&_a]:underline [&_a]:underline-offset-[3px]">
          A November 10, 2026 proposal from the US Department of Labor would make every state require at least five work search activities, or five points&rsquo; worth, for each week you claim unemployment. Nothing has changed yet. <a href="#states">See your state&rsquo;s rule</a>, or use the <a href="#log">free log</a>.
        </span>
      }
      tldr={
        <ul className="list-disc space-y-2 pl-5 text-[16px] leading-[1.65] text-ink marker:text-brand [&_a]:text-brand-strong [&_a]:underline [&_a]:underline-offset-[3px]">
          <li>The US Department of Labor proposed a rule on November 10, 2026: at least five work search activities a week, or five points in states that use points, reported before each week is paid. It is not final, and it could change or never take effect.</li>
          <li>For now, your state&rsquo;s own number applies. <a href="#states">See what {STATES.length} states ask for now</a>.</li>
          <li>Anyone can <a href="#comment">comment on the proposal</a> at regulations.gov on or before January 11, 2027.</li>
          <li>The <a href="#log">free log on this page</a> keeps your job contacts week by week, in your browser, to print or download as a spreadsheet. You still report on your state&rsquo;s own site or form.</li>
        </ul>
      }
      intro={
        <p>
          The facts about the proposal come from the rule itself in the Federal Register. The state facts come from each state&rsquo;s own unemployment site, checked on {CHECKED}. States change their rules, so check yours before you rely on this. This is general information, not legal advice. We make Cover Me, a resume tool, and we take no side on the rule.
        </p>
      }
      sections={[
        {
          title: 'What the proposed unemployment work search rule would change',
          body: (
            <>
              <p>
                Every state would have to require at least five work search activities for each week you claim, or use the points system below. Today, federal law says people on unemployment must be actively looking for work, but it sets no number. Each state picks its own.
              </p>
              <p>
                A state could use points instead. Each activity would be worth one, two or three points, and you would need at least five points a week. The Department is asking for comments on whether to keep this option.
              </p>
              <p>
                The proposal would also change how you report. You would give the details of each activity when you claim the week, before that week is paid. States that take claims every two weeks could keep doing that, but each week would count on its own.
              </p>
              <p>
                If you didn&rsquo;t do the activities, you would not be paid for that week. States could no longer give a warning instead.
              </p>
              <p>
                The rule doesn&rsquo;t set a form. Your state would still decide how you report and what details it asks for. You can read the full proposal in the <a href="https://www.federalregister.gov/documents/2026/11/10/2026-22903/unemployment-insurance-program-national-minimum-weekly-work-search-requirements" {...ext}>Federal Register</a>.
              </p>
            </>
          ),
        },
        {
          title: 'Is the 5 work searches a week rule in effect?',
          body: (
            <>
              <p>
                No. It is a proposed rule, published November 10, 2026. No final rule has been published, and the proposal could change or never take effect.
              </p>
              <p>
                If it does become final, the Department proposes giving states one year from the final rule&rsquo;s effective date to follow it. Until your state changes its rule, the current one is the one you have to meet. One part could come sooner: the Department expects states that give a warning for a missed week to stop when the final rule is published, or as soon as they can change their law. <a href="#states">The table below</a> shows what {STATES.length} states ask for now.
              </p>
            </>
          ),
        },
        {
          title: 'Free weekly work search log',
          id: 'log',
          body: (
            <>
              <p>
                Write down each job contact as you make it, then print the week or download it as a spreadsheet. It&rsquo;s free and needs no account. It doesn&rsquo;t file anything with your state, so you still report on your state&rsquo;s own site or form.
              </p>
              <WorkSearchLog />
              <p>
                Some states ask for more than this log does, such as an employer&rsquo;s address, so check your state&rsquo;s form. Michigan and Idaho both say to save proof, such as confirmation emails and screenshots.
              </p>
            </>
          ),
        },
        {
          title: `How many work searches a week ${STATES.length} states ask for now`,
          id: 'states',
          body: (
            <>
              <p>
                Each state sets its own rule today, and the proposal changes none of them yet. Here is what {STATES.length} states ask for, from their own unemployment sites.
              </p>
              <p>
                If your state isn&rsquo;t listed, CareerOneStop, a US Department of Labor site, links to every state&rsquo;s unemployment office from its <a href="https://www.careeronestop.org/LocalHelp/UnemploymentBenefits/find-unemployment-benefits.aspx" {...ext}>unemployment benefits finder</a>.
              </p>
              <GuideFigure caption={`Work search activities each week for unemployment, from each state's own site, checked ${CHECKED}. Your claim papers and your state's site have the final word.`}>
                <table className="w-full overflow-hidden rounded-[8px] border border-border bg-white text-[14px] leading-[1.5] max-sm:block" style={{ borderCollapse: 'collapse' }}>
                  <thead className="max-sm:sr-only">
                    <tr className="bg-elevated">
                      {['State', 'Each week', 'Record or report'].map((h) => <th key={h} className="border-b border-border px-4 py-3 text-left font-bold text-muted-foreground">{h}</th>)}
                    </tr>
                  </thead>
                  <tbody className="max-sm:block">
                    {STATES.map((s) => (
                      <tr key={s.name} className="max-sm:block max-sm:border-b max-sm:border-border max-sm:px-4 max-sm:py-3 max-sm:last:border-b-0">
                        <th scope="row" className={`${td} text-left font-semibold !text-foreground max-sm:text-[16px]`}>{s.name}</th>
                        <td className={td}><strong className="block font-semibold text-foreground">{s.count}</strong>{s.weekly}</td>
                        <td className={td}>
                          {s.record}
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
          title: 'What would count as a work search activity',
          body: (
            <>
              <p>Under the proposal, every state would have to count these:</p>
              <ul>
                <li>Contacting an employer about work, in writing, online, by phone or in person</li>
                <li>Applying for a job</li>
                <li>A job interview</li>
                <li>A skills test for an employer or at an American Job Center</li>
                <li>Signing up with a placement agency</li>
                <li>Staying in touch with a placement agency</li>
                <li>Contacting your union for a job referral</li>
              </ul>
              <p>
                A state could also choose to count job fairs and hiring events, career center services, workshops and training, professional tests or certification exams, and other steps likely to lead to a job.
              </p>
            </>
          ),
        },
        {
          title: 'Who wouldn’t need five a week',
          body: (
            <>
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
            </>
          ),
        },
        {
          title: 'How to comment on the unemployment work search rule before January 11, 2027',
          id: 'comment',
          body: (
            <>
              <p>Anyone can comment, for or against. Comments must be in on or before January 11, 2027.</p>
              <ol>
                <li>Open the <a href="https://www.regulations.gov/commenton/ETA-2026-0100-0001" {...ext}>comment form on regulations.gov</a>. You can also search regulations.gov for ETA-2026-0100, open the proposed rule and choose Comment.</li>
                <li>Write your comment. The box takes up to 5,000 characters, and you can attach files. Leave out Social Security numbers, health details, addresses and account numbers, because comments are posted publicly with any personal information in them.</li>
                <li>Include the agency name (Employment and Training Administration), the docket number ETA-2026-0100, which is the rule&rsquo;s file number, and RIN 1205-AC31, another ID number for the rule. The notice asks for all three.</li>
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
  )
}
