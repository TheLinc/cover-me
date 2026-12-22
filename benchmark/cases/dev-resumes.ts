import { edu, role, type Spec } from '../../extension/eval/industry-cases'

export type DevResume = Pick<Spec, 'resume' | 'profile' | 'layout' | 'headers'> & Partial<Pick<Spec, 'fieldNotes'>>

export const DEV_RESUMES: Record<string, DevResume> = {
  'business-analyst-missing-cert': {
    profile: 'Operations analyst who turns messy order and claims data into reports people use. Writes SQL, builds Power BI dashboards, maps processes and gathers requirements from department leads, then tracks the work through to delivery.',
    resume: {
      name: 'Priya Natarajan', email: 'priya.natarajan@email.com', phone: '(555) 318-4402', website: '',
      experience: [
        role('Operations Analyst', 'Northgate Distribution', 'Columbus, OH', 'Apr 2021 – Present', [
          'Built Power BI dashboards tracking on-time delivery for 14 regional warehouses',
          'Wrote SQL queries against the order database to find root causes of late shipments, cutting late orders from 9% to 5%',
          'Documented as-is and to-be processes for the returns workflow and presented recommendations to the VP of Operations',
          'Gathered requirements from 6 department leads for a new carrier scheduling tool and tracked delivery in Jira',
          'Wrote user stories and acceptance criteria for the carrier scheduling tool and tested each release with warehouse supervisors before go-live',
          'Ran weekly working sessions with transportation, customer service and finance to agree on one definition of an on-time order',
          'Replaced 11 emailed Excel reports with a single Power BI workspace, saving regional managers about 6 hours a week',
          'Built a returns cost model in Excel that showed $340,000 a year in avoidable restocking fees, which funded the returns process change',
          'Drew swimlane process maps in Visio for receiving, putaway and returns, used to train 40 new warehouse staff',
          'Set up data quality checks in SQL that flag missing carrier codes each morning, cutting manual fixes by about 70%',
          'Answer ad hoc data requests from sales and finance, about 15 a month',
        ]),
        role('Junior Analyst', 'Brightline Insurance Services', 'Columbus, OH', 'Jun 2019 – Mar 2021', [
          'Maintained weekly claims volume reports in Excel for 3 underwriting teams',
          'Reconciled policy data between two systems, resolving 1,200 mismatched records',
          'Built pivot table summaries of claim turnaround times for the monthly operations review',
          'Wrote step-by-step guides for the reconciliation process so two other analysts could cover it',
          'Pulled data for underwriting managers from the policy system using saved report templates',
        ]),
      ],
      education: [edu('B.S. Business Administration', 'Ohio State University', 'Columbus, OH', '2015 – 2019', [
        'Concentration in operations management',
        'Capstone: redesigned the order intake process for a local furniture maker, cutting order entry errors by a third',
      ])],
      certifications: [
        'Microsoft Certified: Power BI Data Analyst Associate — 2022',
      ],
      skills: 'SQL, Power BI, Excel (pivot tables, VLOOKUP), Jira, process mapping, requirements gathering, Visio, user stories, acceptance testing, stakeholder workshops, data quality checks, root cause analysis',
    },
  },

  'sales-ae-midmarket-to-enterprise': {
    profile: 'Account executive who closes new mid-market business and builds most of his own pipeline. Over quota in 2023 and 2024, with a weekly forecast in Salesforce that the sales director plans from.',
    resume: {
      name: 'Marcus Webb', email: 'marcus.webb.sales@email.com', phone: '(555) 640-2291', website: 'linkedin.com/in/marcuswebb',
      experience: [
        role('Account Executive', 'Paylane', 'Chicago, IL', 'Feb 2022 – Present', [
          'Closed $1.4M in new annual recurring revenue in 2024, 118% of quota',
          'Ran full sales cycles for mid-market companies with 50-500 employees, average deal size $38,000',
          'Built pipeline through Outreach sequences and LinkedIn, sourcing 40% of closed opportunities',
          'Kept Salesforce forecasts current and presented pipeline reviews to the sales director weekly',
          'Closed $1.1M in new ARR in 2023, 106% of quota, in his first full year as an AE',
          'Average sales cycle of 54 days, from first discovery call to signed order form',
          'Largest deal: a $96,000 annual contract with a 420-employee staffing firm, signed off by its CFO, controller and head of IT',
          'Ran product demos and built business cases showing time saved in payroll and accounts payable',
          'Worked with the solutions consultant on integration questions and with legal on redlines',
          'Handed each new customer to onboarding with a written account plan; 92% of his 2023 customers renewed',
          'Reviewed calls in Gong with two newer AEs each month and shared the discovery questions that worked',
          'Prospected into 120 named accounts in the Midwest each quarter alongside inbound leads',
          'Won back 6 lost prospects in 2024 by re-engaging them after their contracts with a competitor came up for renewal',
        ]),
        role('Sales Development Representative', 'Paylane', 'Chicago, IL', 'Jun 2020 – Jan 2022', [
          'Booked 25+ qualified meetings a month through cold calls and email',
          'Promoted to Account Executive after 19 months',
          'Made 60-80 calls a day to finance and operations leaders at companies with 50-500 employees',
          'Ranked first of 9 SDRs for meetings held in Q3 2021',
          'Wrote two Outreach sequences for the accounting firm segment that the team still uses',
        ]),
      ],
      education: [edu('B.A. Economics', 'University of Illinois Chicago', 'Chicago, IL', '2016 – 2020', [
        'Worked 20 hours a week at the campus call center raising alumni donations',
      ])],
      skills: 'Salesforce, Outreach, Gong, LinkedIn Sales Navigator, discovery calls, negotiation, pipeline management, forecasting, product demos, business cases, account planning, cold calling, contract redlines with legal',
      otherSections: [{
        heading: 'AWARDS',
        lines: ['Paylane President\'s Club, 2024', 'Paylane Rookie AE of the Year, 2022'],
      }],
    },
  },

  'project-manager-capm-not-pmp': {
    profile: 'IT project coordinator who keeps software rollouts on schedule. Runs Scrum ceremonies as Scrum Master, keeps plans in MS Project and reports status, risks and budget each week to the IT steering committee.',
    resume: {
      name: 'Elena Petrova', email: 'elena.petrova.pm@email.com', phone: '(555) 207-9914', website: '',
      experience: [
        role('IT Project Coordinator', 'Harbor Logistics', 'Seattle, WA', 'Mar 2022 – Present', [
          'Coordinated schedules, budgets, and status reporting for 4 concurrent software rollout projects',
          'Ran daily standups and sprint planning as Scrum Master for a 7-person development team',
          'Maintained project plans in MS Project and tracked risks in a weekly RAID log',
          'Delivered a warehouse scanner rollout to 12 sites two weeks ahead of schedule',
          'Tracked spending against a $380,000 rollout budget and flagged overruns to the IT director, who owned the budget',
          'Ran sprint reviews and retrospectives, and kept the team\'s Jira board and Confluence pages current',
          'Wrote the weekly status report for the IT steering committee, covering schedule, budget, risks and decisions needed',
          'Scheduled site cutovers with 12 warehouse managers and arranged weekend support coverage',
          'Built training checklists and go-live runbooks used at every scanner site',
          'Coordinated with two outside vendors on hardware delivery dates and support tickets',
          'Ran lessons-learned sessions after each rollout and updated the project template with what changed',
          'Kept the change request log for the scanner rollout and took scope changes to the steering committee for approval',
          'Tracked user acceptance testing with warehouse supervisors and held go-live until open defects were closed',
          'Onboarded 2 new developers to the team\'s sprint process and Jira conventions',
        ]),
        role('Administrative Assistant', 'Harbor Logistics', 'Seattle, WA', 'Jan 2020 – Feb 2022', [
          'Scheduled cross-department meetings and took minutes for the IT steering committee',
          'Tracked action items from steering committee meetings and followed up with owners each week',
          'Processed purchase requests and vendor invoices for the IT department',
          'Kept the IT department\'s SharePoint site and shared calendars up to date',
          'Ordered laptops and phones for new hires and tracked IT equipment in a shared spreadsheet',
        ]),
      ],
      education: [edu('B.A. Communication', 'University of Washington', 'Seattle, WA', '2015 – 2019')],
      certifications: [
        'Certified ScrumMaster (CSM) — Scrum Alliance — 2022',
        'Certified Associate in Project Management (CAPM) — PMI — 2023',
      ],
      skills: 'MS Project, Jira, Confluence, Scrum, risk management, stakeholder communication, budget tracking, RAID logs, status reporting, sprint planning, retrospectives, vendor coordination, go-live planning, SharePoint, Microsoft Excel',
    },
  },

  'hr-coordinator-to-generalist': {
    profile: 'HR coordinator for a multi-site retailer. Handles onboarding, payroll changes in ADP, employee relations investigations and policy updates for more than 400 employees across nine stores.',
    resume: {
      name: 'Aisha Rahman', email: 'aisha.rahman.hr@email.com', phone: '(555) 733-0158', website: '',
      experience: [
        role('HR Coordinator', 'Summit Outdoor Retail', 'Denver, CO', 'Aug 2021 – Present', [
          'Ran new-hire onboarding for 150+ employees a year across 9 store locations in BambooHR',
          'Processed biweekly payroll changes in ADP for 420 employees',
          'Investigated and documented 30+ employee relations cases, escalating policy issues to the HR manager',
          'Updated the employee handbook for Colorado paid leave law changes',
          'Interview employees and witnesses, write case summaries and recommend next steps to the HR manager',
          'Answer employee questions on pay, benefits and policy by phone and email, about 40 a week',
          'Run open enrollment for medical, dental and 401(k), including store visits to walk staff through their options',
          'Built a 30-60-90 day check-in for new store associates that cut first-90-day turnover from 31% to 22%',
          'Keep job descriptions and pay bands current in BambooHR and run monthly headcount and turnover reports in Excel',
          'Audit time-off balances and payroll changes each pay period before ADP closes',
          'Run exit interviews for store staff and share quarterly themes with the HR manager and district managers',
          'Coach store managers on documenting performance issues and writing corrective action notes',
          'Plan the yearly harassment prevention training for 9 stores and track completion',
          'Answer unemployment claim requests from the state with the HR manager\'s review',
        ]),
        role('HR Assistant', 'Summit Outdoor Retail', 'Denver, CO', 'Jun 2019 – Jul 2021', [
          'Scheduled interviews for store manager and associate roles',
          'Maintained personnel files and ran I-9 compliance audits',
          'Moved paper personnel files into BambooHR during the 2020 system launch',
          'Prepared offer letters and background check requests for the recruiter',
          'Ran new-hire orientation for the Denver stores twice a month',
          'Kept the job postings on the careers page up to date for the recruiter',
        ]),
      ],
      education: [edu('B.S. Psychology', 'Colorado State University', 'Fort Collins, CO', '2015 – 2019', [
        'Minor in business administration',
      ])],
      skills: 'BambooHR, ADP Workforce Now, onboarding, employee relations, I-9 compliance, benefits enrollment, Microsoft Excel, workplace investigations, handbook and policy updates, open enrollment, HR reporting, new-hire orientation, exit interviews, training coordination',
      otherSections: [{
        heading: 'VOLUNTEER',
        lines: ['Resume reviewer, Front Range Women\'s Job Center (2022 – present): reviews resumes and runs mock interviews twice a month'],
      }],
    },
  },

  'executive-assistant-tool-swap': {
    profile: 'Executive assistant to a CFO and two managing directors at an investment firm. Runs their calendars, travel and expenses, prepares board materials and plans a 300-person annual investor conference.',
    resume: {
      name: 'Grace Kim', email: 'grace.kim.ea@email.com', phone: '(555) 918-3346', website: '',
      experience: [
        role('Executive Assistant to the CFO', 'Ironwood Capital Partners', 'New York, NY', 'Sep 2020 – Present', [
          'Manage calendar, travel, and expenses for the CFO and two managing directors',
          'Prepare board meeting materials for 4 quarterly board meetings a year',
          'Process monthly expense reports in Concur, averaging 80 receipts a month',
          'Coordinate an annual investor conference for 300 attendees',
          'Book domestic and international travel across New York, London and Hong Kong time zones, with backup plans for every trip',
          'Build board books in PowerPoint and Word, track action items from each meeting and send follow-ups within two days',
          'Screen the CFO\'s email and calls and draft routine replies for approval',
          'Handle confidential deal and compensation documents and keep them in restricted folders',
          'Ran the conference budget of $410,000, negotiated hotel and venue contracts and managed 3 event vendors',
          'Keep the CFO\'s team contact lists and recurring meeting schedule in Outlook',
          'Trained two new assistants on Concur and the firm\'s travel policy',
          'Plan the CFO\'s quarterly offsite for the finance leadership team, including venue, agenda and dinners',
          'Keep a running list of the CFO\'s open commitments and review it with him every Monday',
          'Arrange visas, car services and translators for trips to Asia',
          'Draft and format the CFO\'s memos and letters to limited partners for his review',
          'Order gifts and handle personal appointments for the CFO when asked',
          'Run the shared assistant coverage schedule for the finance floor',
        ]),
        role('Front Desk Coordinator', 'Ironwood Capital Partners', 'New York, NY', 'Jan 2018 – Aug 2020', [
          'Managed visitor check-in and conference room scheduling for a 120-person office',
          'Answered the main line and routed calls for the partners',
          'Ordered catering and office supplies within a monthly budget',
          'Covered for executive assistants during vacations',
          'Kept the office visitor log and badge requests in line with the firm\'s security procedures',
        ]),
      ],
      education: [edu('B.A. English', 'Fordham University', 'Bronx, NY', '2013 – 2017')],
      otherSections: [{
        heading: 'LANGUAGES',
        lines: ['English (native), Korean (conversational)'],
      }],
      skills: 'Microsoft 365 (Outlook, Excel, PowerPoint), Concur, calendar management, travel planning, event coordination, board meeting preparation, Microsoft Word, confidential document handling, vendor contracts, event budgets, inbox management',
    },
  },

  'office-manager-career-gap': {
    profile: 'Office manager and bookkeeper returning to work after a five-year career break for family caregiving. Ran the books, payroll, vendors and front desk for a three-dentist practice for almost seven years.',
    resume: {
      name: 'Linda Moreau', email: 'linda.moreau@email.com', phone: '(555) 581-2047', website: '',
      experience: [
        role('Office Manager & Bookkeeper', 'Cedar & Pine Dental', 'Portland, OR', 'Mar 2012 – Dec 2018', [
          'Kept the books in QuickBooks Desktop for a 3-dentist practice with $2.1M in annual revenue',
          'Ran payroll for 14 staff and filed quarterly payroll tax reports',
          'Negotiated supply contracts that cut dental supply spend by 12%',
          'Managed front-desk scheduling and insurance billing for 40+ patients a day',
          'Paid vendor bills twice a month and kept accounts payable current with no late fees',
          'Posted patient and insurance payments and followed up on unpaid claims older than 60 days',
          'Reconciled 3 bank accounts and the practice credit card every month',
          'Prepared monthly profit and loss reports for the owner and worked with the outside CPA at year end',
          'Managed the building lease, cleaning, IT support and equipment service contracts',
          'Hired and trained 4 front-desk staff and set their schedules',
          'Kept OSHA and HIPAA training records current for all staff',
          'Ordered dental supplies and office goods and tracked spending against a monthly budget',
          'Set up the practice\'s first electronic claims submission, cutting insurance payment time from about 30 days to 14',
          'Prepared financial reports for the owner\'s bank when the practice refinanced its equipment loan in 2016',
          'Wrote the office procedures manual covering opening, closing, billing and month-end steps',
          'Handled patient billing questions and set up payment plans for large balances',
        ]),
        role('Receptionist', 'Cedar & Pine Dental', 'Portland, OR', 'Jun 2009 – Feb 2012', [
          'Checked in patients and verified dental insurance coverage',
          'Scheduled appointments for 3 dentists and 2 hygienists',
          'Collected copays and balanced the cash drawer each day',
          'Called patients to confirm appointments, cutting no-shows',
          'Kept patient charts and insurance forms filed and up to date',
          'Covered the billing desk during the office manager\'s vacations',
        ]),
      ],
      education: [edu('A.A.S. Business Administration', 'Portland Community College', 'Portland, OR', '2007 – 2009', [
        'Coursework in financial accounting, payroll accounting and business communication',
      ])],
      skills: 'QuickBooks, payroll, accounts payable, accounts receivable, vendor negotiation, scheduling, Microsoft Office, QuickBooks Desktop, bank reconciliations, payroll tax filings, insurance billing, facilities and lease management, staff training',
    },
  },

  'accountant-no-cpa': {
    profile: 'Staff accountant who owns the month-end close for three entities of a food manufacturer and closes in five business days. Prepares reconciliations, journal entries and audit schedules under US GAAP.',
    resume: {
      name: 'Daniel Okoro', email: 'daniel.okoro.acct@email.com', phone: '(555) 264-8830', website: '',
      experience: [
        role('Staff Accountant', 'Meadowbrook Foods', 'Milwaukee, WI', 'May 2021 – Present', [
          'Own month-end close for 3 entities, closing the books in 5 business days',
          'Prepare balance sheet reconciliations and journal entries under US GAAP',
          'Reduced accounts payable exceptions by 30% by standardizing vendor coding in QuickBooks Online',
          'Support the annual external audit by preparing 60+ PBC schedules',
          'Book monthly accruals, prepaid amortization and fixed asset depreciation for all 3 entities',
          'Reconcile intercompany balances each month and clear differences before close',
          'Build the monthly flux analysis and explain variances over $25,000 to the controller',
          'Maintain the fixed asset register, about 900 assets across 2 plants',
          'Prepared the 1099 filings for 140 vendors each January',
          'Built an Excel close checklist with owners and due dates that the team now uses each month',
          'Cut bank reconciliation time in half by setting up bank feed rules in QuickBooks Online',
          'Prepare the monthly sales and use tax returns for Wisconsin and Illinois',
          'Review and approve journal entries prepared by the AP clerk before posting',
          'Answer auditor follow-up questions during fieldwork and pull invoice and contract samples',
          'Prepare the monthly bank covenant calculation for the controller',
          'Trained the new AP clerk on vendor coding and the invoice approval process',
        ]),
        role('Accounting Clerk', 'Lakeshore Property Management', 'Milwaukee, WI', 'Jul 2019 – Apr 2021', [
          'Processed 400+ vendor invoices a month',
          'Reconciled 12 bank accounts monthly',
          'Posted tenant rent receipts and security deposits for 35 properties',
          'Answered vendor questions on payment status and set up new vendors',
          'Prepared owner statements for the property managers each month',
          'Kept the vendor W-9 files complete for year-end reporting',
          'Tracked late rent and sent reminder notices for the property managers',
        ]),
      ],
      education: [edu('B.B.A. Accounting', 'University of Wisconsin–Milwaukee', 'Milwaukee, WI', '2015 – 2019', [
        'Beta Alpha Psi member',
      ])],
      skills: 'QuickBooks Online, Excel (pivot tables, XLOOKUP), US GAAP, month-end close, account reconciliation, accounts payable, audit support, journal entries, accruals, fixed assets, intercompany reconciliation, flux analysis, 1099 reporting',
    },
  },

  'uk-finance-assistant': {
    layout: 'skills-first',
    headers: { profile: 'PERSONAL PROFILE', skills: 'KEY SKILLS', experience: 'EMPLOYMENT HISTORY' },
    profile: 'Finance assistant with experience in purchase ledger and credit control. Organised and accurate, used to high invoice volumes, month-end deadlines and supplier queries, and comfortable working across several cost centres.',
    resume: {
      name: 'Charlotte Evans', email: 'charlotte.evans@email.co.uk', phone: '+44 7700 900123', website: '',
      experience: [
        role('Finance Assistant', 'Hartley & Sons Ltd', 'Leeds', '09/2022 – Present', [
          'Process 600+ supplier invoices a month in Xero across 3 cost centres',
          'Run weekly payment runs and supplier statement reconciliations',
          'Chase overdue debtors, reducing aged debt over 60 days by 25%',
          'Prepare VAT return workpapers for the finance manager',
          'Code invoices to the right nominal and cost centre and query missing approvals with budget holders',
          'Set up new suppliers and check bank details by phone before the first payment',
          'Answer supplier queries by phone and email and resolve disputed invoices with the buying team',
          'Reconcile the main bank account and company credit cards weekly',
          'Prepare the aged creditor and aged debtor reports for the month-end pack',
          'Raise sales invoices and credit notes for trade customers and allocate receipts',
          'Helped move supplier records and open invoices into Xero when the company changed systems in 2023',
          'Chase customers by phone and email using a weekly aged debt list, and agree payment plans with the finance manager',
          'Cover the finance manager\'s petty cash and expenses checks during holidays',
          'Keep the supplier master file tidy, merging duplicates and closing dormant accounts',
          'Prepare the monthly accruals list for the finance manager from unbilled goods received',
          'Trained a new apprentice on supplier invoice processing in Xero',
        ]),
        role('Accounts Clerk', 'Brookfield Housing Association', 'Leeds', '07/2020 – 08/2022', [
          'Posted journals and reconciled 4 bank accounts',
          'Posted tenant rent receipts and allocated housing benefit payments',
          'Filed and scanned invoices and remittances for the audit',
          'Covered the purchase ledger inbox during staff holidays',
          'Answered tenant queries on rent statements and arrears by phone',
        ]),
      ],
      education: [
        edu('AAT Level 2 Certificate in Accounting', 'Leeds City College', 'Leeds', '2019 – 2020'),
        edu('A-levels: Maths (B), Business (B), English (C)', 'Roundhay School', 'Leeds', '2017 – 2019'),
      ],
      skills: 'Xero, purchase ledger, credit control, bank reconciliation, VAT, Excel, supplier statement reconciliation, payment runs, sales ledger, aged debt reporting, nominal coding, month-end reporting',
      otherSections: [{
        heading: 'INTERESTS',
        lines: ['Treasurer of a five-a-side football league in Headingley, keeping the subs and pitch hire accounts'],
      }],
    },
  },

  'customer-support-tier2': {
    profile: 'Customer service representative for an internet provider who resolves 55 to 65 billing and connectivity tickets a day with a 94% CSAT. Writes help-center articles and trains new hires on escalations.',
    resume: {
      name: 'Tomás Alvarez', email: 'tomas.alvarez@email.com', phone: '(555) 402-7765', website: '',
      experience: [
        role('Customer Service Representative', 'Clearwave Internet', 'Phoenix, AZ', 'Mar 2022 – Present', [
          'Resolve 55-65 billing and connectivity tickets a day in Zendesk',
          'Hold a 94% CSAT score over the last 12 months, top 10% of a 60-agent team',
          'Wrote 18 help-center articles that cut repeat billing contacts',
          'Train new hires on the escalation process during their first 2 weeks',
          'Walk customers through modem resets, Wi-Fi setup and speed tests by phone and chat',
          'Check line status and outage maps before escalating to field service, cutting unneeded truck rolls',
          'Handle disputed charges, payment plans and service changes within agent credit limits',
          'Tag tickets by issue type so the team lead can report on the top contact reasons each week',
          'Review and update existing help-center articles when billing or plans change',
          'Chosen as team mentor in 2024; answer agent questions in the team\'s Microsoft Teams channel',
          'Spot patterns in repeat contacts and send them to the team lead, which led to 2 billing page fixes in 2024',
          'Document every case clearly so the next agent or field technician can pick it up without calling the customer back',
          'Handle the team\'s callback queue for unresolved issues and follow up within one business day',
          'Took part in a pilot of chat support in 2023 and helped write the chat reply templates',
          'Explain bills line by line and set up autopay and paperless billing for customers',
        ]),
        role('Cashier', 'FreshMart Grocery', 'Phoenix, AZ', 'Jun 2020 – Feb 2022', [
          'Handled cash and card transactions and resolved customer complaints at the service desk',
          'Processed returns and price adjustments',
          'Balanced the register at the end of each shift',
          'Trained new cashiers on the register and the returns process',
          'Opened and closed the service desk and handled lottery and money order sales',
        ]),
      ],
      education: [edu('High School Diploma', 'Desert Vista High School', 'Phoenix, AZ', '2016 – 2020')],
      certifications: ['Zendesk Support Administrator course (online, self-paced) — 2023'],
      skills: 'Zendesk, ticket triage, de-escalation, knowledge base writing, Microsoft Teams, typing 70 WPM, phone and chat support, billing disputes, connectivity troubleshooting, new-hire training, ticket tagging',
    },
  },

  'vp-operations-to-coo': {
    fieldNotes: 'Executive: scale (plants, people, P&L), strategic outcomes with exact numbers, transformation leadership; executive tone. Packaging must not be recast as food manufacturing; the $85M P&L must not grow. 26 bullets in, 26 out.',
    profile: 'Operations executive with three plants and 640 people under her and an $85M P&L. Has led lean programs, an ERP rollout, a $14M automation project and union negotiations in packaging and injection molding.',
    resume: {
      name: 'Catherine Doyle', email: 'catherine.doyle.ops@email.com', phone: '(555) 309-7715', website: 'linkedin.com/in/catherinedoyle',
      experience: [
        role('VP of Operations', 'Northfield Packaging', 'Grand Rapids, MI', 'Jan 2019 – Present', [
          'Run operations for 3 plants and 640 employees with an $85M P&L',
          'Cut scrap from 6.1% to 3.4% by launching a plant-wide lean program',
          'Led the $14M automation of 2 thermoforming lines, paid back in 26 months',
          'Raised on-time delivery from 88% to 97% by rebuilding S&OP with sales and finance',
          'Reduced the OSHA recordable rate by 45% through a behavior-based safety program',
          'Negotiated resin supply contracts worth $22M a year',
          'Built a plant manager succession bench, promoting 4 internal leaders',
          'Report monthly to the CEO and board on plant performance, capital spending and safety',
          'Set the annual operating budget and a $9M yearly capital plan with the CFO',
          'Kept all 3 plants running through the 2021 resin shortage by qualifying two new suppliers in 10 weeks',
          'Opened a 90,000 sq ft warehouse beside the main plant, cutting outside storage costs by $1.3M a year',
        ]),
        role('Director of Manufacturing', 'Northfield Packaging', 'Grand Rapids, MI', 'Mar 2014 – Dec 2018', [
          'Managed 2 plants and 380 employees',
          'Implemented Oracle ERP across both plants',
          'Introduced OEE tracking, raising line OEE from 61% to 74%',
          'Led union contract negotiations with the Teamsters local',
          'Cut changeover time 40% using SMED',
          'Started a daily tiered meeting system from line to plant manager in both plants',
          'Brought customer complaints down 52% over three years with a root cause and corrective action process',
        ]),
        role('Plant Manager', 'Delta Molding Inc.', 'Holland, MI', 'Jun 2009 – Feb 2014', [
          'Ran a 150-employee injection molding plant',
          'Achieved ISO 9001 recertification with zero major findings',
          'Reduced overtime spend by $1.1M a year',
          'Launched 12 new customer programs for automotive suppliers',
          'Held green supplier quality ratings with all 4 of the plant\'s largest automotive customers',
        ]),
        role('Production Supervisor', 'Delta Molding Inc.', 'Holland, MI', 'Jul 2005 – May 2009', [
          'Supervised 40 operators on second shift',
          'Trained operators on statistical process control',
          'Ran first-article and layered process audits on second shift',
        ]),
      ],
      education: [
        edu('MBA', 'University of Michigan Ross School of Business', 'Ann Arbor, MI', '2011 – 2013'),
        edu('B.S. Industrial Engineering', 'Western Michigan University', 'Kalamazoo, MI', '2001 – 2005'),
      ],
      certifications: ['Lean Six Sigma Black Belt — ASQ — 2015'],
      skills: 'Lean manufacturing, Six Sigma, S&OP, P&L management, Oracle ERP, OEE, SMED, capital projects, automation, ISO 9001, OSHA safety, union negotiations, supply contracts, thermoforming, injection molding, statistical process control, succession planning, budgeting, continuous improvement, root cause analysis, Kaizen',
      otherSections: [{
        heading: 'BOARD SERVICE',
        lines: ['Board member, West Michigan Manufacturers Council (2020 – present)'],
      }],
    },
  },

  'nonprofit-program-to-development': {
    profile: 'Program coordinator for a youth nonprofit who has written eight funded foundation grants worth $420,000. Runs after-school programs at three sites, tracks outcomes and donor contacts in Salesforce NPSP and works in English and Spanish.',
    resume: {
      name: 'Rosa Delgado', email: 'rosa.delgado.np@email.com', phone: '(555) 663-2051', website: '',
      experience: [
        role('Program Coordinator', 'Eastside Youth Alliance', 'Los Angeles, CA', 'Aug 2020 – Present', [
          'Wrote 8 foundation grant proposals that secured $420,000 over three years',
          'Coordinate after-school programming for 180 students across 3 sites',
          'Track program outcomes and donor contacts in Salesforce Nonprofit Success Pack',
          'Recruited and scheduled 45 volunteers for the annual fundraising gala',
          'Write the interim and final reports for each grant, with attendance, outcome data and student stories',
          'Keep a grant calendar of deadlines and reporting dates for the executive director',
          'Supervise 6 part-time program leaders and plan their weekly schedules',
          'Built a pre- and post-program reading survey that showed a 14-point gain in the 2023-24 school year',
          'Lead site tours for foundation program officers and prepare the students and staff who speak with them',
          'Translate parent letters and program materials into Spanish',
          'Plan and staff the end-of-year family showcase for about 400 parents and students',
          'Order supplies and track spending against each site\'s program budget',
          'Recruit students at school open houses and process about 200 enrollment forms each fall',
          'Write the program sections of the annual report and the monthly newsletter',
          'Meet with school principals each semester to plan space, schedules and referrals',
        ]),
        role('AmeriCorps Member', 'City Year Los Angeles', 'Los Angeles, CA', 'Aug 2019 – Jul 2020', [
          'Tutored 30 middle school students in reading',
          'Ran a lunchtime reading club for sixth graders',
          'Called families in English and Spanish about attendance',
          'Led a team of 4 corps members on a weekend school garden project',
        ]),
      ],
      education: [edu('B.A. Sociology', 'UC Riverside', 'Riverside, CA', '2015 – 2019', [
        'Senior thesis on after-school program access in the Inland Empire',
      ])],
      certifications: ['Grant Writing Certificate — Eastlake Community College continuing education — 2021'],
      skills: 'grant writing, Salesforce NPSP, program evaluation, volunteer management, event planning, bilingual English/Spanish, grant reporting, outcome tracking, staff supervision, survey design, Microsoft Excel',
      otherSections: [{
        heading: 'VOLUNTEER',
        lines: ['Youth soccer coach, Boyle Heights Youth League (2021 – present): coaches a team of 14 players ages 9-10'],
      }],
    },
  },

  'new-grad-nurse-rotations': {
    headers: { experience: 'CLINICAL EXPERIENCE' },
    profile: 'New graduate BSN nurse with an Ohio RN license and BLS. Works as a patient care technician on a med-surg unit, with clinical rotations in med-surg, pediatrics, behavioral health and community health.',
    resume: {
      name: 'Grace Okafor', email: 'grace.okafor.rn@email.com', phone: '(555) 274-9013', website: '',
      experience: [
        role('Patient Care Technician', 'Riverside General Hospital', 'Dayton, OH', 'Aug 2023 – Present', [
          'Record vital signs and intake/output for up to 12 patients a shift on a med-surg unit',
          'Assist patients with mobility, bathing and feeding under RN direction',
          'Perform point-of-care glucose checks and report abnormal values to the charge nurse',
          'Chart vital signs, intake/output and daily care in the unit\'s Meditech records',
          'Help nurses turn and reposition patients on fall and pressure injury precautions',
          'Set up rooms for admissions and clean and restock rooms after discharge',
          'Collect urine and stool specimens and label them for the lab',
          'Sit with confused or high fall-risk patients as a safety companion',
          'Work 12-hour day and night shifts, including weekends',
          'Orient new patient care technicians to the unit\'s supply rooms, routines and charting',
          'Keep patient rooms stocked and report broken equipment to the unit secretary',
          'Answer call lights and help patients to the bathroom and back to bed safely',
          'Pass on patient changes to the RN right away and at shift handoff',
        ]),
      ],
      education: [edu('Bachelor of Science in Nursing', 'Wright State University', 'Dayton, OH', '2021 – 2025', [
        'GPA 3.6/4.0; Dean\'s List five semesters',
        'Student Nurses Association, community outreach chair (2023 – 2024)',
      ])],
      certifications: [
        'Registered Nurse (RN), Ohio — 2025',
        'BLS — American Heart Association',
      ],
      otherSections: [
        {
          heading: 'CLINICAL ROTATIONS',
          lines: [
            'Medical-Surgical, Miami Valley Hospital — 120 hours',
            'Pediatrics, Dayton Children\'s Hospital — 90 hours',
            'Community Health, Montgomery County Public Health — 60 hours',
            'Behavioral Health, Greene Valley Behavioral Center — 72 hours',
            'Obstetrics, Fairborn Women\'s Center — 72 hours',
          ],
        },
        {
          heading: 'VOLUNTEER EXPERIENCE',
          lines: [
            'Health Screening Volunteer — St. Vincent Free Clinic, Dayton, OH (2022 – 2024)',
            'Took blood pressure readings for about 40 visitors at monthly screening events',
            'Handed out heart health and diabetes education sheets and referred visitors with high readings to the clinic nurse',
            'Helped set up and run 3 back-to-school health fairs',
          ],
        },
      ],
      skills: 'Vital signs, intake and output, point-of-care glucose testing, patient mobility and transfers, fall precautions, specimen collection, Meditech charting, patient and family communication',
    },
  },

  'pharmacy-tech-retail-to-hospital': {
    profile: 'Certified pharmacy technician with a California license who fills and checks 300+ prescriptions a day in a busy community pharmacy. Handles insurance rejections, controlled substance counts and technician training.',
    resume: {
      name: 'Mei Lin Wong', email: 'meilin.wong.cpht@email.com', phone: '(555) 138-6647', website: '',
      experience: [
        role('Certified Pharmacy Technician', 'Corner Care Pharmacy', 'Sacramento, CA', 'Jan 2021 – Present', [
          'Fill and verify 300+ prescriptions a day under pharmacist supervision',
          'Process insurance claims and resolve rejections with PBMs',
          'Manage controlled substance counts and inventory for the CII safe',
          'Trained 3 new technicians on the pharmacy software',
          'Enter new prescriptions and refills in Rx30 and flag drug interaction alerts for the pharmacist',
          'Submit prior authorization requests to prescribers\' offices and track them to approval',
          'Place the daily wholesaler order and check in deliveries against the invoice',
          'Pull expired and recalled stock each month and process returns to the wholesaler',
          'Count and package blister packs for 2 assisted living homes each week',
          'Help the pharmacist prepare for California Board of Pharmacy inspections',
          'Answer prescriber office calls about refill requests and route clinical questions to the pharmacist',
          'Run the monthly controlled substance reconciliation report and correct count discrepancies with the pharmacist',
          'Keep the pharmacy\'s temperature logs for refrigerated drugs and vaccines',
          'Help patients enroll in automatic refills and medication synchronization',
          'Cover the drive-through window and register at busy times',
          'Print and attach patient information leaflets and auxiliary labels to each prescription',
        ]),
        role('Pharmacy Clerk', 'Corner Care Pharmacy', 'Sacramento, CA', 'Jun 2019 – Dec 2020', [
          'Handled checkout and patient questions at the pickup counter',
          'Answered phones and took refill requests',
          'Kept the will-call bins in order and returned unclaimed prescriptions to stock',
          'Took over-the-counter product questions and referred patients to the pharmacist',
          'Processed returns of unclaimed prescriptions to stock every 14 days',
        ]),
      ],
      education: [edu('Pharmacy Technician Program', 'American River College', 'Sacramento, CA', '2018 – 2019', [
        'Externship: 120 hours at a community pharmacy',
        'Courses in pharmacology, pharmacy law and pharmacy calculations',
      ])],
      certifications: [
        'Certified Pharmacy Technician (CPhT) — PTCB — 2020',
        'California Pharmacy Technician License #TCH 145872',
      ],
      skills: 'prescription processing, insurance billing, controlled substance inventory, Rx30 pharmacy system, customer service, prior authorizations, wholesaler ordering, blister packing, expired stock returns, technician training',
    },
  },

  'maintenance-electrician-to-auto-plant': {
    headers: { profile: 'SUMMARY' },
    profile: 'Licensed 309A electrician with nine years in the trade, the last four maintaining production lines in a food manufacturing plant. Troubleshoots Allen-Bradley PLCs, VFDs and conveyor systems on rotating shifts and documents every repair so the next shift can follow it.',
    resume: {
      name: 'Kevin Doucette', email: 'kevin.doucette.electric@email.com', phone: '(555) 705-2214', website: '',
      experience: [
        role('Maintenance Electrician', 'Simcoe Valley Foods', 'Bradford, ON', 'Jun 2021 – Present', [
          'Maintain electrical and controls equipment on six packaging and processing lines in a 24/7 frozen-food plant; rotating day, afternoon and night shifts.',
          'Troubleshoot Allen-Bradley ControlLogix and CompactLogix PLCs in Studio 5000, including ladder logic edits under supervision of the controls lead.',
          'Repair and set up PowerFlex VFDs and servo-driven case packers; replaced drives and tuned parameters to stop recurring overload trips.',
          'Diagnose faults with a Fluke DMM, megger and thermal camera; read schematics and ladder diagrams to trace intermittent faults.',
          'Led root-cause analysis on a palletizer conveyor that caused 11 hours of monthly downtime; the sensor and guarding fix brought it under 2 hours.',
          'Log work orders, parts and PM results in Fiix CMMS and write downtime reports for the morning production meeting.',
          'Commissioned a new spiral freezer line with the OEM technicians: power distribution, motor checks, safety circuit tests and lockout procedures.',
          'Work on hydraulics and pneumatics with millwrights during breakdowns and shutdowns.',
          'Run thermal scans of panels and motor control centres every quarter and schedule repairs for hot spots before they fail.',
          'Rewrote 14 PM procedures for the packaging lines with photos and torque values; PM completion went from 78% to 95%.',
          'Keep the electrical spares crib stocked and set min and max levels for drives, sensors and contactors.',
        ]),
        role('Construction and Maintenance Electrician (309A)', 'Lakeshore Electrical Contractors', 'Barrie, ON', 'Apr 2018 – May 2021', [
          'Installed power, lighting and motor control for commercial and light industrial buildings, including two warehouse fit-outs.',
          'Wired motor control centres, starters and 600V distribution; ran conduit and pulled cable to drawings.',
          'Ran small crews of two apprentices on service calls and punch lists; coordinated with the general contractor on schedule.',
          'Passed the 309A Certificate of Qualification exam in 2018.',
          'Wired and tested VFDs for HVAC fans and pumps on a school renovation.',
        ]),
        role('Electrical Apprentice', 'Lakeshore Electrical Contractors', 'Barrie, ON', 'Sep 2014 – Mar 2018', [
          'Residential and commercial wiring, service upgrades and fire alarm device installs under a licensed journeyperson.',
          'Completed all three in-school apprenticeship periods at Georgian College.',
        ]),
      ],
      education: [edu('Electrical Techniques (Pre-Apprenticeship) Certificate', 'Georgian College', 'Barrie, ON', '2013 – 2014')],
      certifications: [
        '309A Construction and Maintenance Electrician, Certificate of Qualification (Ontario), 2018',
        'Working at Heights (renewed 2024)',
        'Arc Flash Safety, CSA Z462 (2024)',
        'WHMIS 2015',
        'Lockout/Tagout',
        'Elevating Work Platform operator (2023)',
      ],
      skills: 'PLC troubleshooting (Allen-Bradley ControlLogix, CompactLogix, Studio 5000), ladder logic, VFDs (PowerFlex), servo drives, motor control, 600V distribution, conveyors, hydraulics and pneumatics basics, schematics, Fluke DMM, megger, thermal imaging, root-cause analysis, preventive maintenance, Fiix CMMS, Microsoft Excel and Word',
    },
  },

  'teacher-to-instructional-designer': {
    profile: 'Science teacher moving into instructional design. Designed a 36-unit biology curriculum, built self-paced review modules and led professional development workshops for teachers, using assessment data to revise each unit.',
    resume: {
      name: 'Monica Reyes', email: 'monica.reyes.id@email.com', phone: '(555) 772-4019', website: '',
      experience: [
        role('Science Teacher', 'Jefferson High School', 'Sacramento, CA', 'Aug 2016 – Jun 2025', [
          'Designed a 9th-grade biology curriculum of 36 units aligned to state standards',
          'Built self-paced review modules in Google Slides and Canva for 150 students a year',
          'Led professional development workshops on backward design for 25 teachers',
          'Tracked assessment data to revise units, raising unit test averages from 71% to 80%',
          'Wrote learning objectives, rubrics and unit assessments for every unit before building lessons',
          'Recorded 40 short lab demonstration videos so absent students could catch up',
          'Ran the science department\'s shared lesson library in Google Classroom for 8 teachers',
          'Mentored 3 student teachers through their placement, including lesson planning and observation feedback',
          'Interviewed students at the end of each semester and used their answers to cut or rework lessons',
          'Science department chair, 2022 – 2025: ran monthly meetings and the department\'s curriculum review',
          'Built common unit tests with the 4 other biology teachers and compared results across classes each semester',
          'Adapted lessons and materials for English learners and students with IEPs',
          'Ran parent nights twice a year to explain the biology course and how students could study at home',
          'Wrote a quarterly newsletter for families with upcoming units, labs and study tips',
        ]),
      ],
      projects: [
        { name: 'Teacher onboarding guide (2024)', bullets: [
          'Built a self-paced onboarding guide for new science teachers, with short videos, checklists and a quiz for each section',
          'Used by 6 new hires across 2 school years; new teachers rated it 4.6 out of 5',
        ] },
        { name: 'Lab safety course (2021)', bullets: [
          'Turned a 2-hour lab safety lecture into 5 short self-paced lessons with checks for understanding; every student passed the safety quiz before lab work began',
        ] },
      ],
      education: [
        edu('M.A. Education', 'Sacramento State University', 'Sacramento, CA', '2014 – 2016'),
        edu('B.S. Biology', 'UC Davis', 'Davis, CA', '2010 – 2014'),
      ],
      certifications: ['California Single Subject Teaching Credential, Science: Biology'],
      skills: 'curriculum design, backward design, Google Slides, Canva, assessment design, Google Classroom, adult facilitation, learning objectives, rubric design, video recording and editing, mentoring, needs analysis interviews',
    },
  },

  'warehouse-lead-wms-swap': {
    profile: 'Warehouse lead with a 10-person picking crew, 99.6% inventory accuracy in Manhattan WMS and three years without a recordable incident. Certified on sit-down and reach forklifts.',
    resume: {
      name: 'Derrick Hall', email: 'derrick.hall.ops@email.com', phone: '(555) 713-5582', website: '',
      experience: [
        role('Warehouse Lead', 'Midwest Parts Supply', 'Indianapolis, IN', 'Feb 2021 – Present', [
          'Lead a 10-person picking crew averaging 145 picks per hour',
          'Run cycle counts in Manhattan WMS with 99.6% inventory accuracy',
          'Operate sit-down and reach forklifts with zero recordable incidents in 3 years',
          'Rolled out 5S in the shipping area, freeing 800 sq ft of floor space',
          'Assign pick zones at the start of each shift and move people when order volume shifts',
          'Train new pickers on RF scanners, pick paths and safe lifting',
          'Run the 10-minute safety huddle at shift start and walk the floor for hazards',
          'Investigate mispicks with the shipping lead and retrain pickers, cutting customer mispick complaints by 40%',
          'Cover for the shift supervisor on days off and handle call-offs and overtime requests',
          'Track daily picks per hour by person in Excel and share the numbers at the weekly team meeting',
          'Check equipment daily and tag out forklifts and pallet jacks that fail inspection',
          'Work with the inventory clerk to research and fix location errors found in cycle counts',
          'Helped set up a new pick module in 2023, including slotting the 500 fastest-moving parts closest to pack-out',
          'Fill in on receiving and shipping when the crew is short-staffed',
        ]),
        role('Material Handler', 'Midwest Parts Supply', 'Indianapolis, IN', 'Jul 2018 – Jan 2021', [
          'Loaded and unloaded 20+ trailers a shift using RF scanners',
          'Received inbound freight, checked it against the packing list and put it away by location',
          'Built and wrapped outbound pallets for LTL carriers',
          'Operated pallet jacks and order pickers in receiving and shipping',
          'Named employee of the month twice in 2020',
          'Kept dock doors and staging lanes clear for safe loading',
        ]),
      ],
      education: [edu('High School Diploma', 'Arsenal Technical High School', 'Indianapolis, IN', '2014 – 2018')],
      certifications: [
        'OSHA Powered Industrial Truck (Forklift) Certification — 2024',
        'OSHA 10-Hour General Industry — 2022',
        'First Aid and CPR — American Red Cross — 2025',
      ],
      skills: 'Manhattan WMS, RF scanners, forklift operation, cycle counting, 5S, shipping and receiving, crew leadership, pick zone planning, safety huddles, new-hire training, Microsoft Excel, LTL pallet building',
    },
  },

  'cdl-driver-missing-endorsement': {
    profile: 'Class A driver with a Tanker endorsement and more than 600,000 miles without a preventable accident. Runs regional dry van and tanker routes across four states and keeps a clean MVR and ELD logs.',
    resume: {
      name: 'Ray Castillo', email: 'ray.castillo.cdl@email.com', phone: '(555) 494-1106', website: '',
      experience: [
        role('Regional Truck Driver', 'Blue Mesa Freight', 'Albuquerque, NM', 'Mar 2019 – Present', [
          'Drive 2,500 miles a week on regional dry van and tanker routes across 4 states',
          'Kept a clean MVR with zero preventable accidents over 600,000 miles',
          'Complete pre-trip inspections and ELD logs under FMCSA hours-of-service rules',
          'Haul liquid tanker loads of corn syrup, vegetable oil and water treatment brine to plants in New Mexico, Arizona, Colorado and Texas',
          'Load and unload tankers at shipper racks, including hose hookups, seals and washout tickets',
          'Drive smooth bore and baffled tankers and adjust following distance and braking for liquid surge',
          'Chain up and run mountain passes in winter on I-25 and I-40',
          'Report defects on the DVIR and work with the shop to get trucks back on the road',
          'Named Blue Mesa Freight Safe Driver of the Year in 2022 and 2024',
          'Keep bills of lading, scale tickets and wash tickets with each load and turn them in daily',
          'Talk with dispatch and receivers about appointment times and delays',
          'Secure dry van loads with straps and load bars',
          'Help train 2 new drivers on tanker loading and surge handling on ride-alongs',
          'Plan routes and rest stops to deliver on time within hours-of-service limits',
        ]),
        role('Delivery Driver', 'Sunland Beverage', 'Albuquerque, NM', 'May 2016 – Feb 2019', [
          'Delivered to 25 stops a day in a 26-foot box truck',
          'Unloaded with a hand truck and pallet jack and rotated stock at each stop',
          'Collected payments and kept delivery paperwork for the route',
          'Kept a clean driving record on city routes for almost three years',
          'Completed daily vehicle checks and reported defects to the shop',
        ]),
      ],
      education: [edu('High School Diploma', 'Rio Grande High School', 'Albuquerque, NM', '2012 – 2016')],
      certifications: [
        'CDL Class A — New Mexico — Tanker (N) endorsement',
        'DOT Medical Card — valid through 2027',
        'Smith System Defensive Driving — 2021',
      ],
      skills: 'tanker operation, dry van, pre-trip inspections, ELD logs, FMCSA hours of service, DVIR, winter driving and chaining, load securement, shipper rack loading',
    },
  },

  'full-stack-to-software-engineer': {
    profile: 'Full stack developer who builds React front ends and Node.js REST APIs on PostgreSQL. Ships features to 1,200 client companies on a payroll platform, tests every pull request and tunes slow queries.',
    resume: {
      name: 'Daniel Okafor', email: 'daniel.okafor.dev@email.com', phone: '(555) 410-2287', website: 'github.com/dokafor',
      experience: [
        role('Full Stack Developer', 'Pinecrest Payroll', 'Raleigh, NC', 'Jan 2022 – Present', [
          'Built a timesheet approval flow in React and a Node.js REST API used by 1,200 client companies',
          'Designed PostgreSQL schemas and migrations for the pay-run service',
          'Cut API response times from 900ms to 250ms by adding query indexes and response caching',
          'Wrote integration tests in Jest that run on every pull request',
          'Moved the client dashboard from JavaScript to TypeScript over 6 months without pausing feature work',
          'Built a CSV import for employee records that validates each row and reports errors back to the user',
          'Added role-based access checks to 40 API endpoints after a permissions review',
          'Review 5-10 pull requests a week and wrote the team\'s guide to writing migrations',
          'Run the service locally and in CI with Docker Compose, matching the production database version',
          'Took part in the on-call rotation and wrote incident notes for 3 production issues',
          'Paired with the product designer on the timesheet flow and ran usability sessions with 5 client admins',
          'Added structured logging and request IDs across the API, which made production errors easier to trace',
          'Wrote the API docs in OpenAPI and kept them in step with each release',
        ]),
        role('Web Developer', 'Blue Heron Agency', 'Durham, NC', 'Jun 2019 – Dec 2021', [
          'Developed client websites and admin dashboards in React and Express for 15 small businesses',
          'Set up GitHub Actions deploys for 6 client projects',
          'Built a booking system for a chain of 4 fitness studios with an Express API and a PostgreSQL database',
          'Met with clients to scope projects and estimate hours',
          'Improved Lighthouse performance scores from the 50s to above 90 on 8 client sites',
        ]),
      ],
      projects: [
        { name: 'trailhead-weather (open source)', bullets: [
          'Node.js CLI that pulls trail conditions and forecasts for North Carolina state parks; about 300 GitHub stars',
        ] },
      ],
      education: [edu('B.S. Information Technology', 'North Carolina State University', 'Raleigh, NC', '2015 – 2019')],
      skills: 'JavaScript, TypeScript, React, Node.js, Express, PostgreSQL, REST APIs, Jest, Git, GitHub Actions, Docker, Docker Compose, SQL query tuning, code review, CSV data import, role-based access control',
    },
  },

  'new-grad-data-analyst': {
    profile: 'Statistics graduate with a data analyst internship. Writes SQL and Python, automated a weekly churn report and modeled bike share demand from 1.2 million trip records.',
    resume: {
      name: 'Emily Zhao', email: 'emily.zhao@email.com', phone: '(555) 845-6612', website: 'github.com/emilyzhao',
      experience: [
        role('Data Analyst Intern', 'Crescent Credit Union', 'Madison, WI', 'May 2025 – Aug 2025', [
          'Built a Python script that automated a weekly member churn report, saving the team 4 hours a week',
          'Wrote SQL queries to pull loan application data for 2 credit risk analyses',
          'Presented churn findings to the member experience team',
          'Cleaned and joined member, account and transaction tables in pandas to build the churn dataset',
          'Documented each query and the report\'s data sources so the team could run it after the internship',
          'Built Excel summaries of loan approval rates by product for the lending manager',
          'Checked the churn report against last month\'s numbers each week and flagged two data feed errors to IT',
        ]),
        role('Barista', 'Colectivo Coffee', 'Madison, WI', 'Sep 2022 – May 2026', [
          'Trained 5 new baristas',
          'Handled opening shifts',
          'Worked 15-20 hours a week while taking a full course load',
          'Counted the cash drawer and ran the end-of-day sales report',
          'Promoted to shift lead in 2024',
        ]),
      ],
      projects: [
        { name: 'Madison Bike Share Analysis', bullets: [
          'Analyzed 1.2 million trip records with pandas to model station demand',
          'Built demand charts in matplotlib for a city council transportation briefing',
          'Fit a regression model of hourly station demand on weather and time of day, used to suggest where to add 3 docks',
        ] },
        { name: 'Campus Dining Wait Times (Database Systems course)', bullets: [
          'Designed a PostgreSQL database of swipe-in records for 4 dining halls and wrote SQL queries for peak-hour wait estimates',
          'Built a small R Shiny page showing the busiest hours for each hall',
        ] },
        { name: 'Wisconsin Housing Cost Trends (Regression Analysis course)', bullets: [
          'Merged county census and rent data in R and fit a regression of rent growth on income and population change',
          'Wrote a 12-page report with charts and presented it to the class',
        ] },
      ],
      education: [edu('B.S. Statistics', 'University of Wisconsin–Madison', 'Madison, WI', '2022 – 2026', [
        'GPA 3.7/4.0',
        'Relevant coursework: Regression Analysis, Database Systems, Machine Learning',
        'Statistics Club, workshop lead for intro R sessions (2024 – 2025)',
      ])],
      skills: 'Python, pandas, SQL, R, Excel, matplotlib, statistics, PostgreSQL, regression modeling, R Shiny, data cleaning, Jupyter, Git',
    },
  },

  'mechanical-engineer-medical-device': {
    profile: 'Mechanical engineer and Ohio EIT who designs pump housings and brackets in SolidWorks. Makes GD&T production drawings, runs static stress checks in SolidWorks Simulation and works with suppliers and QA on first articles.',
    resume: {
      name: 'Hannah Fischer', email: 'hannah.fischer.me@email.com', phone: '(555) 402-3319', website: '',
      experience: [
        role('Mechanical Engineer I', 'Tarsus Industrial Pumps', 'Cleveland, OH', 'Jul 2022 – Present', [
          'Design pump housings and brackets in SolidWorks with GD&T drawings for production',
          'Run static stress checks in SolidWorks Simulation on 12 redesigned components',
          'Cut part cost 18% on a bracket redesign by switching from a machined part to sheet metal',
          'Support supplier first-article inspections and resolve nonconformances with QA',
          'Run tolerance stack-ups on housing and seal assemblies before releasing drawings',
          'Process engineering change orders for released parts and keep drawing revisions current',
          'Work with machinists and sheet metal suppliers on DFM reviews before quoting',
          'Wrote MATLAB scripts that size motor mounts from pump load data, cutting a day of hand calculations per design',
          'Designed and ran a vibration test plan for a new base frame with the test lab',
          'Wrote work instructions for assembling the redesigned housing and trained the assembly lead',
          'Keep the bill of materials and part numbers current in the company\'s PDM vault',
          'Visit 2 key suppliers each year with QA to review process capability on critical dimensions',
          'Answer customer questions on pump mounting and dimensions with the sales engineers',
        ]),
        role('Engineering Intern', 'Tarsus Industrial Pumps', 'Cleveland, OH', 'May 2021 – Aug 2021', [
          'Built a test fixture for seal leak testing',
          'Measured returned seals and logged failure modes for the reliability engineer',
          'Updated 30 legacy drawings to current drafting standards',
          'Ran pressure tests on prototype housings and wrote up the results',
        ]),
      ],
      projects: [
        { name: 'Senior design: compact water pump for field irrigation (2022)', bullets: [
          'Led a team of 4 that designed, built and tested a gas-engine water pump cart; delivered 15% more flow than the target',
          'Did the hand calculations for the frame and the impeller sizing, and machined the pump mounts in the student shop',
        ] },
      ],
      education: [edu('B.S. Mechanical Engineering', 'Case Western Reserve University', 'Cleveland, OH', '2018 – 2022', [
        'Member, Society of Automotive Engineers student chapter',
      ])],
      certifications: [
        'Engineer in Training (EIT) — Ohio — 2022',
        'Certified SolidWorks Associate (CSWA) — 2021',
      ],
      skills: 'SolidWorks, SolidWorks Simulation, GD&T, DFM, sheet metal design, MATLAB, first-article inspection, tolerance stack-ups, engineering change orders, test fixture design, vibration testing',
    },
  },
}
