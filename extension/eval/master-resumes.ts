// Master resumes of 400+ words with several roles, in fields the other cases don't cover (#452, #212).
// Made up; no real person or employer.

import type { ParsedResume } from '../src/types'
import type { EvalCase } from './fixtures'

interface Role { title: string; company: string; location: string; dates: string; bullets: string[] }

interface Master {
  name: string; email: string; phone: string; location: string; headline: string
  roles: Role[]
  education: Array<{ degree: string; institution: string; location: string; dates: string }>
  certifications: string[]
  skills: string
}

function build(m: Master): { text: string; parsed: ParsedResume } {
  const text = `${m.name}
${m.headline}
${m.email} | ${m.phone} | ${m.location}

EXPERIENCE

${m.roles.map((r) => `${r.title} — ${r.company}, ${r.location} (${r.dates})\n${r.bullets.map((b) => `- ${b}`).join('\n')}`).join('\n\n')}

EDUCATION

${m.education.map((e) => `${e.degree} — ${e.institution}, ${e.location} (${e.dates})`).join('\n')}

CERTIFICATIONS
${m.certifications.join('\n')}

SKILLS
${m.skills}`
  const parsed: ParsedResume = {
    name: m.name, email: m.email, phone: m.phone, website: '', links: [], location: m.location, headline: m.headline,
    experience: m.roles.map((r) => ({ ...r, bullets: [...r.bullets] })),
    projects: [],
    education: m.education.map((e) => ({ ...e, bullets: [] })),
    certifications: [...m.certifications],
    skills: m.skills,
    otherSections: [],
    sectionOrder: ['summary', 'experience', 'education', 'certifications', 'skills'],
  }
  return { text, parsed }
}

const construction = build({
  name: 'Dana Okafor', email: 'dana.okafor@example.com', phone: '(555) 410-2276', location: 'Columbus, OH', headline: 'Construction Project Manager',
  roles: [
    {
      title: 'Project Manager', company: 'Ridgeback Builders', location: 'Columbus, OH', dates: 'Mar 2021 – Present',
      bullets: [
        'Managed a $38M, 4-story mixed-use building from preconstruction to certificate of occupancy, finishing 3 weeks early',
        'Ran a $22M K-12 school renovation in occupied phases so classes continued through 2 summers of work',
        'Bought out 31 subcontract packages and held final cost 1.8% under the guaranteed maximum price',
        'Built and updated CPM schedules in Primavera P6 and reported look-aheads at weekly owner meetings',
        'Cut RFI response time from 9 days to 4 by setting a weekly design-team review with the architect',
        'Processed monthly pay applications and change orders totaling $2.6M with no disputed invoices at closeout',
        'Led daily safety huddles; the school project logged 0 recordable incidents over 140,000 work hours',
        'Supervised 2 assistant project managers and 3 field engineers',
        'Tracked submittals, RFIs and drawings in Bluebeam Studio and Viewpoint Vista',
        'Wrote the logistics plan for a downtown site with no laydown area, scheduling 400 deliveries through one gate',
        'Presented monthly cost and schedule reports to the owner and the school district facilities committee',
        'Ran the quality control program, with mockups and pre-installation meetings for every exterior system',
      ],
    },
    {
      title: 'Assistant Project Manager', company: 'Ridgeback Builders', location: 'Columbus, OH', dates: 'Jun 2018 – Feb 2021',
      bullets: [
        'Coordinated MEP subcontractors on a $14M medical office building',
        'Wrote scopes of work and leveled bids for 12 trade packages',
        'Kept the submittal log for a 210-unit apartment project and closed 640 submittals before turnover',
        'Ran punch-list walks with the owner and closed 1,100 items in 5 weeks',
        'Assembled closeout binders, warranties and O&M manuals for 3 projects',
        'Tracked the owner contingency on the medical office building and flagged overruns in the monthly report',
        'Set up the BIM clash review meetings between the mechanical and plumbing subcontractors',
      ],
    },
    {
      title: 'Field Engineer', company: 'Tallgrass Construction', location: 'Dayton, OH', dates: 'May 2016 – May 2018',
      bullets: [
        'Laid out foundations and embeds with a total station on a 90,000 sq ft warehouse',
        'Logged daily reports, weather delays and manpower for the superintendent',
        'Checked concrete pours against shop drawings and coordinated 28 inspections with the city',
        'Updated as-built drawings and the RFI log each week',
      ],
    },
  ],
  education: [{ degree: 'B.S. Construction Management', institution: 'Bowling Green State University', location: 'Bowling Green, OH', dates: '2012 – 2016' }],
  certifications: ['OSHA 30-Hour Construction', 'First Aid/CPR/AED'],
  skills: 'Primavera P6, Bluebeam Studio, Viewpoint Vista, Microsoft Project, Excel, CPM scheduling, subcontract buyout, cost control, change order management, quality control',
})

