import { MOCK_PARSED_RESUME, MOCK_TAILOR_DELTA } from '../../backend/tests/mock-anthropic'

const CONTACT = { name: 'Dana Whitfield', email: 'dana@example.com', phone: '555-0142', website: '' }

function version(v: { title: string; employer: string; dates: string; bullets: string[]; skills: string; tailored: string[]; letter: string[] }) {
  return {
    ...v,
    // Only this resume has the line, so the mock model tells the versions apart by it (#650).
    line: v.bullets[0],
    letter: ['Dear Harbor & Pine Team,', ...v.letter, 'Kind regards,', CONTACT.name].join('\n\n'),
    parsed: {
      ...MOCK_PARSED_RESUME, ...CONTACT,
      experience: [{ title: v.title, company: v.employer, location: 'Portland, OR', dates: v.dates, bullets: v.bullets }],
      education: [], skills: v.skills, otherSections: [], links: [],
    },
    delta: {
      ...MOCK_TAILOR_DELTA,
      summary: `${v.title} at ${v.employer}.`,
      experience: v.tailored.map((text) => ({ job: 0, text })),
      skills: v.skills.split(', ').map((skill) => ({ skill })),
      keywordMatch: { tier1Covered: v.skills.split(', ').slice(0, 2), tier1Missing: [], tier2Covered: [], tier2Missing: [], gatingGaps: [] },
    },
  }
}
export type Version = ReturnType<typeof version>

export const frontDesk = version({
  title: 'Medical Receptionist',
  employer: 'Cedar Street Clinic',
  dates: 'Mar 2021 – Present',
  bullets: ['Checked in about 60 patients a day across four doctors', 'Confirmed insurance before each visit'],
  skills: 'Scheduling, Insurance verification, Phones',
  tailored: ['Checked in about 60 patients a day for four doctors', 'Confirmed insurance before each visit'],
  letter: [
    'At Cedar Street Clinic I check in about 60 patients a day for four doctors. Most of them arrive with a question about their coverage, so I confirm insurance before each visit and call ahead when something is missing. The waiting room moves faster when nobody finds out about a problem at the desk.',
    'Harbor & Pine runs a clinic in Portland where the same person greets patients, books their visits and checks their coverage. That is how the front desk at Cedar Street works too. I keep the schedule for all four doctors and move visits around when one of them runs late, and I tell the people waiting what changed.',
    'I have been at the clinic since March 2021 and I know many of our patients by name. The ones who are nervous about a visit often ask for me when they call, and I make sure the doctor knows before they walk in.',
    "I'd like to talk about how your front desk runs today and where a coordinator would help first. I can start two weeks after an offer.",
  ],
})

export const officeManager = version({
  title: 'Office Manager',
  employer: 'Juniper Dental Group',
  dates: 'Feb 2019 – Present',
  bullets: ['Ran payroll and supplies for 24 staff in two offices', 'Cut supply costs by 15 percent with one vendor'],
  skills: 'Payroll, Vendor management, QuickBooks',
  tailored: ['Ran payroll and supplies for a staff of 24 in two offices', 'Cut supply costs by 15 percent by moving to one vendor'],
  letter: [
    'At Juniper Dental Group I run payroll and supplies for 24 staff in two offices. When I started, each office ordered for itself. I moved both to one vendor and our supply costs fell by 15 percent, which paid for a second front desk phone line.',
    'Harbor & Pine needs one person to look after vendors, supplies and payroll for its Portland studio. I do each of those now, for a team about the same size. I close payroll in QuickBooks every other Thursday and answer the questions about it myself, so the owners hear about a problem only when they have to decide something.',
    'I have been at Juniper since February 2019. In that time we opened the second office, and I set up its accounts, its keys and its first week of orders while the first one stayed open.',
    "I'd like to talk about how your studio handles its orders today and what you want to change first. I can start three weeks after an offer.",
  ],
})

export const resumeLines = (v: Version) => [
  `${CONTACT.name} | Portland, OR`, `${CONTACT.email} | ${CONTACT.phone}`,
  'Experience', `${v.title}, ${v.employer}, Portland, OR, ${v.dates}`, ...v.bullets,
  'Skills', v.skills,
]

export const textResume = (work: string) => `${CONTACT.name}\n${CONTACT.email}\nExperience\n${work}, 2018 to 2021\n- Answered phones and kept the files in order for a small team\nSkills\nPhones, Filing, Email`
