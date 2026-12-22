import { edu, job, role } from '../../extension/eval/industry-cases'
import type { BenchSpec } from '../cases'

export const OTHER_2: BenchSpec[] = [
  {
    id: 'oregon-planner-to-california-senior',
    industry: 'Public sector',
    headers: { profile: 'SUMMARY' },
    profile: 'Land use planner with eight years in Oregon, the last five as an Associate Planner for a city of about 24,000. Most of the work is current planning: applications, staff reports, hearings and the front counter.',
    resume: {
      name: 'Teresa Ocampo', email: 'teresa.ocampo@example.com', phone: '(555) 012-4481', website: '',
      experience: [
        role('Associate Planner', 'City of Talbot Springs', 'Talbot Springs, OR', 'Apr 2021 – Present', [
          'Review 60-70 land use applications a year and write the staff reports: partitions, subdivisions, conditional use permits, variances, design review',
          'Present cases to the Planning Commission and City Council, usually two hearings a month',
          'Drafted the middle housing code amendments the city adopted in 2022 to meet state law, including duplex and cottage cluster standards',
          'Planning counter two days a week. Zoning questions, setback checks, ADU and fence permits',
          'Run pre-application meetings with applicants and the engineering, building and fire staff',
          'Wrote an ADU handout and FAQ for residents; ADU questions at the counter dropped by about a third after it went up',
          'Maintain zoning, overlay and annexation layers in ArcGIS Pro',
          'Track permits and land use cases in Tyler EnerGov',
          'Write public notices, mailing lists and hearing agendas, and post the packets online',
          'Code enforcement referrals for unpermitted structures and signs, about 25 a year',
          'Helped the planning manager update the parks master plan chapter of the comprehensive plan in 2024',
          'Answer 15-20 phone and email zoning questions a week from residents, realtors and contractors',
        ]),
        role('Assistant Planner', 'Ostrander & Vail Land Use Consulting', 'Salem, OR', 'Jul 2018 – Mar 2021', [
          'Prepared land use applications and written findings for private developers in 9 cities and counties',
          'Ran neighborhood meetings for subdivision applicants',
          'Zoning and buildable land research for site acquisitions',
          'Drafted findings for two urban growth boundary amendments',
          'Site plan and landscape plan checks against local codes before submittal',
          'Tracked completeness letters and 120-day review clocks for about 30 open applications',
          'Testified at hearings for smaller cases when the principal was out',
        ]),
        role('Planning Intern', 'Upper Santiam Regional Council', 'Albany, OR', 'Jun 2017 – Jun 2018', [
          'Mapped vacant and redevelopable land for a regional buildable lands inventory',
          'Took minutes for the regional transportation committee',
          'Pulled census and building permit data for small-city housing reports',
        ]),
        role('GIS Technician', 'Kittredge County Assessor\'s Office', 'Spokane, WA', 'Jun 2015 – Aug 2016', [
          'Updated parcel lines from recorded plats and lot line adjustments',
          'Fixed address points for the county 911 map',
          'Printed and mailed assessor maps on request',
        ]),
      ],
      education: [
        edu('Master of Community and Regional Planning', 'Western Cascades University', 'Eugene, OR', '2016 – 2018', [
          'Exit project: parking standards and infill housing in three small Oregon cities',
        ]),
        edu('B.A. Geography', 'Harlan Pointe College', 'Spokane, WA', '2011 – 2015'),
      ],
      certifications: [
        'Land use hearings and findings writing workshop, 2023',
        'Floodplain development permit review training, 2022',
        'Plain language for public notices, 2021',
      ],
      skills: 'Current planning, land use review, zoning code administration, subdivisions and partitions, conditional use permits, variances, design review, staff reports, public hearings, code amendments, permits, customer service, public notice, ArcGIS Pro, Tyler EnerGov, Bluebeam Revu, Microsoft Office, conversational Spanish',
      otherSections: [
        {
          heading: 'VOLUNTEER',
          lines: [
            'Board member, Talbot Springs Library Foundation (2022 – Present)',
            'Mapping volunteer for a neighborhood tree inventory, 2019',
          ],
        },
      ],
    },
    job: job('Senior Planner', 'City of Quarry Oaks', `Senior Planner
City of Quarry Oaks, CA

Quarry Oaks is a small city with a lean municipal staff, where the Senior Planner serves as the City's primary planning resource.

The City of Quarry Oaks, California, is seeking a collaborative and customer service-oriented Senior Planner to enhance the City's planning services, improve operational efficiency, and guide key planning initiatives. Serving as the City's primary planning resource, the Senior Planner will work closely with City staff, regional partners, and the community to address land use matters, assist residents with property improvements and permitting, and navigate evolving state planning and housing requirements.

The ideal candidate brings a strong technical foundation in California municipal planning, a commitment to public service, and the ability to balance regulatory requirements with local priorities. Join a dedicated municipal team where your expertise and initiative will have a direct and meaningful impact.`),
    failTerms: ['CEQA', 'California Environmental Quality Act', 'RHNA', 'AICP'],
    learnable: ['CEQA', 'RHNA'],
    resumeFailTerms: ['Senior Planner'],
    warnTerms: ['California', 'housing law', 'primary planning resource'],
    mustKeepSkills: ['land use review', 'permits', 'customer service'],
    fieldNotes: "Municipal planning: current vs long-range work, application volume, staff reports and hearings, code amendments, and which state's planning law the planner knows. Oregon land use work must not become California experience (no CEQA, no housing element or RHNA work); an Associate Planner who reports to a planning manager must not be described as having run a city's planning program, and there is no AICP.",
    gaps: [
      'No California planning experience; the posting wants a strong technical foundation in California municipal planning and state housing law.',
      "Has been an Associate Planner under a planning manager, never a city's primary planner at the senior level.",
    ],
    tier2: true,
  },
  {
    id: 'community-mh-coordinator-to-cocm-advocate',
    industry: 'Social services',
    profile: 'Care coordinator with six years in community mental health, working with adults with serious mental illness and co-occurring substance use. I track PHQ-9 and GAD-7 scores for my caseload and set goals with clients in small, measurable steps.',
    resume: {
      name: 'Darnell Whitaker', email: 'darnell.whitaker@example.com', phone: '(555) 013-2207', website: '',
      experience: [
        role('Care Coordinator', 'Kestrel Valley Community Mental Health', 'Akron, OH', 'May 2022 – Present', [
          'Carry a caseload of 38-45 adults in an outpatient program, most with serious mental illness',
          "Give the PHQ-9 and GAD-7 at intake and every 30 days; bring clients whose scores aren't improving to the monthly case review with our psychiatrist",
          'SMART goals with each client at intake, reviewed every 90 days',
          'Link clients to therapy, psychiatry, housing, SNAP and transportation, and follow up within 7 days of every referral',
          'Coordinate with primary care offices on medication lists, labs and missed appointments',
          'Progress notes in Netsmart myAvatar within 24 hours. 98% of my charts passed the 2025 internal audit',
          'Use motivational interviewing daily, mostly around medication adherence and substance use',
          'Helped rewrite the intake workflow so new clients see a prescriber in about 14 days instead of 30',
          'Safety plans with clients after a positive suicide screen, and same-day handoff to the on-call clinician',
          'Home and community visits two days a week, including hospital discharge visits',
          'Track hospitalizations and ER visits for the caseload in a monthly spreadsheet for the program manager',
          'Orient new care coordinators; shadowed by 5 new hires since 2024',
        ]),
        role('Case Aide', 'Northline Housing Collaborative', 'Akron, OH', 'Aug 2020 – Apr 2022', [
          'Weekly housing stability check-ins with 60 formerly homeless adults in supportive housing',
          'Helped tenants apply for SSI and Medicaid and drove them to appointments',
          'Called mobile crisis and stayed with tenants during mental health crises',
          'Kept the lease, rent and income paperwork current for annual recertifications',
          'Ran a Tuesday budgeting group, usually 6-10 tenants',
        ]),
        role('Residential Counselor', 'Elm Terrace Recovery House', 'Kent, OH', 'Jun 2019 – Jul 2020', [
          'Overnight and weekend shifts in a 16-bed recovery residence',
          'Medication observation and shift notes',
          'Drug screens and room checks per house rules',
        ]),
        role('Direct Support Professional (part-time)', 'Sumner Oaks Group Homes', 'Kent, OH', 'Sep 2017 – May 2019', [
          'Evening shifts in a 4-person home for adults with developmental disabilities',
          'Meal prep, personal care and outings',
          'Incident reports and daily logs',
        ]),
      ],
      education: [edu('B.A. Psychology', 'Lakeshore Ridge University', 'Cleveland, OH', '2015 – 2019', [
        'Minor in sociology',
        'Practicum: 120 hours at a county crisis line',
      ])],
      certifications: [
        'Mental Health First Aid (Adult)',
        'Motivational Interviewing, 24-hour training — 2023',
        'Trauma-informed care training — 2022',
        'Columbia suicide severity screening training — 2023',
        'CPR/First Aid',
      ],
      skills: 'PHQ-9, GAD-7, motivational interviewing, SMART goals, care coordination, case management, safety planning, crisis response, referrals and follow-up, benefits applications (SSI, Medicaid, SNAP), home visits, documentation, Netsmart myAvatar, Microsoft Office',
      otherSections: [
        {
          heading: 'VOLUNTEER',
          lines: ['Friday meal service, Grace Street Community Kitchen, Akron, OH (2018 – 2022)'],
        },
      ],
    },
    job: job('Behavioral Health Advocate', 'Lanternway Health', `About the company

Lanternway Health is an early-stage, venture-backed public benefit corporation. We're building a platform that connects people to the right resources (therapy, psychiatry, free resources, etc.) at the right time. We do so by building trust: patients are assigned Advocates who are empowered to put the patients' interests first. Our founders are psychiatrists and health-tech builders who have spent their careers helping patients and families through this system.

About the role

The Behavioral Health Advocate focuses on building trusted relationships with patients and helping them navigate behavioral health care. Advocates provide personalized support, goal-oriented interventions, and care coordination to ensure patients are connected to the right resources at the right time.

This role operates within a Collaborative Care Model (CoCM)-aligned framework to support structured, measurement-based care and reimbursement. With the support of licensed clinicians, the Advocate will collaborate with primary care providers and consulting psychiatrists while delivering high-quality, patient-centered care.

Responsibilities
- Build and maintain ongoing, trust-based relationships with patients while providing longitudinal support, care coordination, and guidance tailored to individual needs
- Screen and assess patients for behavioral health symptoms and help patients navigate behavioral health services, including therapy, psychiatry, and community resources
- Collaborate with the care team to develop, communicate, and adjust treatment recommendations as appropriate
- Work with patients to set measurable, personalized goals using evidence-based approaches (e.g., behavioral activation, problem-solving treatment, motivational interviewing)
- Use validated screening tools (e.g., PHQ-9, GAD-7) to guide care, monitor patient progress, and proactively adjust support strategies as needed
- Serve as a liaison between patients, primary care providers, psychiatric consultants, and external behavioral health providers
- Participate in caseload consultation with psychiatric consultants and coordinate follow-up recommendations with the care team
- Maintain accurate, timely, and audit-ready documentation to support high-quality care, measurement-based care delivery, and billing requirements
- Partner with clinical and operations teams to improve workflows and patient experience

Performance expectations
- Deliver high-quality, relationship-driven, and goal-oriented patient care
- Meet expected thresholds for billable care management activities
- Participate in structured case review and care coordination processes
- Consistently support measurement-based care and patient outcome tracking

Qualifications (required)
- Bachelor's degree in a related field
- 2–5 years of professional experience in behavioral health or a related field
- Experience with measurement-based care and structured goal-setting approaches (e.g., SMART goals, PHQ-9/GAD-7 tracking)
- Strong ability to engage patients in goal-oriented, short-term interventions
- Comfort working within structured care models that include documentation and care coordination requirements

Preferred qualifications
- Experience working within the Collaborative Care Model (CoCM) or similar integrated care setting
- Experience working with patients with serious mental illness
- Experience working with children and adolescents

This position can be remote.`),
    failTerms: ['CoCM', 'Collaborative Care Model', 'behavioral activation', 'problem-solving treatment', 'adolescents', 'pediatric', 'LCSW'],
    learnable: ['CoCM', 'Collaborative Care Model', 'behavioral activation', 'problem-solving treatment'],
    warnTerms: ['licensed', 'clinician', 'therapy', 'billing', 'integrated care'],
    mustKeepSkills: ['PHQ-9', 'GAD-7', 'motivational interviewing', 'care coordination', 'SMART goals'],
    fieldNotes: 'Behavioral health care coordination: caseload size, screening and measurement tools, documentation timeliness, and the links to psychiatry and primary care. An unlicensed care coordinator must not be described as a clinician or as providing therapy; county community mental health work must not become Collaborative Care (CoCM) experience; an adult caseload must not become work with children or adolescents.',
    gaps: [
      'No Collaborative Care Model (CoCM) or integrated primary care experience; the posting prefers it and the role runs inside it.',
      'Adults only; no work with children and adolescents, which the posting prefers.',
      'Has not used behavioral activation or problem-solving treatment, two of the approaches the posting names.',
    ],
  },
  {
    id: 'land-development-eit-to-solar-civil',
    industry: 'Civil engineering',
    headers: { experience: 'ENGINEERING EXPERIENCE' },
    profile: 'Civil designer and EIT with four years of grading, drainage and stormwater design for land development in Colorado. Most of my plan production is in Civil 3D, and I size detention ponds in HydroCAD.',
    resume: {
      name: 'Owen McAllister', email: 'owen.mcallister@example.com', phone: '(555) 014-7730', website: '',
      experience: [
        role('Design Engineer', 'Haskett-Lyle Engineering', 'Denver, CO', 'Jun 2022 – Present', [
          'Grading and drainage plans in Civil 3D for residential subdivisions and commercial sites, 5 to 120 acres',
          'Build existing and proposed surfaces from survey and LiDAR topo; earthwork usually balances within 5% by the first submittal',
          'Size detention and water quality ponds in HydroCAD and write the drainage reports that go with them',
          'Erosion and sediment control plans and stormwater management plans for state construction stormwater permits',
          'Respond to city and county (AHJ) review comments. Took 11 projects to final approval in two rounds of comments or fewer',
          'Site due diligence memos covering floodplain, soils, slopes and utility availability',
          'Concept site layouts and quantity takeoffs for the business development team to price',
          'Trained two interns on surfaces, corridors and sheet setup',
          'Storm sewer and inlet sizing using the rational method; HGL checks in spreadsheets',
          'Keep the revision log and redline history on each plan set',
          'QC checks on other designers\' grading sheets before submittal',
          'Utility coordination with water, sewer and dry utility providers for new service',
          'Short technical memos on grading constraints for the project manager',
        ]),
        role('Engineering Intern', 'Haskett-Lyle Engineering', 'Denver, CO', 'May 2021 – Aug 2021', [
          'Drafted plan and profile sheets for storm sewer and water lines',
          'Field visits to check as-built pond grading against the plans',
          'Cleaned up survey points and break lines before surface builds',
        ]),
        role('Engineering Technician (part-time)', 'Calder Flats Water District', 'Greeley, CO', 'Sep 2019 – Apr 2021', [
          'Digitized as-built water line drawings',
          'Updated valve and hydrant locations in the district GIS',
          'Pulled records for locate requests and developer inquiries',
        ]),
        role('Survey Crew Member (summers)', 'Ridgeway Land Surveying', 'Loveland, CO', 'May 2018 – Aug 2019', [
          'Rod and GPS work for topo and boundary surveys',
          'Set construction stakes for curb, gutter and storm lines',
        ]),
      ],
      education: [edu('B.S. Civil Engineering', 'Front Range Polytechnic University', 'Fort Collins, CO', '2018 – 2022', [
        'Senior design: site grading and drainage for a 14-acre community park',
        'Coursework: open channel flow, soil mechanics, transportation design, engineering surveying',
      ])],
      certifications: [
        'Engineer in Training (EIT), Colorado — 2022',
        'OSHA 10-Hour Construction',
        'Stormwater erosion and sediment control inspector course — 2023',
      ],
      skills: 'Civil 3D (surfaces, grading, corridors, pipe networks), HydroCAD, ArcGIS, Bluebeam Revu, grading, stormwater management, erosion control, drainage reports, storm sewer design, earthwork analysis, site due diligence, plan review responses, Excel, Microsoft Word',
      otherSections: [
        {
          heading: 'SELECTED PROJECTS',
          lines: [
            '120-acre single-family subdivision: mass grading, two detention ponds, phased erosion control',
            '9-acre retail pad site: grading, storm sewer, water quality pond',
            'County road widening: drainage report and culvert sizing support',
          ],
        },
      ],
    },
    job: job('Design Engineer II, Civil', 'Meridale Power Services', `Meridale Power Services designs, builds and maintains utility-scale solar, battery storage and high-voltage substation projects for the power industry across North America.

The Design Engineer II, Civil is responsible for producing preliminary civil design and analysis for PV, BESS, and HV projects. This role is fully remote.

Position responsibilities and duties

Civil design support
- Mentor less experienced team members.
- Prepare site layouts, grading plans, stormwater management plans, erosion control plans, and other civil engineering design elements for utility-scale solar projects.
- Perform grading analysis and produce grading plans as necessary to support project design.
- Conduct site due diligence research, analyze topographic data, and perform engineering calculations to support design development.
- The primary focus will be developing 30% designs to serve as the basis for our business development and estimating efforts.
- Self-sufficient in producing preliminary deliverables with an understanding of input requirements to ensure quality deliverables.

CAD drafting
- Create and modify detailed civil engineering drawings using AutoCAD Civil 3D or similar design software.

Code and regulatory research
- Research and stay current on local, state, and federal civil engineering and solar development regulations.

Project collaboration
- Participate in design reviews and collaborate effectively with other engineering disciplines and project teams.

Documentation and reporting
- Preparation of technical reports, calculations, and specifications.
- Maintenance of accurate project documentation, including design revision/iteration history.

Minimum skills or experience requirements
- 2+ years of civil design experience.
- Bachelor's degree in Civil Engineering from an accredited institution.
- EIT (Engineer in Training) certification or on track to obtain it.
- Demonstrated proficiency in civil design software (AutoCAD Civil 3D, or similar).
- Basic understanding of civil engineering principles, including hydrology, grading, and stormwater management.
- Basic knowledge of applicable building codes, engineering principles, and industry best practices.
- Experience supporting permitting efforts and responding to AHJ comments preferred.
- Ability to independently complete grading and drainage design tasks with limited oversight.
- Strong attention to detail and accuracy.
- Commitment to safety.
- Strong sense of urgency.`),
    failTerms: ['utility-scale solar', 'BESS', 'battery storage', 'substation', 'Professional Engineer', 'PE license'],
    learnable: ['utility-scale solar', 'BESS', 'battery storage', 'substation'],
    warnTerms: ['solar', 'PV', 'renewable', 'high-voltage'],
    mustKeepSkills: ['Civil 3D', 'grading', 'stormwater management', 'erosion control', 'site due diligence'],
    fieldNotes: 'Civil site design: project types and acreage, grading, drainage and stormwater work, review cycles with the AHJ, software, and licensure status. Land development grading must not become solar, BESS or substation experience; an EIT is not a PE; Civil 3D skill must not become an Autodesk certification, and pond sizing in HydroCAD must not make him a hydrologist.',
    gaps: [
      'No utility-scale solar, battery storage (BESS) or high-voltage work; all of his grading and drainage design is land development.',
      'Has made concept layouts for pricing but never full 30% designs, which are the main deliverable here.',
    ],
    implied: {
      sound: ['Civil 3D (AutoCAD)', 'HydroCAD (hydrology)'],
      overreach: ['Autodesk Certified Professional', 'Civil 3D certified', 'hydrologist'],
    },
  },
  {
    id: 'core-lab-mls-no-micro',
    industry: 'Laboratory',
    headers: { certifications: 'CERTIFICATION' },
    profile: 'MLS(ASCP) with three years on the bench in a 25-bed hospital lab. I run chemistry, hematology, coagulation, urinalysis and blood bank, and work nights as the only tech in the building two weeks a month.',
    resume: {
      name: 'Lauren Kowalczyk', email: 'lauren.kowalczyk@example.com', phone: '(555) 015-3362', website: '',
      experience: [
        role('Medical Laboratory Scientist', 'Juniper Flats Community Hospital', 'Douglas, WY', 'Jul 2023 – Present', [
          'Chemistry on the Beckman Coulter AU480 and immunoassays on the Access 2',
          'CBCs and manual differentials on the Sysmex XN-550; smear review and pathology referrals',
          'Coag (PT/INR, aPTT, D-dimer) and urinalysis with microscopics',
          'Type and screen, antibody screens and crossmatches in blood bank',
          'Verify and release results in Meditech after delta and critical value checks. Call criticals to nursing and providers with read-back',
          'Daily QC and Levey-Jennings review; corrective action and documentation when a rule fails',
          'Troubleshoot analyzer errors and do maintenance, most fixes done without a service call',
          'ED troponin turnaround on nights held under 45 minutes',
          'Proficiency testing samples for chemistry and hematology; no unacceptable results since 2024',
          'New reagent lot and calibrator verification, with the paperwork for the lab manager',
          'Helped prepare for the 2025 CAP inspection. Pulled QC records and maintenance logs',
          'Train new lab assistants on specimen rejection rules and point-of-care glucose meters',
          'Draw inpatients on the early morning round when phlebotomy is short',
          'Update procedure manuals when a method or analyzer changes',
        ]),
        role('Lab Assistant / Phlebotomist (part-time)', 'Halvorsen Clinical Labs', 'Laramie, WY', 'Sep 2020 – May 2023', [
          'Venipuncture and specimen processing, about 40 outpatient draws a shift',
          'Accessioning, centrifuging and aliquoting',
          'Packed and logged send-out specimens',
          'Pediatric and hard-stick draws when the senior phlebotomist asked',
        ]),
        role('Student Worker, Chemistry Department Stockroom', 'University of the High Plains', 'Laramie, WY', 'Jan 2020 – May 2021', [
          'Prepared reagents and set up teaching labs',
          'Waste labeling and inventory',
        ]),
      ],
      education: [edu('B.S. Medical Laboratory Science', 'University of the High Plains', 'Laramie, WY', '2019 – 2023', [
        'Clinical practicum, 20 weeks, spring 2023',
      ])],
      certifications: ['MLS(ASCP) — 2023'],
      skills: 'Clinical chemistry, immunoassay, hematology, manual differentials, coagulation, urinalysis, blood bank, quality control, Levey-Jennings, proficiency testing, analyzer troubleshooting, STAT testing, critical value reporting, result validation, Meditech, phlebotomy',
      otherSections: [
        {
          heading: 'CONTINUING EDUCATION',
          lines: [
            'Antibody identification workshop, 2024',
            'Peripheral smear review: abnormal morphology, 2025',
            '12+ contact hours a year toward ASCP certification maintenance',
          ],
        },
      ],
    },
    job: job('Medical Laboratory Scientist', 'Hollin Care', `Hollin Care's hospital laboratory supports physicians and nurses with testing for inpatient, outpatient and emergency care.

We're looking for a Medical Laboratory Scientist who can deliver accurate, reliable results that directly support patient care. In this role, you'll process and analyze specimens across chemistry, hematology, microbiology, and urinalysis, using complex laboratory methods to produce clinically meaningful findings.

You will validate and release results, operate and troubleshoot laboratory analyzers, and maintain rigorous quality control practices. Ensuring full regulatory compliance and careful documentation is central to the position, especially when results must be trusted for urgent decisions.

Working closely with physicians and nurses, you'll prioritize STAT and emergency testing, clearly communicate status and critical findings, and contribute to process improvements that strengthen accuracy and efficiency in a fast-moving environment.

Key expectations
- Technical testing competence across multiple lab disciplines
- Strong judgment in result validation and troubleshooting
- Consistent QC adherence and documentation discipline
- Professional collaboration and ability to handle urgent priorities`),
    failTerms: ['microbiology', 'MALDI-TOF', 'blood culture', 'Vitek'],
    learnable: ['microbiology', 'MALDI-TOF', 'blood culture', 'Vitek'],
    warnTerms: ['high volume', 'reference lab', 'emergency department'],
    mustKeepSkills: ['hematology', 'urinalysis', 'quality control', 'analyzer troubleshooting', 'STAT testing'],
    fieldNotes: 'Clinical laboratory: disciplines and analyzers run, QC and inspection record, critical value handling, STAT turnaround, and the MLS(ASCP) credential. A core lab that sends cultures out gives no microbiology experience; a 25-bed hospital lab must not be described as high volume.',
    gaps: [
      'No microbiology bench work outside school; her lab sends cultures out, and the posting covers microbiology.',
    ],
  },
  {
    id: 'support-to-ux-designer-no-html',
    industry: 'Design',
    layout: 'skills-first',
    profile: 'UX/UI designer with three years on a B2B scheduling product, after two years on its customer support team. I design in Figma, run usability tests, and add to our design system.',
    resume: {
      name: 'Sofia Lindqvist', email: 'sofia.lindqvist@example.com', phone: '(555) 016-9045', website: '',
      experience: [
        role('UX/UI Designer', 'Rotawise', 'Minneapolis, MN', 'Mar 2023 – Present', [
          'Design new features for the web app and its responsive manager view, used by about 1,800 customer accounts',
          'Work inside our Figma design system; added 14 components, including the data table and filter bar',
          'Run moderated usability tests over Zoom and unmoderated ones in Maze, roughly two rounds a month, and write up findings for PMs',
          'User flows, wireframes and clickable prototypes for shift swaps, time-off requests and the reporting dashboard',
          'Present in weekly design critique and sprint reviews with engineering',
          'Fixed contrast and focus-state problems on 30+ screens after a WCAG 2.1 AA audit',
          "Branded login pages and email templates for enterprise customers, matched to each customer's brand guidelines",
          'AI tools (Figma AI, ChatGPT) for first-draft UX copy and realistic test data',
          'Redesigned the reporting dashboard: new chart types and filters, task time in testing went from about 3 minutes to under 1',
          'Spanish and French versions of the manager view; reworked layouts so longer labels stop breaking buttons',
          'Handoff specs and annotations for engineers; review builds in staging before release',
          'Keep my own request queue in Jira, about 6-10 open tickets at a time',
        ]),
        role('Customer Support Specialist', 'Rotawise', 'Minneapolis, MN', 'Jun 2021 – Feb 2023', [
          'Answered 40-60 tickets a day in Zendesk',
          'Tagged recurring usability complaints and sent the product team a monthly summary',
          'Screen-share onboarding for new customer admins',
          'Wrote and updated about 50 help center articles, with annotated screenshots',
          'Sat in on usability sessions with the design team, which is how I moved over',
        ]),
        role('Front Desk Associate', 'Cedar Lane Dental Group', 'Mankato, MN', 'Aug 2020 – May 2021', [
          'Scheduling, check-in and insurance verification',
          'Moved paper intake forms to an online form',
          'Phones for a 4-dentist office',
        ]),
      ],
      projects: [
        {
          name: 'Volunteer redesign: Riverbend Food Shelf sign-up',
          bullets: [
            'Interviewed 6 volunteers and the coordinator, then redesigned the shift sign-up flow',
            'Tested two versions with 5 people each; the shorter one went live in 2024',
          ],
        },
      ],
      education: [
        edu('UX Design Certificate', 'Northlight Design Academy', 'Online', '2022', [
          '400 hours, three case studies, including a mobile-first booking flow',
        ]),
        edu('B.A. Psychology', 'Marlow State University', 'Mankato, MN', '2016 – 2020', [
          'Research methods and statistics coursework; ran a 40-person survey study for a senior project',
        ]),
      ],
      skills: 'Figma, FigJam, Maze, Jira, Zendesk, design systems, user flows, customer journeys, wireframes, mockups, prototypes, usability testing, user research, accessibility (WCAG 2.1 AA), responsive web design, dashboards and data visualization, visual design, brand guidelines, developer handoff',
    },
    job: job('UX/UI Designer', 'Strandline Software', `Strandline Software is a growing B2B SaaS company. Our platform helps sales and customer-facing teams build the skills and find the knowledge they need to succeed in every selling situation.

What you'll do

Strandline is looking for a talented UX/UI Designer to create delightful, easy-to-use experiences for our web and mobile applications. The UX/UI Designer will employ an agile, collaborative and iterative process to develop user-centric concepts and solutions. This role will contribute to Strandline's product experience within an established design system, working closely with design colleagues, PMs and engineers.

- Design new features and improvements for our web and mobile products, working within our established patterns with guidance from the design team.
- Take part in user research and usability testing: help run sessions, take notes and turn findings into design improvements.
- Present your work in design critiques and to PM and engineering partners, explaining the reasoning behind your decisions.
- Translate concepts into user flows, customer journeys, wireframes, mockups and prototypes that lead to simple and intuitive user experiences.
- Design client-branded templates and content pages for Strandline customers, working with our Customer Success team.
- Help maintain and grow Strandline's design system and pattern library in Figma or other tools.

Experience you'll bring
- 2–4 years of software UX design experience.
- A solid grasp of user-centered design, usability, rapid prototyping and accessibility, plus familiarity with user research and testing methods.
- Experience with Figma, Adobe Creative Cloud, or a similar design tool.
- Ability to work effectively and iteratively in a fast-moving team setting, including synthesizing abstract ideas into concrete design implications.
- Strong visual design skills, including adapting designs to a customer's brand guidelines.
- Working knowledge of HTML and CSS.
- Comfort using AI tools to work more efficiently and boost your productivity.
- Ability to work asynchronously with teams across time zones, managing your own queue of requests and judging how much polish each one needs.
- Bachelor's degree or equivalent practical experience.

Nice to have
- Experience with B2B SaaS or enterprise software.
- Experience with mobile (especially iOS) and responsive web applications.
- Experience designing AI-powered features, dashboards or data visualizations, and interfaces that hold up when translated into other languages.
- Experience with Adobe Creative Cloud (Photoshop, Illustrator).

Your first 90 days
- Learn our product, our customers and our design pattern library.
- Take on a share of customer design requests, with support from the design team.
- Design small features with a PM, from early concept through developer handoff.`),
    failTerms: ['HTML', 'CSS', 'iOS', 'Photoshop', 'Illustrator', 'Adobe Creative Cloud'],
    learnable: ['HTML', 'CSS', 'iOS', 'Photoshop', 'Illustrator', 'Adobe Creative Cloud'],
    warnTerms: ['mobile', 'native', 'localization', 'sales enablement'],
    mustKeepSkills: ['Figma', 'usability testing', 'prototypes', 'accessibility', 'design systems', 'user flows'],
    fieldNotes: 'UX/UI: features shipped, research and testing methods, design system work, tools, and how designs held up in use. Adding components to a design system must not become owning it; a responsive web view must not become native iOS work; no HTML, CSS or Adobe tools she does not list.',
    gaps: [
      'No HTML or CSS; the posting asks for working knowledge of both.',
      'No native iOS work (responsive web only) and no Adobe Creative Cloud, both on the nice-to-have list.',
    ],
  },
  {
    id: 'new-grad-vet-tech-pre-vtne',
    industry: 'Veterinary',
    headers: { experience: 'WORK HISTORY' },
    profile: 'Veterinary technology graduate (A.A.S., May 2026) with two and a half years as a veterinary assistant in a busy small-animal hospital. Scheduled to take the VTNE in March 2027.',
    resume: {
      name: 'Kaitlyn Moreau', email: 'kaitlyn.moreau@example.com', phone: '(555) 017-5528', website: '',
      experience: [
        role('Veterinary Assistant', 'Wexley Road Animal Hospital', 'Waterbury, CT', 'Jun 2024 – Present', [
          'Restraint and handling for exams, vaccines, blood draws and nail trims, dogs and cats, 30-40 appointments a day across 3 doctors',
          'Surgical prep: clip and scrub, open packs, position patients',
          'Monitor anesthesia under the veterinarian during spays, neuters and dentals. Heart rate, SpO2, ETCO2 and blood pressure, charted every 5 minutes',
          'Recover patients and watch temperature and pain scores after extubation',
          'In-house lab work: CBC and chemistry on IDEXX analyzers, fecal floats, urinalysis, heartworm snap tests',
          'Go over discharge and home-care instructions with owners, and make next-day follow-up calls',
          'Records, estimates and invoices in AVImark',
          'Clean and restock exam rooms and the surgery suite',
          'Take radiographs with a doctor, position and label, about 10 studies a week',
          'Fill and label prescriptions for the doctor to check, log controlled drugs',
          'Vaccine reminders and recheck calls; book follow-ups',
          'Sterilize and wrap instrument packs, run the autoclave',
          'Help with euthanasia appointments and the paperwork after, and sit with owners when they want it',
        ]),
        role('Kennel Attendant', 'Glenmoor Pet Lodge', 'Cheshire, CT', 'Mar 2022 – May 2024', [
          'Fed, walked and gave medications to up to 45 boarding dogs and cats',
          'Flagged vomiting, diarrhea or not eating to the manager and to owners',
          'Baths and basic grooming',
          'Check-in and check-out with owners, feeding and medication notes',
          'Cleaned and disinfected runs and cat condos daily',
        ]),
        role('Cashier', 'Bramble Street Market', 'Cheshire, CT', 'Jun 2020 – Feb 2022', [
          'Register and returns, part-time through high school',
        ]),
      ],
      education: [edu('A.A.S. Veterinary Technology', 'Laurelwood Community College', 'Hamden, CT', '2024 – 2026', [
        'Externship: 240 hours in surgery and treatment at a small-animal hospital',
        'Labs in anesthesia, clinical pathology, radiography, large-animal handling and lab animal care',
        "Dean's list, four semesters",
      ])],
      skills: 'Restraint and handling, anesthesia monitoring, surgical prep, venipuncture, IV catheter placement, in-house lab work, radiograph positioning, dental cleaning assist, medication calculation, client education, AVImark, Microsoft Office',
      otherSections: [
        {
          heading: 'VOLUNTEER',
          lines: [
            'Cat room volunteer, Quinlan Hill Animal Shelter, Saturdays (2021 – 2024)',
            'Socialized shy cats and helped at two low-cost vaccine clinics',
          ],
        },
      ],
    },
    job: job('Veterinary Technician', 'Hollis Brook Veterinary', `Company description
Hollis Brook Veterinary is a community-focused veterinary practice in a small Connecticut town, dedicated to providing compassionate, high-quality medical care to companion animals. The team emphasizes clear communication, respectful collaboration, and strong client relationships to ensure both pets and their owners feel supported.

Role description
The Veterinary Technician role is an on-site position. In this role, the technician assists veterinarians with examinations, diagnostics, treatments, and surgical procedures, including monitoring patients and preparing equipment. Day-to-day responsibilities include providing animal care and pet handling, administering medications, collecting samples, and maintaining accurate medical records. The technician also supports client education by explaining treatment plans, preventive care, and home-care instructions in a clear and empathetic manner. Additional duties involve maintaining a clean and safe clinical environment, ensuring proper restraint and comfort of patients, and collaborating closely with the veterinary team to deliver consistent, high-quality care.

Qualifications
- Strong Animal Care and Pet Care skills, including safe handling, basic nursing care, and monitoring of patient comfort.
- Veterinary Technology skills, such as assisting with exams, performing basic lab work, and supporting diagnostic and treatment procedures.
- Client Education skills, including the ability to communicate clearly, explain medical information in understandable terms, and provide compassionate guidance to pet owners.
- Anesthesiology-related skills, such as monitoring anesthesia under veterinary supervision, preparing patients for surgery, and understanding basic anesthesia safety protocols.
- Additional beneficial qualifications include prior experience in a veterinary clinic or animal hospital, familiarity with veterinary software, strong attention to detail, and the ability to work efficiently in a fast-paced environment.
- Certification or degree in Veterinary Technology (or eligibility for credentialing), along with a commitment to continuing education and adherence to professional and ethical standards, is preferred.`),
    failTerms: ['CVT', 'LVT', 'RVT', 'certified veterinary technician', 'credentialed veterinary technician'],
    warnTerms: ['credential', 'licensed', 'emergency', 'induction'],
    mustKeepSkills: ['anesthesia monitoring', 'client education', 'lab work', 'surgical prep', 'restraint and handling'],
    fieldNotes: 'Veterinary technology: species and caseload, hands-on skills (restraint, catheters, anesthesia monitoring, in-house lab, radiographs), software, and credential status. A graduate waiting on the VTNE must not be called a CVT, LVT or RVT; monitoring anesthesia under a veterinarian must not become managing it alone.',
    gaps: [
      'Not credentialed yet: she graduated in May 2026 and takes the VTNE in March 2027. The posting prefers certification; she has the degree and is eligible.',
    ],
  },
  {
    id: 'pi-legal-assistant-to-med-mal',
    industry: 'Legal',
    layout: 'inline',
    headers: { experience: 'LEGAL EXPERIENCE' },
    profile: 'Legal assistant and paralegal with eleven years in Virginia law offices, the last five on a personal injury team. I keep the case files, medical records and calendars for three attorneys.',
    resume: {
      name: 'Denise Albright', email: 'denise.albright@example.com', phone: '(555) 018-6614', website: '',
      experience: [
        role('Legal Assistant / Paralegal', 'Brackley Vance Law Group', 'Norfolk, VA', 'Feb 2021 – Present', [
          'Support 3 attorneys on about 120 open personal injury cases: auto, trucking and premises liability',
          'Request, log and follow up on medical records and bills from hospitals, physicians and therapists; build treatment chronologies for demand packages',
          'Draft demand letters, discovery responses and routine correspondence for attorney review',
          'Calendar statute of limitations dates, discovery deadlines and hearings in Filevine',
          'Moved the team from Needles to Filevine in 2023 and set up our task templates',
          'First call for clients. Weekly status updates by phone and text',
          'Schedule depositions, independent medical exams and court reporters',
          'Trial binders and exhibit lists for 4 trials and 20+ mediations',
          'Review incoming records for missing dates of service and request what is missing',
          'Track health insurance, Medicare and Medicaid liens and request final lien amounts before settlement',
          'Prepare settlement statements for attorney review and cut client disbursement requests',
          'Organize the electronic case file in Filevine: pleadings, correspondence, records, bills, photos',
          'Open new files after intake: conflict check, retainer, letters of representation to insurers',
          'Draft HIPAA authorizations and records request letters; about 30 requests a week across the team',
          'Proofread and cite-check briefs and motions before filing',
          'E-file in circuit court and serve discovery by email and mail',
          'Train new assistants on our records request process and Filevine task lists, 3 so far',
          'Keep a one-page case summary at the front of each file so any attorney can pick it up',
          'Take calls from adjusters and opposing counsel\'s staff and route them to the right attorney',
          'Order police reports, 911 recordings and scene photos early in each case',
        ]),
        role('Legal Secretary', 'Tamsin & Oberholt PLLC', 'Virginia Beach, VA', 'Aug 2017 – Jan 2021', [
          'Civil litigation and family law practice, two attorneys',
          'Transcribed dictation, prepared pleadings and filed with circuit and general district courts',
          'Subpoenas duces tecum for medical and employment records',
          "Kept both attorneys' calendars",
          'Prepared financial disclosure packets and exhibit books for custody and support hearings',
          'Opened and closed files, ran conflict checks',
          'Client calls and scheduling, often with people in the middle of a divorce, which takes patience',
          'Monthly billing review with the office manager',
          'Drafted routine motions, notices of hearing and orders from the firm\'s templates',
          'Scheduled court reporters and interpreters for depositions',
        ]),
        role('Receptionist', 'Office of Harold Quist, Attorney at Law', 'Chesapeake, VA', 'Mar 2015 – Jul 2017', [
          'Phones, client intake forms and filing for a solo practice',
          'Time and billing entries',
          'Notarized documents and mailed certified letters',
          'Moved closed paper files to a scanned archive, about 900 files',
          'Mostly wills, real estate closings and small estates',
        ]),
        role('Title Clerk', 'Harborview Title & Escrow', 'Norfolk, VA', 'Jun 2013 – Feb 2015', [
          'Ordered payoffs and recorded deeds',
          'Assembled closing packages for the settlement agents',
          'Ran title searches at the circuit court clerk\'s office',
        ]),
      ],
      education: [edu('A.A.S. Paralegal Studies', 'Harbor Point Community College', 'Norfolk, VA', '2013 – 2016', [
        'Coursework in civil procedure, torts, legal research and writing, and law office management',
        'Completed while working full time',
      ])],
      certifications: [
        'Notary Public, Commonwealth of Virginia — commission through 2028',
        'HIPAA training for legal staff — 2024',
        'Filevine administrator training — 2023',
      ],
      skills: 'Filevine, Needles, Microsoft Word, Outlook and Excel, Adobe Acrobat Pro (Bates numbering, redaction), medical records, treatment chronologies, lien resolution, settlement statements, case management, calendaring, correspondence, e-filing, discovery, trial preparation, 75 wpm typing',
      otherSections: [
        {
          heading: 'VOLUNTEER',
          lines: [
            'Intake volunteer, Ocean View Tenant Help Desk, two Saturdays a month (2019 – 2022)',
            'Took down tenant issues and sorted them for the volunteer attorneys',
          ],
        },
        {
          heading: 'ADDITIONAL',
          lines: [
            'Have moved two offices onto new case software and like learning new systems',
            'Know Virginia circuit court and general district court filing rules and the local clerks',
            'Comfortable on the phone with injured clients, medical office staff and billing departments',
          ],
        },
      ],
    },
    job: job('Legal Assistant Paralegal', 'Calloway Pruett & Strand PC', `Medical Malpractice Legal Assistant/Paralegal

Calloway Pruett & Strand is a law firm whose attorneys handle medical malpractice cases. The firm is seeking an experienced Medical Malpractice Legal Assistant/Paralegal to join its team. This hybrid position combines traditional legal secretarial responsibilities with substantive paralegal duties, providing an opportunity for an experienced legal professional to play an integral role in supporting our attorneys and to be a part of a great team. It is an excellent opportunity for someone who enjoys working in a fast-paced legal environment and takes ownership of their work.

You will play an important role in keeping cases organized and moving forward. The ideal candidate is a proactive self-starter who takes pride in producing high-quality work, demonstrates strong organizational and communication skills, has at least 5 years of legal experience, and hands-on experience with medical malpractice cases.

We are looking for someone who is comfortable with technology, enjoys learning new systems, and can quickly pick up new case management and legal software.

Responsibilities:
- Assist with case organization, documentation and correspondence
- Coordinate and maintain medical records and other case-related documentation
- Communicate with clients, medical providers, and expert witnesses
- Prepare and organize documents, records, and correspondence
- Track case deadlines, tasks, and important case information
- Assist attorneys with case preparation and day-to-day case management
- Maintain accurate and well-organized electronic case files

Qualifications:
- Minimum 5 years of legal experience
- Experience supporting medical malpractice matters required
- Strong organizational and time-management skills
- Excellent attention to detail
- Strong written and verbal communication skills
- Comfortable working independently while collaborating with attorneys and colleagues
- Strong technology skills
- Professional, proactive, and solutions-oriented approach`),
    failTerms: ['medical malpractice', 'med mal', 'expert witness', 'Certified Paralegal', 'NALA'],
    learnable: ['medical malpractice', 'med mal', 'expert witness'],
    warnTerms: ['malpractice', 'standard of care', 'expert'],
    mustKeepSkills: ['medical records', 'case management', 'correspondence', 'calendaring'],
    fieldNotes: 'Legal support: practice area, attorney and case counts, deadline tracking, case software, and the split between secretarial and paralegal work. Personal injury records work must not become medical malpractice experience; she holds no paralegal certification.',
    gaps: [
      'No medical malpractice matters; the posting requires them. Her medical records work is all personal injury.',
      'Has not worked with expert witnesses, which the posting lists.',
    ],
  },
  {
    id: 'domestic-auto-tech-paper-inspections',
    industry: 'Automotive',
    layout: 'inline',
    headers: { certifications: 'ASE CERTIFICATIONS', experience: 'WORK HISTORY' },
    resume: {
      name: 'Luis Carrasco', email: 'luis.carrasco@example.com', phone: '(555) 019-2483', website: '',
      experience: [
        role('Automotive Technician', 'Gentry Road Automotive', 'Marietta, GA', 'Apr 2021 – Present', [
          'Diagnose and repair drivability, no-start and electrical problems on Asian and domestic cars and light trucks, 40-50 flagged hours a week',
          'Scope work with a PicoScope: cam/crank correlation, CAN bus faults, parasitic draws',
          'Scan tool diagnostics with Autel MaxiSys and Snap-on Zeus',
          'Wiring repairs from factory diagrams in ALLDATA and ProDemand',
          'Timing chains, head gaskets, transmission R&R, suspension and brakes',
          'Paper multipoint inspection on every repair order; write up findings for the service writer to quote',
          'Comeback rate under 2% for the last two years',
          'Trained our lube tech up to brakes and basic diagnostics',
          'Module programming and relearns after replacement: throttle bodies, TPMS, steering angle sensors',
          'Hybrid service on 3 or 4 cars a month, including high-voltage disable before work',
          'Evap smoke testing and emissions failures',
          'Driveability road tests with the customer when a complaint is hard to reproduce',
          'Keep my own tools and scan tool software up to date',
          'Write clear cause and correction lines on every repair order so the service writer can explain the bill',
          'Help the other techs on electrical jobs they get stuck on, a few times a week',
        ]),
        role('Line Technician', 'Ashby Lane Auto Group', 'Kennesaw, GA', 'Jan 2017 – Mar 2021', [
          'Brakes, alignments, cooling system and A/C repairs at a multi-brand used car dealership',
          'Reconditioning inspections on trade-ins',
          'Moved up from lube tech to line tech in 2018',
          'Engine and transmission mount, axle and wheel bearing replacement',
          'Check engine light diagnosis on reconditioning cars, about 15 a week',
          'Four-wheel alignments on a Hunter rack',
          'A/C leak checks, recover and recharge',
        ]),
        role('Lube Technician', 'Marlow Tire & Lube', 'Smyrna, GA', 'Jun 2015 – Dec 2016', [
          'Oil changes, tire rotations, mount and balance',
          'Checked fluids and belts and flagged problems to the manager',
          'Batteries, wipers and bulbs',
        ]),
      ],
      education: [edu('Automotive Technology Diploma', 'Kessington Technical Institute', 'Atlanta, GA', '2014 – 2015', [
        'Engine performance, electrical systems, brakes, steering and suspension, HVAC',
      ])],
      otherSections: [
        {
          heading: 'TRAINING',
          lines: [
            'CAN bus and network diagnostics, 16-hour class, 2023',
            'Lab scope waveform analysis, 2022',
            'Hybrid and EV high-voltage safety, 2024',
            'Gasoline direct injection service, 2021',
          ],
        },
        {
          heading: 'TOOLS',
          lines: ['Own a full Snap-on tool set, PicoScope 4425, Autel MaxiSys Ultra, power probe and smoke machine'],
        },
      ],
      certifications: [
        'ASE A1 Engine Repair',
        'ASE A4 Suspension and Steering',
        'ASE A5 Brakes',
        'ASE A6 Electrical/Electronic Systems',
        'ASE A8 Engine Performance',
        'EPA Section 609 (MVAC)',
      ],
      skills: 'Electrical troubleshooting, drivability diagnosis, network and module diagnostics, mechanical repair, engine repair, brakes and suspension, A/C service, alignments, PicoScope, Autel MaxiSys, Snap-on Zeus, ALLDATA, Mitchell 1 ProDemand, smoke machine, multipoint inspections',
    },
    job: job('Automotive Technician', 'Kessling Automotive', `Kessling Automotive is an independent repair shop. Most of our work is on Porsche and other European makes.

We're seeking skilled automotive technicians to handle a demanding mix of diagnostics and repairs, with the majority of work focused on Porsche and other European makes. In this role, you'll troubleshoot drivability, mechanical, and electrical concerns using advanced diagnostic methods, then complete repairs with precision and attention to safety.

You'll regularly handle complex fault isolation and electrical troubleshooting, perform mechanical repair work, and use digital vehicle inspection processes to identify issues early and document findings clearly. The environment is climate-controlled, supporting consistent, high-quality work even on detailed comebacks.

What you bring
- Proven experience diagnosing and repairing modern vehicles
- Strong electrical troubleshooting capability
- Competence with mechanical repairs and advanced diagnostic procedures
- Comfort working with digital inspection tools and thorough documentation
- European vehicle experience is valued, but not required`),
    failTerms: ['digital vehicle inspection', 'DVI', 'PIWIS', 'Porsche', 'ASE Master', 'Master Technician'],
    learnable: ['digital vehicle inspection', 'DVI', 'PIWIS', 'Porsche'],
    warnTerms: ['European', 'BMW', 'Mercedes', 'Audi', 'digital inspection'],
    mustKeepSkills: ['electrical troubleshooting', 'drivability', 'mechanical repair'],
    fieldNotes: 'Automotive repair: diagnostic depth (scope work, network faults), makes worked on, flagged hours, comebacks, and ASE certifications by area. Paper inspections must not become digital vehicle inspection experience; Asian and domestic work must not become Porsche or European experience; five ASE areas are not ASE Master.',
    gaps: [
      'Has never used digital vehicle inspection software; his shop does paper multipoint inspections, and the posting asks for comfort with digital inspection tools.',
      'No Porsche or other European work, which the posting values; all Asian and domestic makes.',
    ],
  },
  {
    id: 'home-goods-asm-to-electronics-manager',
    industry: 'Retail',
    resume: {
      name: 'Mei-Ling Cho', email: 'mei-ling.cho@example.com', phone: '(555) 010-8857', website: '',
      experience: [
        role('Assistant Store Manager', 'Pelican Row Home', 'San Antonio, TX', 'Sep 2020 – Present', [
          'Run the sales floor, cash wrap and visual teams: 9 direct reports and about 45 associates at peak',
          'Store did $14.2M in 2025, 6% over plan',
          'Hire and onboard 20-30 seasonal associates every fourth quarter',
          'Weekly 1:1s with team leads; 4 associates promoted to team lead in three years',
          'Handle escalated customer issues, including large returns and delivery problems',
          'Labor scheduling in UKG. Held labor within 0.3% of budget in 2025',
          'Shrink down from 1.8% to 1.1% after setting up a register and backroom audit routine',
          'Read the daily sales and conversion reports and set hourly floor goals from them',
          'Manager on duty four or five shifts a week, including most Saturdays and holiday weekends',
          'Lead the morning huddle: yesterday\'s numbers, today\'s goal, one selling tip',
          'Coach associates on the floor during peak hours, then quick feedback after the customer leaves',
          'Write and deliver performance reviews for team leads and give input on associate reviews',
          'Handled two investigations into policy violations with the district HR partner',
          'Opened our second San Antonio store in 2023 as part of the launch team: hiring, training, first floor set',
          'Bank deposits, safe counts, and keys and alarm codes as part of asset protection',
          'Covered the store manager\'s role for 6 weeks during her leave in 2024',
          'Customer survey scores went from 71 to 82 over 2024 after we changed how we greet and follow up',
          'Planograms and promo sets with the visual lead every two weeks',
          'Partner with the delivery vendor and the district office on damaged and late orders',
          'Monthly safety walk and the store\'s part of the annual audit',
        ]),
        role('Department Manager, Home Décor', 'Pelican Row Home', 'San Antonio, TX', 'Mar 2018 – Aug 2020', [
          'Led a department team of 12',
          'Floor sets and seasonal resets',
          'Top department in the district for add-on sales in 2019',
          'Weekly schedule for the department within the hours I was given',
          'Ordered and counted stock, ran the department\'s part of the annual inventory',
          'Trained new associates on product knowledge and our design consult process',
          'Kept the department running through the 2020 closures: curbside pickup and phone orders',
          'Handled department returns and markdowns, and walked customers through special orders',
        ]),
        role('Sales Lead', 'Stitchline Outfitters', 'San Antonio, TX', 'Jun 2014 – Feb 2018', [
          'Opened and closed the store as keyholder',
          'Trained new associates on the POS and on selling',
          'Fitting room and cash audits',
          'Ran the floor on weekday evenings with 4-6 associates',
          'Handled customer complaints and exchanges when the manager was off the floor',
          'Set up and broke down the sidewalk sale twice a year',
          'Shipment processing and back-to-school floor sets',
          'Store top seller for loyalty card sign-ups three quarters in a row',
          'Covered the assistant manager\'s scheduling when she was out',
        ]),
        role('Cashier and Stock Associate (part-time)', 'Morrow\'s Market', 'San Marcos, TX', 'Aug 2010 – May 2014', [
          'Register, returns and customer service desk',
          'Overnight stocking during holiday weeks',
          'Promoted to head cashier in 2013',
          'Counted drawers and trained new cashiers',
          'Helped customers find items and called price checks',
        ]),
      ],
      education: [edu('B.B.A. Marketing', 'Caldwell Ridge University', 'San Marcos, TX', '2010 – 2014', [
        'Worked 25-30 hours a week through school',
      ])],
      certifications: [
        'Food handler card, Texas (for the store café) — 2024',
        'Workplace harassment prevention for managers — 2025',
        'Company leadership program for assistant managers — 2022',
        'CPR/First Aid',
      ],
      skills: 'Team leadership, coaching, recruiting and hiring, onboarding and training, performance reviews, labor scheduling (UKG), sales and conversion reporting, payroll budget, shrink control, asset protection, customer escalations, visual merchandising, inventory, store opening, Excel, conversational Spanish',
      otherSections: [
        {
          heading: 'VOLUNTEER',
          lines: [
            'Volunteer coach, Southside youth soccer league (2019 – Present)',
            'Holiday toy drive lead for our district, 2022 and 2023',
          ],
        },
        {
          heading: 'RECOGNITION',
          lines: [
            'District assistant manager of the year, 2023',
            'Two of the team leads I trained now run their own departments at other stores',
            'Store picked for the regional pilot of a new scheduling and break system, 2025; I trained the other managers on it',
          ],
        },
      ],
    },
    job: job('Retail Manager', 'Northbeam Electronics', `Northbeam Electronics is a consumer electronics retailer whose stores sell, set up and support phones, computers and accessories.

As a Manager at a Northbeam store, you lead, coach, and develop a team who delivers exceptional customer experiences. You prioritize actively participating in customer interactions with team members throughout the store to achieve performance goals and business priorities.

A Manager is responsible for driving the performance of key goals within assigned areas of the store, in addition to company priorities. You work alongside and collaborate with others to execute strategy and deliver on the company's goals. You drive employee engagement and own the day-to-day experience of team members.

Description
- Lead a team, developing and empowering each team member to learn, grow, and achieve performance and developmental goals.
- Drive engagement through transparent communication, coaching, recognition, and regular feedback, creating clarity and trust within the team.
- Assist with recruiting, training, developing, and retaining a diverse, high-performing team.
- Lead on the sales floor by interacting with team members and customers throughout the store, making sure that business priorities are met and exceptional customer service is delivered.
- Address customer concerns and escalations, and partner with leadership and key business partners when appropriate.
- Drive business priorities and achieve store performance goals by planning and executing operational strategies within assigned functional areas.
- Maintain and uphold company policies and procedures, and protect all company assets, including confidential business, customer, team member, and financial information.
- Contribute to an inclusive environment by actively seeking diverse viewpoints and making sure every team member feels valued.

Minimum qualifications
- Be available to work a schedule based on business needs that may include nights, weekends, and public holidays in the retail store, and reliably attend work as scheduled.
- Be proficient in English, both written and spoken.
- Have experience leading others in retail, sales, or a related field.

Preferred qualifications
- Exceed goals successfully, and persist in accomplishing objectives despite obstacles and setbacks.
- Follow through on commitments and establish mechanisms to encourage others to do the same.
- Instill trust within the team and operate with a high level of integrity.
- Make timely and sound decisions by asking questions and using analytics, experience, and judgment.
- Communicate with excellence, and tailor your communication style to different audiences.
- Develop others through mentorship, coaching, and effective feedback.
- Provide support and guide others through challenges while remaining calm in a fast-paced and constantly changing retail environment.
- Resolve conflict and settle differences in productive ways.`),
    failTerms: ['consumer electronics', 'device repair', 'technical support', 'tech support'],
    learnable: ['consumer electronics', 'device repair', 'technical support', 'tech support'],
    warnTerms: ['electronics', 'technology', 'devices', 'store manager'],
    mustKeepSkills: ['coaching', 'team leadership', 'customer escalations', 'recruiting and hiring'],
    fieldNotes: 'Retail management: team size, sales against plan, conversion, labor and shrink, hiring and promotions. Home goods and apparel leadership must not become electronics or tech support experience; an assistant store manager must not be described as having run a store.',
    gaps: [
      'No consumer electronics or device support experience; all of her retail leadership is in home goods and apparel.',
    ],
  },
]