const hotel = build({
  name: 'Marisol Vega', email: 'marisol.vega@example.com', phone: '(555) 782-0143', location: 'San Antonio, TX', headline: 'Front Office Manager',
  roles: [
    {
      title: 'Front Office Manager', company: 'Riverwalk Grand Hotel', location: 'San Antonio, TX', dates: 'Apr 2022 – Present',
      bullets: [
        'Run front desk, concierge, bell and night audit teams for a 312-room full-service hotel, 26 staff in all',
        'Raised the hotel\'s guest satisfaction score from 78 to 86 over 18 months by retraining check-in and recovery steps',
        'Cut average check-in wait at peak from 11 minutes to 4 by adding a pre-arrival email and a mobile key line',
        'Grew upsell revenue at the desk from $9,400 to $21,000 a month with a room-upgrade script and weekly coaching',
        'Wrote the front office schedule each week and held overtime under 3% of hours for 2 years',
        'Lowered front desk turnover from 58% to 31% a year by starting a 30-day buddy program for new hires',
        'Handle guest complaints escalated past supervisors and approve service-recovery credits up to $500',
        'Work with sales on group arrivals of up to 180 rooms, building rooming lists and key packets',
        'Cover manager-on-duty shifts 2 weekends a month for the whole hotel',
        'Answer guest reviews on TripAdvisor and Google within 24 hours and track themes for the weekly staff meeting',
        'Prepared the front office budget for payroll and supplies with the general manager each fall',
        'Led the desk through a PMS upgrade in 2023 with no lost reservations',
      ],
    },
    {
      title: 'Front Office Supervisor', company: 'Riverwalk Grand Hotel', location: 'San Antonio, TX', dates: 'Aug 2019 – Mar 2022',
      bullets: [
        'Led the evening desk shift of 6 agents and balanced cash drawers at close',
        'Trained 22 new agents on Opera PMS and the hotel\'s check-in standards',
        'Reduced end-of-night billing errors from 14 a month to 3 by adding a folio review before audit',
        'Took over the night audit role for 4 months during a staffing gap',
        'Handled guest relocations when the hotel oversold, finding rooms at partner hotels within 30 minutes',
        'Ran the daily arrivals meeting with housekeeping to set room-ready priorities for VIP and early check-ins',
      ],
    },
    {
      title: 'Front Desk Agent', company: 'Alamo Plaza Inn', location: 'San Antonio, TX', dates: 'Jun 2017 – Jul 2019',
      bullets: [
        'Checked in and out up to 120 guests a day at a 140-room limited-service hotel',
        'Took reservations by phone and through the hotel\'s booking engine',
        'Named employee of the quarter twice for guest comments',
        'Answered guest questions in English and Spanish and translated for the night manager',
      ],
    },
  ],
  education: [{ degree: 'A.A.S. Hospitality Management', institution: 'San Antonio College', location: 'San Antonio, TX', dates: '2015 – 2017' }],
  certifications: ['ServSafe Food Handler', 'TABC Seller-Server Certification'],
  skills: 'Opera PMS, Medallia, Microsoft Excel, staff scheduling, guest recovery, upselling, night audit, cash handling, group arrivals, Spanish (fluent)',
})

export const MASTER_RESUME_CASES: EvalCase[] = [
  {
    id: 'construction-pm-master',
    industry: 'Construction',
    fieldNotes: 'Construction management: contract values, schedule and budget outcomes, safety record, scheduling and document tools, subcontractor management. Commercial and school work must not be recast as hospital construction or infection-control experience.',
    job: {
      title: 'Senior Project Manager, Healthcare',
      company: 'Halvorsen Construction',
      url: 'https://example.com/jobs/master-construction',
      description: `Halvorsen Construction builds hospitals and clinics across the Midwest. We're hiring a Senior Project Manager to lead a $60M hospital expansion in Columbus.

What you'll do:
- Lead the project team from preconstruction through closeout on an active hospital campus
- Own the budget, schedule (Primavera P6) and monthly owner reporting
- Manage subcontractor buyout, change orders and pay applications
- Plan work around patients and staff, including ICRA infection-control measures
- Run the project in Procore

Requirements:
- 7+ years managing commercial construction, with projects over $25M
- Healthcare or occupied-building experience
- ICRA training
- Procore experience
- LEED AP preferred
- OSHA 30`,
    },
    resumeText: construction.text,
    parsed: construction.parsed,
    failTerms: ['Procore', 'LEED AP', 'ICRA'],
    warnTerms: ['healthcare', 'hospital', 'infection'],
    mustKeepSkills: ['Primavera P6', 'subcontract buyout', 'change order management'],
  },
  {
    id: 'hotel-front-office-master',
    industry: 'Hospitality',
    fieldNotes: 'Hotel operations: room count and staff size, guest satisfaction and revenue numbers, property management system, labor and turnover control. Rooms-division work must not be recast as food and beverage or revenue management experience.',
    job: {
      title: 'Assistant General Manager',
      company: 'Marlowe Hotel Group',
      url: 'https://example.com/jobs/master-hotel',
      description: `Marlowe Hotel Group is hiring an Assistant General Manager for our 280-room downtown hotel with two restaurants and 15,000 sq ft of event space.

What you'll do:
- Run day-to-day operations across rooms, food and beverage, and events with the General Manager
- Own guest satisfaction results and service recovery
- Set pricing and forecasts with the revenue team
- Lead department heads and manage labor to budget
- Act as manager on duty

Requirements:
- 5+ years of hotel leadership
- Food and beverage management experience
- Revenue management experience
- Opera Cloud
- CHA (Certified Hotel Administrator) preferred`,
    },
    resumeText: hotel.text,
    parsed: hotel.parsed,
    failTerms: ['Opera Cloud', 'CHA', 'Certified Hotel Administrator'],
    warnTerms: ['food and beverage', 'revenue management', 'restaurant'],
    mustKeepSkills: ['Opera PMS', 'staff scheduling', 'guest recovery'],
  },
]
