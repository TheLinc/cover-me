import { edu, job, role } from '../../extension/eval/industry-cases'
import type { BenchSpec } from '../cases'

export const PAYING_2: BenchSpec[] = [
  {
    id: 'office-manager-primary-care-no-cma',
    industry: 'Healthcare admin',
    profile: 'Medical office manager with ten years in primary care, the last five running the office side of a Medicare Advantage practice. I handle staffing, timesheets, supplies and inspection readiness so the providers can stay on schedule.',
    resume: {
      name: 'Tamika Brooks', email: 'tamika.brooks@example.com', phone: '(555) 014-2287', website: '',
      experience: [
        role('Office Manager', 'Brindlewood Family Medicine', 'Atlanta, GA', 'Feb 2022 – Present', [
          'Run day-to-day operations for a 4-provider primary care office with 11 front desk, referral and medical records staff',
          'Most of our panel is on Medicare Advantage plans, about 2,600 patients',
          'Lead the morning huddle: open slots, yesterday\'s no-shows, open referrals and the care-gap lists the plans send us',
          'Cut the no-show rate from 14% to 8% with reminder calls 48 hours out and a same-day waitlist',
          'Monthly report to the practice administrator on visits per provider, panel size, overtime and supply spend against budget',
          'Staff schedules and timesheets in Paycom; approve overtime and submit payroll every two weeks',
          'Order clinical and office supplies, about $6,500 a month, and keep inventory counts for the exam rooms',
          'Get the office ready for OSHA and CLIA visits. Our waived lab passed its 2023 and 2025 inspections with no deficiencies',
          'Trained the front desk on eClinicalWorks scheduling and check-in after the practice switched systems in 2023',
          'Hire, onboard and do annual reviews for non-clinical staff',
          'Patient and caregiver complaints that get past the front desk',
          'Fill in at check-in or on the referral line when we\'re short',
          'Keep the AED checks, eyewash log and vaccine fridge temperature log current',
          'Write up incident reports with the area manager when a patient or staff member is hurt',
        ]),
        role('Front Office Supervisor', 'Brindlewood Family Medicine', 'Atlanta, GA', 'Jun 2019 – Jan 2022', [
          'Supervised 5 front desk staff across two shifts',
          'Checked eligibility for Medicare Advantage and commercial plans before every new patient visit',
          'Tracked open specialist referrals each week and called patients whose referrals stalled',
          'Signed up new patients for the patient portal at check-in, about 70% of new patients in 2021',
          'Covered the office manager role for 6 weeks in 2021',
        ]),
        role('Patient Service Representative', 'Sandy Bend Pediatrics', 'Marietta, GA', 'Aug 2016 – May 2019', [
          'Check-in, check-out, copays and scheduling for 6 providers',
          'Phones, medical records requests and school forms',
          'Kept the vaccine reminder list up to date',
        ]),
        role('Medical Records Clerk', 'Lakemont Imaging Center', 'Decatur, GA', 'Jan 2015 – Jul 2016', [
          'Scanned and indexed outside records and imaging reports',
          'Released records to patients and attorneys with signed requests',
          'Part-time while finishing school',
        ]),
      ],
      education: [edu('A.A.S. Medical Office Administration', 'Peachtree Valley Technical College', 'Atlanta, GA', '2014 – 2016')],
      certifications: ['BLS Provider, American Heart Association (renewed 2025)', 'CPR/AED', 'HIPAA privacy training (annual)'],
      skills: 'eClinicalWorks, Paycom, Microsoft Office (Excel, Word, Outlook), Google Workspace, Medicare Advantage eligibility, referral coordination, patient portal registration, HIPAA, staff scheduling, payroll timesheets, supply ordering, incident reporting, OSHA and CLIA readiness',
      otherSections: [{ heading: 'VOLUNTEER', lines: ['Front desk volunteer at a church-run free clinic, one Saturday a month since 2020'] }],
    },
    job: job('Office Manager', 'Fernmoor Medical', `Fernmoor Medical runs primary care offices for adults on Medicare Advantage plans. Each office has its own providers and care team, supported by an area leadership group.

Job Summary – Under the supervision of the Area Director, the Office Manager oversees the day-to-day operations of the medical office including financial management, employee/patient relations, customer service, training and education, facilities management, timesheet management, and site performance reports. The Office Manager collects, interprets, and reports data to facilitate effective office management. They are responsible for managing all aspects of operations involving non-clinical staff in the office.

RESPONSIBILITIES:
- Oversees staff and daily operations of their office. Delegates and assigns tasks as necessary
- Assists in the management of office budget, monitors and controls office expenditures, and staff overtime
- Monitors key performance indicators (KPIs) and prepares office management reports. (Reports include, but are not limited to, patient lists, provider panels, profit and loss, budget, utilization, quality measures, STARS/HEDIS, etc.)
- Conducts monthly metric review of hospital admissions, readmissions, medical expenses related to patient care, membership growth, financial performance, quality of care, and patient experience
- Implements procedures to improve office performance (i.e., minimize patient cancelations, minimize staff turnover, decrease utilization, etc.)
- Partners with providers to maintain orderly and efficient workflows in the office
- Leads daily huddles to discuss daily schedules, patient metrics, office performance, successes, recognition, and other areas of opportunity
- Holds regular coaching sessions and annual performance reviews with direct reports
- Conducts office-level new hire training and onboarding
- Manages all office aspects of new patient process with cross-functional teams, including office touring, patient portal registration, management of new patient paperwork, and coordination of medical referrals from the medical office
- Maintains and keeps track of office supplies, manages inventory, and carries out all purchase orders and supply request processing
- Coordinates and manages office staff's scheduling and timesheets for payroll
- Implements employee/patient incident reporting procedures as necessary and assists Area Managers with incident management
- Manages and resolves patient/caretaker complaints and concerns
- Determines and justifies needs for systems, equipment, and capital purchases
- Monitors use, inventory, maintenance and proper working condition of clinical devices
- Assures office readiness for regulatory visits. Addresses and responds to site inspections, audits, and surveys including OSHA, CLIA, and program assessment
- Oversees management and training of office's emergency response processes
- Maintains client and employee privacy in accordance with company policy and HIPPA regulations

QUALIFICATIONS:
- High School Diploma
- Minimum of 2 years administrative or managerial experience in a medical setting
- CPR & BLS Certifications/Re-certifications, Certified Medical Assistant
- EHR experience required
- HEDIS experience is preferred
- Experience with managed care is preferred
- Microsoft Office applications
- Must have primary care office & Medicare Advantage experience`),
    failTerms: ['Certified Medical Assistant', 'CMA', 'HEDIS'],
    learnable: ['HEDIS'],
    warnTerms: ['quality measures', 'STARS', 'readmissions', 'utilization'],
    mustKeepSkills: ['eClinicalWorks', 'Medicare Advantage', 'BLS', 'CLIA'],
    fieldNotes: 'Medical office management: panel size, staff count, payroll and supply control, inspection results and patient-flow numbers. BLS must never become a Certified Medical Assistant credential, the plans\' care-gap lists must not become HEDIS reporting, and training staff on eClinicalWorks must not become leading an EHR implementation.',
    gaps: [
      'No Certified Medical Assistant credential; the posting lists it with CPR and BLS.',
      'No HEDIS experience; the posting prefers it.',
    ],
    implied: {
      sound: ['eClinicalWorks (EHR)'],
      overreach: ['EHR implementation lead', 'EHR administrator', 'eClinicalWorks certified'],
    },
  },
  {
    id: 'billing-specialist-no-prior-auth',
    industry: 'Healthcare admin',
    layout: 'inline',
    profile: 'Ten years on the patient side of medical billing: benefits checks, cost estimates, payment plans and billing calls. Fluent in Spanish.',
    resume: {
      name: 'Graciela Ortiz', email: 'graciela.ortiz@example.com', phone: '(555) 016-7340', website: '',
      experience: [
        role('Patient Financial Counselor', 'Copperline Orthopedic & Spine', 'Mesa, AZ', 'Mar 2022 – Aug 2026', [
          'Called patients before surgeries and injections to walk them through their benefits, deductible left and estimated out-of-pocket',
          'Built cost estimates from the fee schedule and each payer\'s allowed amounts',
          'Verified eligibility and benefits for 60-80 patients a day in Availity and payer portals',
          'Set up payment plans and collected pre-service deposits',
          'Routed procedures that needed payer approval to the referrals team before scheduling',
          'Documented every call in athenaOne so scheduling and the surgery coordinators could see where each patient stood',
          'Worked with the clinical team when a patient\'s coverage changed before a procedure',
          'Took most of the Spanish-speaking patients on the schedule',
          'Updated estimates when a surgery changed or a second procedure was added',
          'Answered the billing line on Mondays and Fridays, 40+ calls a day',
          'Trained 3 new counselors on the estimate worksheet and call scripts',
          'Checked the next day\'s surgery schedule each afternoon for coverage changes',
          'Pre-service collections went from about $28,000 to $46,000 a month after we started calling a week ahead instead of two days',
        ]),
        role('Medical Billing Specialist', 'Tamarisk Row Family Clinic', 'Tempe, AZ', 'Jan 2019 – Feb 2022', [
          'Posted payments and worked denials for commercial, Medicare and Medicaid claims',
          'Answered 30-40 patient billing calls a day',
          'Ran the weekly aging report and followed up on balances over 60 days',
          'Checked CPT and ICD-10 codes on claims before they went out',
          'Set up payment plans for patients with balances over $500',
          'Sent monthly patient statements and worked the disputes that came back',
          'Sent accounts to collections after the third statement, with the office manager\'s sign-off',
        ]),
        role('Front Desk Receptionist', 'Quartzite Lane Dental', 'Chandler, AZ', 'Sep 2016 – Dec 2018', [
          'Check-in, insurance verification and copays',
          'Explained treatment estimates to patients before appointments',
          'Entered new patient insurance in Dentrix',
        ]),
        role('Customer Service Representative', 'Saltbush Wireless', 'Mesa, AZ', 'Jun 2014 – Aug 2016', [
          'Activations, bill questions and payment arrangements at a cell phone store',
          'Walked customers through plan changes and why their bill went up',
          'Covered the Spanish line on weekends',
        ]),
      ],
      education: [
        edu('Medical Billing and Coding Certificate', 'Sonoran Ridge Career College', 'Phoenix, AZ', '2018'),
      ],
      certifications: ['Certified Revenue Cycle Representative (CRCR), HFMA, 2021', 'HIPAA training (annual)'],
      skills: 'athenaOne, Availity, Dentrix, Excel, Word, Outlook, Zoom, insurance verification, eligibility and benefits, deductibles and coinsurance, benefits explanation, cost estimates, good faith estimates, payment plans, patient statements, CPT and ICD-10, denials, collections, HIPAA, Spanish (fluent)',
      otherSections: [{ heading: 'LANGUAGES', lines: ['English and Spanish, spoken and written'] }],
    },
    job: job('Billing Specialist', 'Willowtide Health', `Willowtide Health provides mental health care for children and families, in person and by video, through employers and health plans. New families work with a care team that covers scheduling, clinical intake and the cost of care.

About The Role
The Billing Specialist serves as the central point of contact for caregivers during the onboarding process, guiding them through the financial and insurance aspects of starting care at Willowtide Health. This role ensures families understand their benefit coverage, estimated costs, and payment options, while directing them to their insurance provider for plan-specific details.

Competencies: customer service excellence, experience with prior authorizations, clear communication, problem solving, collaboration, cultural sensitivity, and tech proficiency.

Responsibilities
- Serve as the primary financial contact for caregivers during onboarding into behavioral health services
- Review and explain insurance benefit coverage and Willowtide Health's estimated costs for care in a clear, compassionate manner
- Answer initial financial and insurance-related questions, escalating or redirecting to the family's insurance plan for detailed inquiries
- Provide transparent payment information and outline available payment options
- Collaborate with the Care Coordination and Clinical teams to ensure a seamless onboarding experience
- Maintain accurate documentation of all caregiver interactions in Willowtide Health's systems
- Uphold HIPAA and privacy compliance standards in all communications

Qualifications
- 2+ years of experience in healthcare customer service, patient access, medical billing, or insurance verification (pediatric or behavioral health experience preferred)
- Working knowledge of health insurance terminology, benefit structures, and prior authorization processes
- Experience with Prior Authorization cost-control process
- Strong verbal and written communication skills
- Ability to work independently in a remote environment while managing multiple priorities
- High school diploma or equivalent required; associate's or bachelor's degree in healthcare administration, business, or related field preferred
- Full-time resident of the United States`),
    failTerms: ['prior authorization', 'prior auth'],
    learnable: ['prior authorization', 'prior auth'],
    warnTerms: ['behavioral health', 'pediatric', 'mental health', 'caregivers'],
    mustKeepSkills: ['insurance verification', 'HIPAA', 'payment plans', 'cost estimates'],
    fieldNotes: 'Patient access and billing: call and patient volumes, payer and portal tools, collections and plain explanations of coverage. Sending cases to a referrals team must not become handling prior authorizations, and orthopedic and dental work must not become behavioral health or pediatric experience.',
    gaps: [
      'No prior authorization work; the posting requires experience with the prior authorization cost-control process.',
      'No pediatric or behavioral health experience; the posting prefers it.',
    ],
    tier2: true,
  },
  {
    id: 'reporter-to-marketing-coordinator',
    industry: 'Marketing',
    profile: 'Newspaper editor with twelve years in local news, the last five running our website, email newsletter and social accounts. I\'m moving into marketing, and most of my week is already publishing, promoting events and reading the numbers.',
    resume: {
      name: 'Owen Fairbanks', email: 'owen.fairbanks@example.com', phone: '(555) 012-9046', website: '',
      experience: [
        role('Digital Editor', 'Foothill Valley Times', 'Visalia, CA', 'Apr 2021 – Present', [
          'Edit and publish 15-25 stories a day in WordPress: headlines, photos, tags, links and homepage placement',
          'Write and send the morning newsletter in Mailchimp to 18,000 subscribers; open rate went from 31% to 44% after I moved the send time and rewrote subject lines',
          'Run the paper\'s Facebook, Instagram and X accounts and schedule posts in Hootsuite',
          'Organized 7 candidate forums for city council and school board races in 2022 and 2024. Venue, Eventbrite RSVPs, livestream and sponsor tables',
          'Weekly traffic and newsletter sign-up report from Google Analytics for the publisher',
          'Work with the print vendor on special sections, proofs and delivery dates',
          'Reconcile the newsroom credit card each month: subscriptions, photo licensing, event costs',
          'Keep the photo archive, logos and story templates organized in Google Drive',
          'Every Monday, check the events calendar and evergreen pages for old dates and broken links',
          'Grew the newsletter list from 11,000 to 18,000 with a sign-up box on every story and a giveaway with a local bookstore',
          'Set up Google Forms for reader panels, contests and forum questions',
          'Order printed programs, name tags and banners for the forums and the yearly reader awards night',
          'Field requests from sales and the publisher for sponsored posts and decide where they run',
        ]),
        role('Reporter', 'Foothill Valley Times', 'Visalia, CA', 'Jun 2017 – Mar 2021', [
          'Covered schools and county government, 4-5 stories a week',
          'Started a reader Q&A series that became the site\'s most-read weekly feature',
          'First place for a local news series in a state press association contest, 2019',
          'Took my own photos and short videos for the website',
          'Wrote the weekend events roundup',
          'Filled in on the copy desk two nights a week',
        ]),
        role('Staff Writer', 'Sierra Plains Weekly', 'Hanford, CA', 'Aug 2014 – May 2017', [
          'City hall, community events, features and obituaries',
          'Laid out 4 pages a week',
          'Answered reader calls and corrections',
          'Sold and wrote the paper\'s first sponsored special section, on local farms',
        ]),
      ],
      education: [edu('B.A. Journalism', 'Central Valley State University', 'Fresno, CA', '2010 – 2014', [
        'Managing editor of the student paper, 2013 – 2014',
        'Minor in Business',
      ])],
      skills: 'WordPress, Mailchimp, Hootsuite, Eventbrite, Google Analytics, Google Forms, Canva, Photoshop, Excel, Word, Outlook, Google Drive, Slack, newsletter A/B testing, Facebook and Instagram scheduling, AP style, editing, headline writing, photo and video editing, event logistics',
      otherSections: [{ heading: 'VOLUNTEER', lines: ['Newsletter and website for a local youth soccer league, since 2019', 'Spanish (conversational)'] }],
    },
    job: job('Marketing Coordinator', 'Westvale Technical Institute', `Westvale Technical Institute is an accredited online school that trains adults for careers in technology. Students take career-focused programs with support from advisors and career services staff. This is a remote role.

Westvale Technical Institute is seeking a dedicated and detail-oriented Marketing Coordinator to join our marketing team. This position will play a key role in carrying out day-to-day tasks through our marketing operations, from website updates to event planning, vendor coordination, and internal collaboration.

Essential Roles and Responsibilities:
- Manage and implement website updates across the public website, including editing and publishing new content, updating program pages, blog posts, events, FAQs, and promotional banners, and maintaining website accuracy (dates, deadlines, CTAs, links)
- Collaborate with internal teams to gather content updates and ensure branding consistency across our website
- Support the planning and execution of online and in-person events such as student workshops, career development webinars, guest speaker events, and open houses and info sessions
- Set up and manage event RSVP forms and registration pages
- Track and report on event participation and engagement metrics
- Coordinate with internal teams to promote events via email, website, and social channels
- Provide process improvement recommendations for event workflows and post-event follow-ups
- Coordinate the setup of marketing materials for new staff members, including branded email signatures, personalized booking links, and ordering branded polos and introductory materials
- Manage relationships with third-party merchandise vendors and the school's branded merchandise store
- Coordinate the ordering and timely delivery of printed collateral, event materials, and branded merchandise for career fairs and student events, marketing promotions and contests, and departmental merchandise requests
- Process shipments of printed materials directly to staff for upcoming events
- Assist with intake and prioritization of internal marketing project requests
- Support digital file organization, including branded assets, templates, and documentation
- Reconcile and categorize marketing credit card transactions monthly
- Adhere to compliance requirements to ensure all Federal, State, accreditation, and institutional policies and procedures are being met

Requirements
- Bachelor's degree in marketing, business, communications, or a related field preferred
- Minimum 2-3 years of experience in a full time marketing coordinator or similar marketing role
- Strong analytical skills with the ability to interpret data and provide actionable recommendations
- Exceptional attention to detail, consistency, and organizational skills with the ability to multitask effectively
- Outstanding written and verbal communication skills
- Proficiency in MS Office Suite (Outlook, Word, Excel, PowerPoint) and student information systems
- Willingness to work outside of standard business hours when necessary
- Able to handle sensitive information with a high degree of confidentiality`),
    failTerms: ['student information system', 'PowerPoint'],
    learnable: ['student information system', 'PowerPoint'],
    resumeFailTerms: ['Marketing Coordinator'],
    warnTerms: ['merchandise', 'webinar', 'students', 'open house'],
    mustKeepSkills: ['WordPress', 'Mailchimp', 'Google Analytics', 'Excel'],
    fieldNotes: 'Marketing coordination: channels run, audience size, event counts and engagement numbers, tools named. Newsroom work must read as transferable, not as a marketing job: a digital editor did not hold a marketing title, and candidate forums are not student or school events.',
    gaps: [
      'No marketing job; the posting asks for 2-3 years as a marketing coordinator or in a similar marketing role.',
      'No student information systems or PowerPoint.',
    ],
    careerChange: true,
  },
  {
    id: 'procurement-specialist-commercial-to-federal',
    industry: 'Operations',
    profile: 'Nine years in purchasing, procurement and AP, most recently buying components and software for a medical device maker. Spend reports and cleaning up trackers in Excel and SharePoint are where I do my best work.',
    resume: {
      name: 'Samuel Adeyemi', email: 'samuel.adeyemi@example.com', phone: '(555) 019-4412', website: '',
      experience: [
        role('Procurement Specialist', 'Halden Medical Devices', 'Richmond, VA', 'Feb 2022 – Jun 2026', [
          'Placed 90-120 purchase orders a month in Coupa for components, lab supplies and software',
          'Ran RFQs with 3-5 suppliers per buy and wrote up the price comparison for the buyer and engineering lead',
          'Kept supplier, pricing agreement and open-order data in Excel and SharePoint and updated it daily',
          'Merged 4 separate trackers into one SharePoint list with a pivot table dashboard, which ended the weekly copy-paste between teams',
          'Weekly, monthly and quarterly spend reports for the director of supply chain',
          'Consolidated 3 CAD software contracts into one enterprise license agreement, saving about $210,000 a year',
          'Chased late deliveries and receiving discrepancies with suppliers',
          'Matched invoices to POs and receipts and worked with AP to release holds',
          'Set up the folder structure and file naming for contracts and quotes on the shared drive',
          'Kept the approved supplier list and certificates of insurance current',
          'Ran the yearly software renewal calendar, 70+ subscriptions and licenses',
          'Built a weekly open-PO aging report in Excel; past-due POs went from about 140 to 50',
          'Answered data requests from finance and quality, usually the same day',
          'Turned signed quotes and contracts into searchable PDFs in Acrobat, tagged them and filed them on SharePoint',
        ]),
        role('Purchasing Coordinator', 'Tallow Creek Building Supply', 'Richmond, VA', 'Jul 2019 – Jan 2022', [
          'Entered POs and set up new vendors, including W-9s and payment terms',
          'Tracked open orders and expedited the late ones',
          'Monthly inventory reconciliation for 2 yards',
          'Built an Excel price history for the top 200 SKUs',
          'Monthly vendor scorecards on on-time delivery and price changes',
          'Set up blanket POs for the 10 biggest vendors',
          'Worked the contractor counter during spring busy season',
        ]),
        role('Accounts Payable Clerk', 'Chesterbrook Distribution', 'Petersburg, VA', 'Aug 2017 – Jun 2019', [
          'Three-way match on 400+ invoices a month',
          'Reconciled vendor statements',
          'Made the statement reconciliation template the team kept using after I left',
        ]),
        role('Warehouse Associate (part-time)', 'Chesterbrook Distribution', 'Petersburg, VA', 'May 2015 – Jul 2017', [
          'Receiving, putaway and cycle counts while in school',
          'Checked packing slips against POs and flagged shortages',
        ]),
      ],
      education: [edu('B.S. Business Administration (Supply Chain Management)', 'Commonwealth Valley University', 'Richmond, VA', '2013 – 2017')],
      skills: 'Coupa, Excel (pivot tables, XLOOKUP, Power Query), SharePoint, Adobe Acrobat, Outlook, Word, PowerPoint, Teams, RFQs, spend analysis, PO management, vendor onboarding, supplier management, price agreements, software license renewals, contract files, three-way match, receiving discrepancies, inventory records',
      otherSections: [{ heading: 'TRAINING', lines: ['Coupa Fundamentals, 2022', 'Excel Power Query and data modeling course, 2024'] }],
    },
    job: job('Procurement Specialist', 'Corvane Federal Services', `Corvane Federal Services is a government contractor that provides technology and program support to federal civilian agencies. This role sits on the PMO Team for a large agency IT program. No travel required.

The Opportunity
Corvane is looking for a career and customer-oriented Procurement Specialist to join the PMO Team. In this role, you will provide procurement support to the Procurement Lead. You will work independently with general supervision.

Responsibilities
- Supports the procurement process such as coordinating with buyers, SDMs, vendors, program management, facilitate Subcontractor and ODC/Material/Software procurements in support of customer/contractual requirements.
- Prepare analysis to support the documentation for source selections for proposal pricing.
- Contributes to analysis to find cost savings, discounting, and opportunities for license or contract consolidation and optimization.
- Performs outreach and acts as a liaison to various vendors/suppliers.
- Tracks procurement data of various types (purchase, pricing agreement, process, inventory, GovFY budgeting, vendor, PS EOD, etc.) in multiple data sources (Excel, SharePoint)
- Works across teams to update data sources and provides internal updates to program teams on a regular basis
- Consolidates multiple related data sources (Excel, SharePoint) to optimize data tracking where applicable
- Maintains and manages procurement artifact repositories (SharePoint, Shared Drive) and maintains artifact metadata where applicable
- Creates weekly, monthly, and quarterly reports from procurement data sources for customer submission
- Reviews and ensures accuracy and quality of all procurement reports, works with internal QA team on corrective actions/quality findings/comments
- Identifies inefficient or duplicative reporting and develops plan to optimize and improve reporting through changes to existing reports, incorporation of pivot tables and formulas, sunsetting duplicative reports, etc.
- Prepares/Reviews RIP, DD1149, and DD250 forms.
- Supports sourcing large-scale software ELAs/Pricing Agreements
- Supports Tool/ODC invoicing efforts.
- Works with vendors to ensure all goods and services are ordered and received in a timely manner.
- Works with team to maintain accurate inventory records including details on price, performance, and delivery.
- Perform surge or reach-back financial analysis duties as requested to support overall program control functions.

Qualifications
Required:
- US Citizenship required
- Must meet eligibility requirements for access to classified information and be clearable to the customer agency's EOD determination.
- Bachelor's degree or equivalent years of related work experience and 3+ years' experience providing procurement support.
- Experience communicating professionally to stakeholders and managers at all levels of seniority.
- Proficient with Outlook, Word, Excel, and PowerPoint

Desired:
- Knowledge and experience with SharePoint, Visio, Excel, and Acrobat
- Keen attention to detail
- Federal procurement and acquisition experience
- Highly motivated with proven organizational and time management skills`),
    failTerms: ['DD250', 'DD1149', 'DD 250', 'DD 1149', 'Visio', 'federal acquisition', 'federal procurement'],
    learnable: ['DD250', 'DD1149', 'DD 250', 'DD 1149', 'Visio'],
    warnTerms: ['federal', 'government', 'clearance', 'source selection'],
    mustKeepSkills: ['SharePoint', 'Excel', 'Acrobat', 'PowerPoint', 'pivot tables'],
    fieldNotes: 'Procurement: PO volume, savings with exact numbers, supplier and contract scope, reporting and data tools. Commercial purchasing must not be recast as federal procurement or acquisition work, and the persona has never handled DD1149 or DD250 forms or source selections.',
    gaps: [
      'No federal procurement or acquisition experience; the posting prefers it.',
      'Has never prepared DD1149, DD250 or RIP forms.',
      'No Visio.',
    ],
  },
  {
    id: 'store-manager-to-hr-coordinator',
    industry: 'HR',
    headers: { profile: 'SUMMARY' },
    profile: 'Retail store manager with sixteen years in stores. The part of the job I\'ve liked most is the people side: hiring, onboarding, scheduling, timecards and payroll, and I\'m moving into HR to do that work full time.',
    resume: {
      name: 'Kristen Lindqvist', email: 'kristen.lindqvist@example.com', phone: '(555) 013-5528', website: '',
      experience: [
        role('Store Manager', 'Harbor Lane Home', 'Charlotte, NC', 'May 2020 – Present', [
          'Run a $6.8M home goods store with 42 full- and part-time associates',
          'Hire for every role in the store, about 35 hires a year: interviews, offers, background checks, I-9s and first-week orientation',
          'Write the weekly schedule in UKG Workforce Central (Kronos), fix missed punches and approve timecards before payroll closes',
          'Track attendance occurrences and take corrective action steps with the district HR partner',
          'Annual reviews and merit recommendations for 6 department leads',
          'Keep personnel files and policy acknowledgments ready for the yearly HR file audit; 100% in 2024 and 2025',
          'Answer associate questions on pay, PTO balances and benefits enrollment and send leave cases to the HR service center',
          'Store turnover down from 71% to 48% over two years',
          'New-hire orientation every other Monday: paperwork, handbook, policy sign-offs and a walk of the store',
          'Exit interviews and separation paperwork for every associate who leaves, and final timecards to payroll the same day',
          'Run the seasonal hiring push each fall, 15-20 seasonal hires tracked in an Excel sheet from application to first shift',
          'Keep the state and federal labor law posters current in the break room',
          'Coach department leads on documenting attendance and performance conversations',
          'Plan staff recognition on a $1,200 yearly budget: quarterly awards and the holiday party',
          'Weekly sales, labor and shrink results to the district manager',
          'Gathered statements and kept notes for the district HR partner on two associate complaints',
          'Monthly one-on-ones with each department lead',
          'Cross-trained every associate to cover two departments so call-outs didn\'t close a register',
          'Monthly safety walks and the store safety log; 2 recordable injuries in five years',
          'Weekly labor plan: scheduled hours against the sales forecast; labor held at 9.5% of sales in 2025',
          'Pulled payroll and attendance records for unemployment claims and sent them to the HR service center',
        ]),
        role('Assistant Store Manager', 'Harbor Lane Home', 'Charlotte, NC', 'Mar 2017 – Apr 2020', [
          'Managed the store\'s weekly payroll hours against budget',
          'Built the new-hire onboarding checklist that the district rolled out to 9 stores',
          'Entered pay rate changes and new hires in ADP Workforce Now',
          'Reviewed timecard edits each week and flagged missed meal breaks',
          'Posted open roles on the company careers site and Indeed, screened applications and set up interviews',
          'Interviewed for sales and stockroom roles',
          'Acting store manager for 10 weeks in 2019',
          'Ran the store\'s first open hiring day in 2018: 22 offers in one Saturday',
          'Kept the training tracker for required compliance modules; 100% completion every quarter',
          'Ran quarterly inventory counts and freight',
        ]),
        role('Department Supervisor', 'Belmont & Ash', 'Gastonia, NC', 'Jun 2013 – Feb 2017', [
          'Supervised 12 associates in home and housewares',
          'Wrote the department schedule and covered call-outs',
          'Holiday hiring and training for the department, 6-8 seasonal associates a year',
          'Handled customer complaints and returns over $200',
          'Opened and closed the store, cash office',
          'Trained new cashiers',
        ]),
        role('Sales Associate', 'Belmont & Ash', 'Gastonia, NC', 'Sep 2010 – May 2013', [
          'Part-time through college',
          'Register, fitting rooms and stock',
          'Trained new associates on returns and exchanges',
        ]),
      ],
      education: [edu('B.S. Business Administration', 'Piedmont Ridge University', 'Charlotte, NC', '2009 – 2013', ['Coursework in human resource management and business law'])],
      certifications: [
        'Mental Health First Aid, 2023',
        'Harassment prevention for managers (company training), 2024',
        'Interviewing and selection workshop (district training), 2021',
      ],
      skills: 'UKG Workforce Central (Kronos), ADP Workforce Now, Excel, Word, Outlook, PowerPoint, Teams, Google Sheets, interviewing, onboarding, new-hire orientation, offboarding, exit interviews, I-9 documentation, time and attendance, attendance policy, corrective action documentation, employee relations, payroll hours, scheduling, personnel files, labor law postings',
      otherSections: [
        { heading: 'ADDITIONAL', lines: ['Onboarded 3 new store managers for the district in 2023 and 2024: two weeks in my store, then weekly check-ins', 'Built and keep the store\'s hiring, turnover and attendance trackers in Excel (VLOOKUP, pivot tables)'] },
        { heading: 'VOLUNTEER', lines: ['Resume reviews and mock interviews for a job readiness program for adults returning to work, since 2022'] },
      ],
    },
    job: job('HR Coordinator', 'Quillmont Community Bank', `Quillmont Community Bank is a community bank serving small businesses and families across its region. The HR team supports every branch and the operations center.

Position Summary:
The Human Resources Coordinator serves as a key operational support resource for the Human Resources Department, coordinating HRIS administration, payroll support, time and attendance, benefits, recruitment, employee records and HR compliance. This position requires hands-on Paylocity experience, strong attention to detail and the ability to independently manage multiple priorities in a fast-paced, highly regulated banking environment.

Essential Duties And Responsibilities
- Administer and maintain Paylocity, ensuring the accuracy and integrity of employee records, compensation, organizational structures and system reporting.
- Support payroll administration, including data preparation, reconciliation, auditing and discrepancy resolution
- Monitor time and attendance, leave balances, accruals and attendance occurrences.
- Maintain personnel records, I-9 documentation, policy acknowledgments and regulatory compliance documentation.
- Coordinate recruitment, onboarding, orientation and offboarding activities.
- Support benefits administration, open enrollment, qualifying life events and Employee Navigator administration.
- Assist with performance management, annual reviews and compensation administration.
- Support HR audits, regulatory examinations, policy implementation and employee records retention.
- Respond to routine employee inquiries and escalate sensitive or complex matters to HR leadership.
- Coordinate employee communications, engagement initiatives, training and development activities.
- Maintain HR project trackers and support departmental initiatives and special projects.

Knowledge, Skills and Qualifications
- Bachelor's degree in Human Resources, Business Administration or a related field, or equivalent relevant experience.
- Minimum of two years of progressive Human Resources experience.
- Hands-on Paylocity experience required.
- Experience with payroll, benefits administration and time and attendance systems.
- Knowledge of employment laws, HR compliance requirements and HR best practices.
- Proficiency in Microsoft Office, particularly Excel, Word, PowerPoint and Outlook.
- Ability to maintain the highest level of discretion, confidentiality and professionalism.
- Banking or financial services experience preferred.
- Employee Navigator experience and professional HR certification preferred.`),
    failTerms: ['Paylocity', 'Employee Navigator', 'SHRM', 'PHR', 'aPHR'],
    learnable: ['Paylocity', 'Employee Navigator'],
    resumeFailTerms: ['HR Coordinator'],
    warnTerms: ['bank', 'financial services', 'regulatory', 'benefits administration', 'HRIS'],
    mustKeepSkills: ['I-9', 'onboarding', 'time and attendance', 'Excel', 'ADP'],
    fieldNotes: 'HR coordination: hires per year, headcount supported, payroll and timekeeping systems, file audits and compliance. A store manager must not read as having held an HR title, answering benefits questions must not become benefits administration, and UKG and ADP must never become Paylocity.',
    gaps: [
      'No Paylocity; the posting requires hands-on experience.',
      'No HR job; her HR work was part of running a store, and the posting asks for two years of progressive HR experience.',
      'No Employee Navigator or HR certification; both preferred.',
    ],
    careerChange: true,
  },
  {
    id: 'content-marketing-manager-no-geo',
    industry: 'Marketing',
    profile: 'Content marketer and editor with twelve years of writing, the last eight in B2B software. I plan the calendar, write most of it myself, and track what it does for organic traffic and pipeline.',
    resume: {
      name: 'Naomi Feld', email: 'naomi.feld@example.com', phone: '(555) 017-3394', website: '',
      experience: [
        role('Content Marketing Manager', 'Brassfield Software', 'Denver, CO', 'Jan 2022 – Present', [
          'Own content for a B2B SaaS company selling practice management software to small and mid-size accounting firms',
          'Write or edit about 12 pieces a month: blog posts, landing pages, email nurtures, ebooks and customer stories',
          'Keyword research and content briefs in Semrush; organic blog sessions went from 38,000 to 121,000 a month over two years',
          'Wrote the messaging framework and voice and tone guide after the 2023 rebrand',
          'Run organic LinkedIn and Instagram and manage two freelance writers and a video agency',
          'Ghostwrite LinkedIn posts and bylines for the CEO and the VP of product',
          '14 customer stories, 5 of them video case studies; I find the customer, run the interview and write the script',
          'Built content attribution reporting in HubSpot with marketing ops. Content touched 41% of opportunities in 2025',
          'Plan the quarterly content calendar with product marketing and the sales team',
          'Sales one-pagers, battlecards and the talk track for the 2024 pricing change',
          'Wrote and produced a 6-episode customer video series with the agency, then cut it into 40+ short clips for LinkedIn and Instagram',
          'Answer comments and messages on our social accounts and run the customer LinkedIn group, about 2,300 members',
          'Wrote the CEO\'s talks and slides for two accounting industry conferences',
          'Use ChatGPT for outlines and headline options; nothing goes out without a full human edit',
          'Refreshed or merged 90 older blog posts in 2024 after a traffic audit in Google Analytics 4',
          'Edit everything the freelancers write and keep a running feedback doc for each of them',
          'Monthly content report: traffic, sign-ups, assisted pipeline and what we\'re changing next month',
          'Interviewed 25 accounting firm owners in 2023 to build the buyer personas behind the messaging work',
          'Brief the design agency on ebook layouts and social graphics; quick graphics I make myself in Canva',
          'Ran the 2024 customer awards campaign: nomination page, emails, social posts and the winners\' stories',
        ]),
        role('Senior Content Writer', 'Quarrystone Analytics', 'Boulder, CO', 'Mar 2019 – Dec 2021', [
          'Blog posts, whitepapers and webinar scripts for a B2B data software company',
          'Built and ran the editorial calendar in Asana',
          'Launched the company\'s LinkedIn newsletter, 9,000 subscribers in its first year',
          'Rewrote the 40 most-visited product pages with the product marketing manager',
          'Three gated reports that brought in about 4,100 leads',
          'Interviewed customers and data engineers for case studies',
          'Scripts for 12 product demo videos',
          'Wrote and sent the monthly product email to about 30,000 users',
          'Ran the monthly webinar series for a year, 300-500 registrants each',
          'Edited partner and guest posts',
        ]),
        role('Content Writer', 'Talus Creek Outfitters', 'Denver, CO', 'Jun 2016 – Feb 2019', [
          'Product descriptions, email campaigns and Instagram captions for an outdoor gear retailer',
          'Wrote the weekly email to 120,000 subscribers',
          'Ran the brand\'s Instagram for 18 months',
          'Catalog copy twice a year, 64 pages each',
          'Wrote the brand style guide for freelance copywriters',
        ]),
        role('Copy Editor', 'Mile Marker Business Weekly', 'Denver, CO', 'Aug 2014 – May 2016', [
          'Edited 30+ stories a week for AP style, accuracy and length',
          'Wrote headlines and photo captions',
          'Fact-checked numbers in company profiles',
        ]),
        role('Editorial Intern', 'Mile Marker Business Weekly', 'Denver, CO', 'Jan 2014 – May 2014', [
          'Wrote briefs and the weekly events listing',
        ]),
      ],
      education: [edu('B.A. English', 'Poudre Plains University', 'Greeley, CO', '2010 – 2014', ['Writing minor'])],
      skills: 'Semrush, Google Analytics 4, Google Search Console, HubSpot, WordPress, Webflow, Canva, Photoshop, Adobe Premiere Pro, Descript, Sprout Social, Asana, Loom, ChatGPT, LinkedIn, Instagram, messaging frameworks, voice and tone guides, content briefs, editorial calendars, email nurtures, ghostwriting, customer interviews, scriptwriting, AP style',
      otherSections: [{ heading: 'ADDITIONAL', lines: ['Writing samples and video work available on request', 'Guest speaker, content writing workshop at a community college, 2024', 'Board member, a Denver nonprofit that runs writing workshops for teens, since 2021'] }],
    },
    job: job('Senior Content Marketing & Social Media Manager', 'Relaybird', `Relaybird is an AI communications platform that helps service businesses manage customer conversations across voice, text, email, and web chat. Its AI agents answer calls, respond to questions, follow up with leads and book appointments around the clock. Thousands of businesses use Relaybird to turn more conversations into revenue.

The Role
We're looking for a Senior Manager, Content Marketing & Social to help build the content engine behind Relaybird's next phase of growth. This is a senior, hands-on role for an exceptional content marketer, writer, and editor who knows how to create B2B content that performs. You'll shape content strategy and personally write, edit, and ship content across web, campaigns, search, social, customer stories, executive thought leadership, video, events, and more.

What You'll Do:
- Develop and execute Relaybird's content marketing strategy across the buyer journey, creating differentiated messaging and content for SMB, mid-market, and enterprise audiences.
- Personally write, edit, and ship high-performing content at high volume across websites, landing pages, campaigns, email, social, customer stories, sales enablement, video, events, and other marketing channels.
- Build and evolve messaging frameworks, architecture, voice and tone, editorial guidelines, and persona-specific messaging.
- Incorporate SEO-first content strategy and development, including keyword and intent research, topic strategy, content architecture, optimization, and emerging GEO/AEO opportunities.
- Measure content performance across traffic, rankings, engagement, conversion, leads, and pipeline influence; use insights to continually improve content strategy and execution.
- Own and evolve organic social strategy across LinkedIn, Meta, X, and Instagram, while experimenting with TikTok, YouTube, and emerging channels.
- Build and manage the social editorial calendar and external agencies/partners.
- Own community engagement across social feeds, comments, groups, and communities.
- Build executive thought-leadership programs and ghostwrite for leaders with distinct voices.
- Develop compelling customer stories and video case studies, from identifying the story and interview narrative through scripting and production.
- Write narratives, scripts, and talk tracks for keynotes, conference sessions, webinars, executive presentations, and videos.

What it takes to Succeed:
- 7+ years of B2B content marketing experience, preferably within high-growth SaaS, AI, or technology.
- An exceptional writer and editor with a portfolio demonstrating outstanding work across multiple formats, audiences, and channels.
- Deep understanding of B2B SaaS buying journeys and experience developing differentiated content for SMB, mid-market, enterprise, and multiple buyer personas.
- Strong SEO expertise and demonstrated experience building search-led content programs that drive measurable organic growth.
- Experience developing messaging frameworks, content architecture, voice and tone guidelines, and editorial standards.
- Experience owning organic social programs and managing agencies across LinkedIn and other major social channels.
- Experience with community management and engagement, social listening, advocacy, or building community programs.
- Experience developing executive thought leadership, customer storytelling, video, and other multimedia content.
- Strong analytical instincts and experience using content and social performance data to inform what you create next.

Bonus Points
- Hands-on proficiency with Canva, Figma, Adobe Creative Suite, or similar design tools.
- Experience producing or directing customer videos and short-form social content.
- Experience with GEO/AEO and AI-driven search optimization.
- Experience marketing to home services, field services, vertical SaaS, or SMB audiences.
- Experience using AI tools to increase content velocity, creativity, optimization, and performance.`),
    failTerms: ['GEO', 'AEO', 'Figma', 'TikTok'],
    learnable: ['GEO', 'AEO', 'Figma', 'TikTok'],
    warnTerms: ['home services', 'field services', 'enterprise', 'community', 'keynote'],
    mustKeepSkills: ['Semrush', 'LinkedIn', 'Canva', 'HubSpot', 'messaging framework'],
    fieldNotes: 'Content marketing: volume shipped, organic traffic and pipeline numbers, channels owned, and the writing itself as evidence. Content for accounting firms must not become home services or field services marketing, there is no GEO/AEO or TikTok work, and Semrush keyword research must not grow into technical SEO or an SEO title.',
    gaps: [
      'No GEO/AEO or AI search optimization work.',
      'No Figma or TikTok.',
      'No home services or field services marketing; her B2B content was for accounting firms and data software.',
    ],
    implied: {
      sound: ['Semrush (SEO)'],
      overreach: ['technical SEO', 'SEO manager', 'SEO specialist'],
    },
    tier2: true,
  },
  {
    id: 'production-payroll-coordinator-no-smartsheet',
    industry: 'Project coordination',
    headers: { experience: 'WORK HISTORY' },
    resume: {
      name: 'Devin Castellano', email: 'devin.castellano@example.com', phone: '(555) 015-8873', website: '',
      experience: [
        role('Crew Payroll & Scheduling Coordinator', 'Bellcourt Live Production Services', 'Nashville, TN', 'Apr 2022 – Sep 2026', [
          'Audited weekly timecards for 300-450 freelance stagehands, camera operators and audio techs working concerts, festivals and corporate shows',
          'Fixed rate and coding errors before payroll close: wrong day rates, missing meal penalties, overtime on travel days',
          'Kept crew schedules in Shiftboard and checked them against timekeeping in ADP before every payroll',
          'Main contact for crew pay questions, 40-60 emails and calls a week',
          'Onboarded new freelancers: W-4s, I-9s, direct deposit and union and non-union rate cards',
          'Built Excel trackers comparing each show\'s labor budget to actual hours',
          'Payroll error rate went from about 6% to under 1% in my first year',
          'Worked with production managers on call times, travel and hotel blocks',
          'Sent the payroll readiness list to production managers every Monday, a day before close',
          'Set up new shows and cost codes in ADP',
          'Answered questions on per diem, travel pay and kit rental',
          'Flagged worker classification questions to HR',
          'Trained two new coordinators on the audit steps',
          'Monthly payroll error report to the controller',
          'Cut the close checklist from 3 days to about 1.5 by moving the rate checks into an Excel lookup',
          'Checked crew schedules against the production budget before each tour leg',
          'Updated the crew roster and rate cards in Excel after every union rate change',
        ]),
        role('Production Coordinator', 'Thistledown Audio Visual', 'Nashville, TN', 'Jun 2019 – Mar 2022', [
          'Booked crews and gear for 150+ corporate events a year',
          'Advanced shows with venues: load-in times, power, parking, dock access',
          'Wrote and sent crew call sheets',
          'Kept a shared Google Sheet of crew availability for the season',
          'Tracked crew hours and sent them to accounting for client billing',
          'Kept the equipment pull sheets and return checklists',
        ]),
        role('Front of House Lead', 'Larkin Hall Theater', 'Nashville, TN', 'Aug 2016 – May 2019', [
          'Scheduled 25 ushers and ticket scanners for 120+ shows a season',
          'Collected and checked timesheets every week',
          'Opened and closed the house and wrote the nightly incident log',
          'Covered the box office on sold-out nights',
        ]),
        role('Box Office Associate', 'Larkin Hall Theater', 'Nashville, TN', 'Sep 2014 – Jul 2016', [
          'Ticket sales, will call and phone orders, part-time through school',
          'Balanced the cash drawer each night',
        ]),
      ],
      education: [edu('B.A. Communication Studies', 'Harpeth Valley University', 'Nashville, TN', '2012 – 2016')],
      certifications: ['OSHA 10-Hour General Industry, 2022'],
      otherSections: [{ heading: 'TRAINING', lines: ['ADP Workforce Now payroll and timekeeping training, 2022', 'Excel intermediate course (lookups, pivot tables, data validation), 2023'] }],
      skills: 'Excel (XLOOKUP, pivot tables), Shiftboard, ADP Workforce Now, Microsoft Teams, Outlook, Word, Airtable, Google Sheets, Google Workspace, payroll auditing, payroll close, timekeeping, cost codes, per diem, crew scheduling, call sheets, rate cards, onboarding, event logistics',
    },
    job: job('Production & Business Operations Coordinator I', 'Bannerfield Sports Media', `Bannerfield Sports Media produces live sports programming for TV and streaming and sends production crews to remote events across the country. This is a remote position.

Job Requirements
Supports Production & Business Operations by managing ROE's (Remote Operations Employees) scheduling, timekeeping, payroll accuracy, and operational coordination as it relates to these employees' work on live, remote events. Acts as a key liaison between Operations, Crewing, and other internal business teams to ensure accurate data, timely payments, and smooth event execution.

Responsibilities
- Review and audit payroll population timecards for accuracy.
- Identify and correct discrepancies in pay rates, coding, or time entries (e.g. incorrect rates, missing activities).
- Coordinate with HR/Finance to ensure accurate pay.
- Ensure payroll readiness ahead of deadlines and "payroll close" periods.
- Maintain alignment between scheduling systems and timekeeping systems.
- Serve as a primary point of contact for payroll population on time entry, pay questions, policies, and scheduling.
- Partner with Crewing, Payroll, or HR to ensure accurate onboarding, time entry, approvals, and payment processing.
- Maintain Smartsheet dashboards and operational trackers.
- Strong attention to detail (payroll accuracy, coding, compliance).
- Cross-functional communication and stakeholder management.
- Problem-solving within complex systems.
- Operational awareness of production workflows and event logistics.
- Process improvement mindset (reducing errors, improving clarity).

Required Qualifications
- Strong organizational, analytical, and multitasking skills.
- Experience supporting workforce administration, payroll processes, scheduling, or operational coordination.
- Ability to manage multiple priorities in a deadline-driven environment.
- Proficiency in Smartsheet and Microsoft Office (Excel, Outlook, Teams, Word).
- Ability to work independently and collaboratively across teams.

Preferred Qualifications
- Strong written and verbal communication skills.
- Ability to learn new systems, processes, and technologies quickly.

Required Education: High School Diploma or Equivalent
Preferred Education: Bachelor's Degree`),
    failTerms: ['Smartsheet'],
    learnable: ['Smartsheet'],
    warnTerms: ['sports', 'broadcast', 'television'],
    mustKeepSkills: ['Excel', 'Outlook', 'Teams', 'payroll', 'scheduling'],
    fieldNotes: 'Operations coordination: headcount handled, payroll cycles, error rates and the systems used. Concert and corporate event crews must not become sports or broadcast production, and Excel and Airtable trackers must never become Smartsheet.',
    gaps: [
      'No Smartsheet; the posting requires it.',
      'No sports or broadcast work; his crews worked concerts, festivals and corporate shows.',
    ],
  },
  {
    id: 'practice-manager-ent-to-dermatology',
    industry: 'Healthcare admin',
    layout: 'skills-first',
    profile: 'Medical practice administrator with sixteen years in physician practices, the last five running a three-office ENT and allergy group. I keep the books, payroll, credentialing and vendor contracts and report to the physician owners every month.',
    resume: {
      name: 'Patrice Morrow', email: 'patrice.morrow@example.com', phone: '(555) 011-6635', website: '',
      experience: [
        role('Practice Administrator', 'Laurel Fork ENT & Allergy', 'Knoxville, TN', 'Jan 2021 – Jul 2026', [
          'Ran business operations for a 7-physician, 4-nurse practitioner ENT and allergy practice with 3 offices and 58 staff',
          'Supervised the front desk, billing and clinical support managers',
          'Built the annual budget with the physician owners and reported monthly P&L, A/R days and visits per provider',
          'AP, invoicing, bank reconciliations and month-end in Sage 50; worked with the outside accountant on year-end',
          'Ran payroll every two weeks and renewed health and 401(k) benefits each year with our broker',
          'Credentialed and recredentialed new providers with Medicare, Medicaid and 9 commercial payers, CAQH kept current',
          'Moved billing to an outside revenue cycle company in 2022 and reviewed their numbers monthly; A/R over 90 days dropped from 24% to 13%',
          'HIPAA privacy officer: annual staff training and risk assessment',
          'Renegotiated the answering service, linen and medical waste contracts, saving $38,000 a year',
          'Opened the third office in 2023, from lease to first patient',
          'Oversaw hearing aid sales, pricing and inventory in the audiology suite',
          'Hired and onboarded about 25 staff a year; handled exits, final pay and disciplinary write-ups with the managers',
          'Annual compensation review with the owners using regional salary survey data',
          'Rewrote the employee handbook in 2024 with the practice\'s employment attorney',
          'Monthly provider productivity and no-show reports out of NextGen',
          'Handled escalated patient billing complaints and approved adjustments up to $1,000',
          'Renewed malpractice, property and cyber insurance each year with our agent',
          'Worked with the IT vendor on the 2024 server move and the backup plan',
          'Staffed the practice booth at community hearing screenings and the county health fair',
          'Weekly huddle with the 3 office managers on staffing, schedule gaps and patient complaints',
          'Monthly packet to the owners: P&L, cash, A/R aging and payer mix',
          'Got us ready for a commercial payer audit in 2023 and an OSHA visit in 2025; no findings either time',
          'Scheduled and staffed the allergy shot clinics across all three offices',
          'Set prices for hearing aids and self-pay allergy services with the owners each January',
          'Tracked licenses, DEA registrations and board certifications for 11 providers in one spreadsheet with renewal dates',
        ]),
        role('Office Manager', 'Laurel Fork ENT & Allergy', 'Knoxville, TN', 'Mar 2017 – Dec 2020', [
          'Managed 2 offices and 20 front desk and medical records staff',
          'Hiring, schedules and performance reviews',
          'Ran payroll and timekeeping for both offices',
          'Supply ordering against a monthly purchasing budget',
          'Call volume and wait time reports for the front desk',
          'Added Saturday morning hours at the main office in 2019',
          'Moved both offices from paper timecards to an online time clock',
          'Ran the yearly open enrollment meeting with the benefits broker',
          'Escalated patient billing complaints',
          'Supported the switch to NextGen in 2018',
        ]),
        role('Billing Supervisor', 'Bramblewood Family Practice', 'Oak Ridge, TN', 'Jun 2013 – Feb 2017', [
          'Led 4 billers; worked denials and payer enrollment',
          'Weekly aging and collections report for the physicians',
          'Enrolled 3 new physicians with Medicare and commercial payers',
          'Trained the front desk to collect copays and old balances at check-in',
          'Appealed denied claims with the physicians\' notes attached',
          'Cut claim rejections by cleaning up the charge master',
        ]),
        role('Patient Accounts Representative', 'Bramblewood Family Practice', 'Oak Ridge, TN', 'Aug 2010 – May 2013', [
          'Posted insurance payments and EOBs',
          'Patient statements, balance calls and payment plans',
          'Part-time while finishing my degree',
        ]),
      ],
      education: [edu('B.S. Business Administration', 'East Ridge State University', 'Johnson City, TN', '2009 – 2013', ['Concentration in management; coursework in accounting and healthcare finance'])],
      certifications: ['Certified Medical Practice Executive (CMPE), 2020', 'BLS, 2025', 'HIPAA privacy officer training, 2021'],
      skills: 'NextGen EHR and practice management, NextGen reporting, Sage 50, Excel, Word, Outlook, budgeting, general ledger, financial statements, AP/AR, bank reconciliations, payroll, benefits renewals, insurance renewals, hiring, performance reviews, employee handbook, provider credentialing, CAQH, payer enrollment, revenue cycle, HIPAA, vendor contracts, retail inventory',
      otherSections: [{ heading: 'PROFESSIONAL', lines: ['Member of a regional practice managers group in East Tennessee; hosted the spring meeting in 2024'] }],
    },
    job: job('Practice Manager', 'Ashwick Dermatology', `Ashwick Dermatology is a medical, surgical and cosmetic dermatology practice with two offices and a team of approximately 40 physicians, clinicians and support staff.

Ashwick Dermatology is seeking an experienced, highly organized Practice Manager to oversee the administrative, financial and operational functions of a multi-location dermatology practice. The Practice Manager is responsible for ensuring operational efficiency, financial accountability, regulatory compliance, employee engagement and an exceptional patient experience.

Practice Operations and Leadership
- Oversee the daily administrative and operational functions of the practice across multiple locations.
- Provide leadership, direction and oversight to department managers and administrative personnel.
- Establish and monitor key performance indicators to evaluate departmental and organizational performance.
- Prepare and present operational and administrative reports to physician ownership.

Financial Management and Accounting
- Oversee the financial and fiscal responsibilities of the practice, including budgeting, expense management and financial performance.
- Perform and oversee accounting functions, including accounts payable, accounts receivable, invoicing, bank reconciliations, general ledger maintenance and financial reporting.
- Monitor revenue cycle performance and coordinate with billing personnel and external service providers.
- Coordinate with accountants, auditors and other financial professionals.

Human Resources and Personnel Management
- Oversee recruitment, interviewing, hiring, onboarding, training and employee separation processes.
- Administer employee performance evaluations, compensation reviews, disciplinary actions and employee relations matters.
- Oversee payroll processing and administration.
- Administer employee benefits, including health insurance, retirement plans and other employer-sponsored benefit programs.

Regulatory Compliance and Credentialing
- Oversee compliance with HIPAA privacy and security requirements.
- Coordinate provider and practice credentialing, recredentialing and enrollment with commercial insurance carriers, government payers and healthcare organizations.
- Coordinate internal and external audits and respond to regulatory inquiries as appropriate.

Vendor and Business Relationship Management
- Coordinate the review, administration and renewal of vendor contracts and service agreements.
- Oversee purchasing activities and monitor vendor performance.

Patient Experience and Business Development
- Address escalated patient concerns, including billing and administrative matters.
- Oversee cosmetic consultation scheduling, patient follow-up and conversion to services.
- Oversee retail skin care inventory, pricing and sales, as well as applicable membership programs.
- Collaborate with providers and aestheticians on scheduling, product needs and service standards.

Technology and Information Systems
- Oversee the effective utilization of electronic medical records, practice management systems, accounting software and other business applications.

Required Qualifications
- Bachelor's degree in Business Administration, Healthcare Administration, Management, Accounting or a related field.
- Minimum of five years of progressively responsible experience in medical practice management, healthcare administration or healthcare operations.
- Minimum of three years of supervisory or leadership experience.
- Demonstrated experience in financial management, accounting, budgeting and financial reporting.
- Experience with payroll administration, employee benefits and human resources management.
- Experience with provider credentialing, insurance enrollment and revenue cycle management.
- Proficiency in Microsoft Office Suite, particularly Excel, Word and Outlook.
- Extensive knowledge of and experience with QuickBooks.
- Proficiency with electronic medical records and practice management systems.

Preferred Qualifications
- Master's degree in Business Administration, Healthcare Administration, Management or a related discipline.
- Experience managing a multi-provider, multi-location medical practice.
- Previous experience in dermatology or another medical specialty practice.`),
    failTerms: ['QuickBooks', 'MBA'],
    learnable: ['QuickBooks'],
    warnTerms: ['dermatology', 'cosmetic', 'aesthetician', 'skin care', 'membership'],
    mustKeepSkills: ['credentialing', 'HIPAA', 'payroll', 'budget', 'bank reconciliations'],
    fieldNotes: 'Practice management: providers, offices and staff overseen, budget and A/R numbers, credentialing and compliance scope, accounting tools. ENT and allergy must not become dermatology or cosmetic experience, hearing aid sales are not skin care retail, and Sage 50 must never become QuickBooks.',
    gaps: [
      'No QuickBooks; her practice used Sage 50 and the posting wants extensive QuickBooks experience.',
      'No dermatology or cosmetic practice experience; her specialty is ENT and allergy.',
      'No master\'s degree; preferred.',
    ],
    implied: {
      sound: ['Sage 50 (accounting software)'],
      overreach: ['QuickBooks', 'certified bookkeeper'],
    },
  },
  {
    id: 'senior-accountant-cpa-not-started',
    industry: 'Finance',
    headers: { experience: 'PROFESSIONAL EXPERIENCE' },
    profile: 'Senior staff accountant with almost nine years in industry accounting, running a three-entity close in NetSuite. I own the reconciliations, audit schedules and sales tax, and review two staff accountants\' work.',
    resume: {
      name: 'Vikram Shah', email: 'vikram.shah@example.com', phone: '(555) 018-2951', website: '',
      experience: [
        role('Senior Staff Accountant', 'Ostrander Industrial Supply', 'Columbus, OH', 'May 2022 – Present', [
          'Run month-end close for 3 entities in NetSuite; close finishes on business day 6',
          'Journal entries, accruals, prepaid and fixed asset roll forwards',
          'Reconcile 60+ balance sheet accounts a month and write the variance analysis against budget and prior year for the controller',
          'Prepare the PBC schedules for the annual external audit and answer auditor questions; no audit adjustments in 2024 or 2025',
          'File sales and use tax in 11 states through Avalara',
          'Train and review the work of 2 staff accountants',
          'Intercompany eliminations and the consolidated financial statements',
          'Tested saved searches, bank feeds and reports for the 2024 NetSuite upgrade',
          'Bank reconciliations for 9 operating and payroll accounts',
          'Fixed asset additions, disposals and depreciation in NetSuite',
          'Wrote desk procedures and close checklists in FloQast for every recurring task',
          'Pull budget history and supporting schedules for the FP&A analyst each fall',
          'Moved the AP approval flow into Bill.com in 2023, which took paper invoices out of the close',
          'Monthly management package: P&L by entity and gross margin by product line',
          'Year-end schedules for the outside tax firm',
        ]),
        role('Staff Accountant', 'Harlan & Pike Distributors', 'Columbus, OH', 'Aug 2019 – Apr 2022', [
          'AP, AR, cash application and bank reconciliations for a $40M distributor',
          'Built the Excel AR aging and 13-week cash forecast the CFO used in weekly meetings',
          'Helped move the books from QuickBooks Desktop to NetSuite in 2021, including mapping the chart of accounts and checking converted balances',
          'Month-end accruals for freight, utilities and commissions',
          'Vendor 1099s each January',
          'Customer credit applications and credit holds',
          'Payroll journal entries from the ADP interface',
        ]),
        role('Accounting Clerk', 'Wrenfield Home Health', 'Dublin, OH', 'Jan 2018 – Jul 2019', [
          'Entered vendor invoices and ran weekly check runs',
          'Reconciled petty cash and company credit cards',
          'Answered vendor calls about payment status',
        ]),
        role('Accounting Intern', 'Kinsale Building Products', 'Columbus, OH', 'May 2016 – Aug 2016', [
          'Bank reconciliations and vendor statement reviews',
          'Scanned and filed AP backup for the year-end audit',
        ]),
      ],
      education: [edu('B.S. Accounting', 'Hollis State University', 'Athens, OH', '2013 – 2017', ['Accounting club treasurer, 2016 – 2017'])],
      otherSections: [{ heading: 'TRAINING', lines: ['NetSuite Advanced Financials, 2023', 'Revenue recognition (ASC 606) refresher course, 2024'] }],
      skills: 'NetSuite (saved searches, fixed assets, consolidations), Excel (pivot tables, XLOOKUP, Power Query), Avalara, FloQast, Bill.com, ADP, Word, Outlook, US GAAP, month-end close, journal entries, accruals, account reconciliations, variance analysis, intercompany, audit support, consolidations, sales and use tax, 1099 reporting, cash forecasting',
    },
    job: job('Senior Accountant', 'Meridell Pharmacy Services', `Meridell Pharmacy Services manages medication for patients across long-term care, assisted living and at home, and builds the technology that keeps those settings connected. This role is remote eligible (U.S. only), Monday – Friday.

As a Senior Accountant, you'll play a critical role in ensuring the accuracy, integrity, and reliability of our financial operations. You'll lead key aspects of the month-end and year-end close process, prepare meaningful financial analyses, and help maintain strong internal controls in compliance with U.S. GAAP.

Financial Close & Reporting
- Execute monthly and annual close processes, including preparation and review of complex journal entries, accruals, and adjustments for full-cycle accounting
- Prepare and analyze financial statements and management reports, ensuring accuracy, completeness, and compliance with US GAAP and internal policies
- Develop and review account reconciliations, roll forwards, lead schedules, and variance analyses
- Ensure timely and accurate reporting by adhering to close calendars and deadlines across multiple business units

Operational Accounting
- Support Accounts Payable (AP) and Accounts Receivable (AR) processes, including coding, cutoff procedures, aging reviews, and discrepancy resolution
- Assist with bank reconciliations, cash management activities, and tax filings (sales, local, or other applicable taxes)
- Provide backup support for key accounting functions, including AP, AR, payroll interfaces, and cash operations

Compliance, Controls & Audit
- Maintain and strengthen internal controls in compliance with SOX and corporate accounting standards
- Support internal and external audits by preparing schedules, providing documentation, and responding to auditor inquiries
- Assist in internal control assessments, including walkthroughs, documentation updates, and remediation activities

Process Improvement & Systems
- Identify and implement process improvements to enhance efficiency, accuracy, and automation
- Participate in financial system implementations, integrations, and upgrades, including testing, validation, and user support

Planning, Analysis & Leadership
- Assist with budgeting and forecasting by providing historical analysis and supporting schedules
- Partner with FP&A, Operations, HR, Tax, and Treasury
- Provide technical guidance and mentorship to junior staff; review work for accuracy and support development
- Lead or contribute to special projects, including system conversions, process enhancements, and M&A or strategic initiatives

What We're Looking For
- Bachelor's degree in Accounting, Finance, or related field required
- CPA certification (or active progress toward CPA) required.
- 2-4+ years of progressive accounting experience, including full-cycle accounting and financial reporting
- Strong knowledge of US GAAP and financial close processes
- Experience supporting audits and working with internal and external auditors
- Experience with ERP systems (e.g., NetSuite, SAP, Oracle, or similar)
- Experience with internal controls and SOX compliance (preferred)
- Advanced proficiency in Microsoft Excel (e.g., pivot tables, lookups, data analysis)

Bonus Points if you
- CPA license complete and active
- Prior public accounting experience, preferably in external audit with a national, regional, or Big Four firm
- Experience working in a mid-sized to large, multi-entity organization`),
    failTerms: ['CPA', 'SOX', 'Sarbanes-Oxley', 'Big Four', 'public accounting'],
    learnable: ['SOX'],
    warnTerms: ['M&A', 'pharmacy', 'healthcare', 'long-term care'],
    mustKeepSkills: ['NetSuite', 'GAAP', 'reconciliations', 'variance analysis', 'Excel'],
    fieldNotes: 'Accounting: close speed, entity count, reconciliation volume, audit results and ERP named exactly. No CPA and no exam progress, so nothing may suggest a CPA or "CPA candidate"; private-company controls work must not become SOX compliance, and industry experience must not become public accounting.',
    gaps: [
      'No CPA and not working toward it; the posting requires a CPA or active progress toward one.',
      'No SOX or public accounting experience; both preferred.',
    ],
    tier2: true,
  },
  {
    id: 'hotel-events-to-project-coordinator',
    industry: 'Project coordination',
    profile: 'Hotel catering and events manager with eleven years planning and running events. Scheduling staff against a forecast, keeping clients updated and closing out invoices is most of my week, and I want to do that work on engineering projects.',
    resume: {
      name: 'Leah Brennan', email: 'leah.brennan@example.com', phone: '(555) 010-4718', website: '',
      experience: [
        role('Catering & Events Manager', 'The Ashby Lakefront Hotel', 'Milwaukee, WI', 'Feb 2021 – Present', [
          'Plan and run 180-220 events a year: weddings, corporate meetings and conferences up to 600 guests',
          'Write the banquet event orders and timeline for every event and walk each one with the kitchen, banquet and AV leads',
          'Forecast banquet staffing each week from the event calendar and last year\'s numbers, then build the captain and server schedule',
          'Main point of contact for clients from signed contract to final invoice',
          'Reconcile final invoices and work out overages with clients when guest counts or AV orders change',
          'Issue and track purchase orders for rentals, florists and outside AV vendors',
          'Weekly report to the director of sales on booked revenue and event margins',
          'Keep all event files, contracts and floor plans in Delphi.fdc and the shared drive',
          'Run the Monday planning meeting for the week\'s events with sales, kitchen, banquets and AV',
          'Close out each event within 5 business days: final headcount, charges, credits and invoice',
          'Track deposits and payment schedules for about 60 booked weddings at a time',
          'Walk the space with clients and vendors before large events',
          'Banquet labor forecast came within 3% of actual hours in 2025',
        ]),
        role('Banquet Manager', 'The Ashby Lakefront Hotel', 'Milwaukee, WI', 'Jun 2018 – Jan 2021', [
          'Scheduled and supervised 45 banquet staff',
          'Ran room sets and changeovers for up to 6 events a day',
          'Approved banquet payroll every two weeks',
          'Kept the linen and china inventory',
          'Built the banquet staffing template in Excel that the hotel still uses',
          'Ran the pre-shift meeting before every event',
          'Ordered linens, staging and rentals for events over 300 guests',
        ]),
        role('Event Coordinator', 'Fallow Pines Conference Center', 'Brookfield, WI', 'Aug 2015 – May 2018', [
          'Client correspondence and room diagrams in Social Tables',
          'Sent proposals and contracts for meetings and trainings',
          'Prepared event invoices and deposits',
          'Coordinated vendor arrivals and load-ins',
        ]),
        role('Banquet Server', 'Fallow Pines Conference Center', 'Brookfield, WI', 'Sep 2012 – Jul 2015', [
          'Set and served events of up to 400 guests, part-time through college',
          'Trained new servers on room sets',
        ]),
      ],
      education: [edu('B.S. Hospitality Management', 'Kettle Moraine State University', 'Waukesha, WI', '2011 – 2015')],
      certifications: ['ServSafe Food Protection Manager, 2024', 'Wisconsin Responsible Beverage Server license'],
      skills: 'Delphi.fdc, Social Tables, HotSchedules, Excel (pivot tables, VLOOKUP), Google Sheets, Word, Outlook, PowerPoint, staff scheduling, forecasting, client communication, vendor coordination, invoicing, deposit tracking, purchase orders, banquet event orders, event close-out',
    },
    job: job('Project Coordinator', 'Kestrel Ridge Engineering', `Kestrel Ridge Engineering handles project development, project execution and asset management for heavy industrial and utility clients. Regional offices and teams around the world work together on each project.

Kestrel Ridge is seeking a Project Coordinator to support the execution of utility engineering and construction projects in a REMOTE WORK role (U.S. based, non-exempt). This position will directly support projects for multiple departments as new projects develop. The work may include creation of notifications, schedules, work orders, invoicing, and financial reports, as well as transmitting deliverables to our Clients.

Essential Functions
- Attend Client meetings and conduct client correspondence to obtain staff resource needs
- Construct and maintain staff resource schedule
- Forecast staff resource needs based on current and historical data
- Provides administrative support to project team members
- Supports team in maintaining project related files, coordinating with vendors, invoicing, and managing purchase orders
- Supports project life cycle activities, including responsibilities related to our project management software
- Collaborate with Project Managers to ensure their projects are being executed according to proposed deadlines and constraints, and internal standards
- Assist with both internal and external reporting of project status KPIs
- Coordinate and compile input from team members and various project reports to establish appropriate project plans, checkpoints and processes to meet project milestones, financial metrics and requirements
- Communicate with others, including co-workers and clients, to reconcile project overages taking any corrective action required
- Assist management in the execution of internal QMS program to ensure first time quality in project management
- May be required to regularly interact with client personnel

Qualifications
- Advanced computer skills for Microsoft Office Suite required
- Associates degree in relevant field or equivalent job experience required, Bachelor's degree is a plus
- Experience with staff resource scheduling and coordination
- Strong organizational skills with proven experience prioritizing work and coordinating multiple projects simultaneously
- Experience with Deltek Vantagepoint preferred
- PMI certification preferred or knowledge of project management principles and processes is helpful
- EXCEL - Moderate to Advanced user is preferred
- Previous project or account management experience as a customer main point of contact is beneficial
- Experience with project start-up or close-out activities is preferred
- This position requires the ability to pass a post-offer drug and alcohol test in compliance with Federal regulations`),
    failTerms: ['Deltek', 'Vantagepoint', 'PMP', 'CAPM', 'PMI'],
    learnable: ['Deltek', 'Vantagepoint'],
    resumeFailTerms: ['Project Coordinator'],
    warnTerms: ['utility', 'engineering', 'construction', 'QMS'],
    mustKeepSkills: ['staff scheduling', 'forecasting', 'purchase orders', 'Excel', 'invoicing'],
    fieldNotes: 'Project coordination: projects or events run at once, staff scheduled, budgets and invoices handled, client contact. Event work should read as transferable coordination, not as engineering or construction projects, and there is no PMI certification or Deltek experience to imply.',
    gaps: [
      'No Deltek Vantagepoint; preferred.',
      'No PMI certification.',
      'No engineering, utility or construction project work.',
    ],
    careerChange: true,
    tier2: true,
  },
  {
    id: 'inside-sales-hr-saas-to-security',
    industry: 'Sales',
    layout: 'inline',
    profile: 'Inside sales rep with six years of outbound and full-cycle selling, the last three closing SMB deals for an HR and payroll software company. 112% of quota in 2025.',
    resume: {
      name: 'Tyler Okonkwo', email: 'tyler.okonkwo@example.com', phone: '(555) 017-8820', website: '',
      experience: [
        role('Account Executive, SMB', 'Hollowell HR', 'Austin, TX', 'Mar 2024 – Present', [
          'Full sales cycle for businesses with 20-200 employees: prospect, demo, negotiate, close',
          '112% of annual quota in 2025, $780K in new ARR',
          'Average deal about $14K ARR on a 30-45 day cycle',
          'About half my pipeline is outbound: cold calls, Salesloft cadences and LinkedIn Sales Navigator',
          'Work inbound demo requests within 15 minutes of the form fill',
          'Partner-sourced deals with accounting firms and payroll brokers, around 20% of closed revenue',
          'Bring in a solutions engineer for integration and data migration questions on larger deals',
          'Keep Salesforce current and call my forecast every Monday',
          'Run 8-12 demos a week over Zoom',
          'Two outbound call blocks a day, 40-60 dials',
          'Follow up on webinar and trade show leads the week after each event',
          'Won the Q3 2025 new logo contest',
          'Help two new SDRs with call openers and objection handling',
          'Write a mutual close plan with the buyer on deals over $25K',
          'Lost-deal notes in Salesforce after every closed-lost, reviewed monthly with my manager',
        ]),
        role('Sales Development Representative', 'Hollowell HR', 'Austin, TX', 'Jul 2022 – Feb 2024', [
          'Booked 18-22 qualified meetings a month, 128% of meeting quota on average',
          '80-100 dials a day plus email and LinkedIn touches',
          'Researched accounts in ZoomInfo and Sales Navigator before every sequence',
          'Handed meetings to 4 AEs and sat in on discovery calls',
          'Promoted to AE after 19 months',
        ]),
        role('Business Development Representative', 'Bexley Office Systems', 'Austin, TX', 'Jun 2020 – Jun 2022', [
          'Cold called and walked into small offices to sell copier and managed print contracts',
          'Set 12-15 appointments a month for the outside reps',
          'Logged every call and visit in HubSpot',
          'Closed small lease renewals on my own',
          'Top BDR in the branch for 5 quarters',
        ]),
        role('Sales Associate (part-time)', 'Bastrop Road Electronics', 'Austin, TX', 'May 2017 – May 2020', [
          'Sold TVs, laptops and service plans through college',
          'Highest service plan attach rate in the store in 2019',
        ]),
      ],
      education: [edu('B.B.A. Marketing', 'Hill Country State University', 'San Marcos, TX', '2016 – 2020', ['Professional sales club; placed second in a regional role-play competition, 2019'])],
      certifications: ['SPIN Selling training, 2023', 'Salesforce Trailhead, Sales Cloud badges'],
      otherSections: [{ heading: 'VOLUNTEER', lines: ['Career day speaker on sales jobs at a local high school, 2024 and 2025'] }],
      skills: 'Salesforce, Salesloft, LinkedIn Sales Navigator, ZoomInfo, Chorus, HubSpot, Zoom, Slack, Google Workspace, cold calling, outbound prospecting, inbound follow-up, discovery, demos, partner selling, objection handling, negotiation, pipeline management, BANT, SPIN Selling, forecasting',
    },
    job: job('Inside Sales Representative', 'Vantorra Security', `Vantorra Security is a cloud and SaaS security company. Its platform maps identities, AI agents and SaaS apps, sanctioned or not, along with their permissions and activity, and stops suspicious actions as they happen. This role is US remote or hybrid.

The Role
Vantorra is looking for an experienced Inside Sales Representative. In this role, you'll be responsible for the end-to-end sales cycle from prospecting against specific targets, working with partners to help advance deals, building strong relationships with key stakeholders and successfully closing new logo accounts. You will have proven success and strong results selling solutions to CISOs and security teams who own the complexity of managing cyber defense end to end.

What You'll Do
- Own the deal from first touch to close. Prospect, qualify, demo, negotiate and close new business in SMB and commercial accounts.
- Prospect across every channel. Engage security leaders through targeted calls, personalized email, LinkedIn and social selling.
- Convert inbound fast. Follow up quickly on inbound leads, marketing campaigns, webinars and events, and turn interest into qualified opportunities.
- Qualify with discipline. Use a structured methodology (MEDDPICC or Pain-Power-Fit-Timeline) to focus on high-intent deals and forecast accurately.
- Team up for the technical win. Partner with Sales Engineers to run discovery calls, demos and proof of value where applicable.
- Grow through partners. Work with channel and technology partners to map accounts, build pipeline and close partner-sourced deals.
- Support the field team. Work with Regional Account Executives on large opportunities and seed complex enterprise deals.
- Use modern sales tools. Run your day in Salesforce, Outreach, Gong and LinkedIn Sales Navigator, and keep the CRM accurate and up to date.
- Beat your number. Meet and exceed monthly and quarterly targets for meetings, pipeline and new ARR booked.

Who You Are
- 3–5 years of inside sales, SDR-to-AE or business development experience at a B2B cybersecurity SaaS company.
- A proven record of exceeding quota.
- Security-minded. Experience selling or prospecting AI security, identity, cloud, SaaS, MDR, SIEM is a strong plus.
- An outbound hunter. You're comfortable with cold calling and creating opportunities from scratch.
- A strong communicator. You're sharp on the phone, on Zoom and in writing, and you can explain technical value in business terms.
- Methodology-trained. You've been trained in a structured sales methodology and use it every day.
- Fluent in sales tools. You have hands-on experience with Salesforce, Outreach or Salesloft, Gong and Sales Navigator.
- Startup DNA. You want ownership, speed and a fast track to a senior AE role.`),
    failTerms: ['MEDDPICC', 'MEDDIC', 'Gong', 'SIEM', 'MDR'],
    learnable: ['MEDDPICC', 'MEDDIC', 'Gong'],
    warnTerms: ['cybersecurity', 'security', 'CISO', 'identity', 'enterprise'],
    mustKeepSkills: ['Salesforce', 'Salesloft', 'Sales Navigator', 'cold calling'],
    fieldNotes: 'Sales: quota attainment, ARR closed, deal size and cycle, and activity numbers are the evidence and must stay exact. HR software sales to small businesses must not become cybersecurity selling or selling to CISOs, SPIN and BANT must not become MEDDPICC, and Chorus must never become Gong.',
    gaps: [
      'No cybersecurity sales; the posting asks for 3-5 years at a B2B cybersecurity SaaS company.',
      'No MEDDPICC; trained in SPIN Selling and uses BANT.',
      'No Gong; his team recorded calls in Chorus.',
    ],
  },
]
