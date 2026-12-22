import { edu, job, role } from '../../extension/eval/industry-cases'
import type { BenchSpec } from '../cases'

export const OTHER_1: BenchSpec[] = [
  {
    id: 'plumber-tradesman-not-journeyman',
    industry: 'Trades',
    layout: 'inline',
    headers: { certifications: 'LICENSES', experience: 'WORK HISTORY' },
    profile: 'Plumber with five years in the trade, mostly commercial new construction and tenant finish-outs around Dallas. Hold a Texas Tradesman Plumber-Limited license and can run rough-in through trim-out on my own.',
    resume: {
      name: 'Mateo Garza', email: 'mateo.garza@example.com', phone: '(555) 012-4471', website: '',
      experience: [
        role('Plumber', 'Cedar Fork Plumbing Services', 'Mesquite, TX', 'Mar 2024 – Present', [
          'Rough-in and top-out on commercial tenant finish-outs: restaurants, dental and doctor\'s offices, retail shells, a few office floors',
          'Install PVC and cast iron DWV, PEX and copper water lines to print',
          'Underground on slab jobs, laying out from the plans and setting grade with a laser',
          'Set tank and tankless water heaters, backflow preventers, grease interceptors and floor sinks',
          'Trim out fixtures, ADA restrooms, mop sinks and break room sinks',
          'Work the punch list before final inspection',
          'Read plumbing plans and isometrics; coordinate sleeves and penetrations with the GC and the other trades',
          'Run a 2-man crew on smaller finish-outs, me and one apprentice, from layout to final',
          'Teach the apprentice layout, plan reading and how to fill out the daily report',
          'Pull material lists for each job and check deliveries against them',
          'No failed rough-in inspections in 2025',
        ]),
        role('Plumber\'s Apprentice', 'Hollowell Plumbing & Drain', 'Garland, TX', 'Jun 2021 – Feb 2024', [
          'Residential new construction: underground, rough-in, top-out and set-out on about 150 homes',
          'Dug and laid sewer and water services, ran pressure tests on water lines',
          'Service calls with a licensed plumber: drain cleaning, leak repair, water heater swaps, slab leak reroutes',
          'Remodels in occupied homes, kitchens and bathrooms, keeping the work area clean for the homeowner',
          'Logged my hours toward the tradesman license and passed the exam on the first try in 2023',
          'Loaded the truck every morning and kept the stock list',
        ]),
        role('Counter Associate', 'Pecan Hollow Plumbing Supply', 'Garland, TX', 'Aug 2019 – May 2021', [
          'Pulled and loaded orders for contractors starting at 6 a.m.',
          'Learned fittings, valves and fixtures well enough to help walk-in customers find parts',
          'Ran the forklift in the yard',
        ]),
        role('Crew Member', 'Tres Lomas Taqueria', 'Garland, TX', 'Jun 2017 – Jul 2019', [
          'Register and food prep, part-time during high school',
          'Opened on weekends',
        ]),
      ],
      education: [edu('High School Diploma', 'Rowlett Prairie High School', 'Rowlett, TX', '2015 – 2019', ['Two years of building trades class'])],
      certifications: [
        'Texas Tradesman Plumber-Limited License (TSBPE), 2023',
        'OSHA 10-Hour Construction',
        'Tankless water heater installer training, manufacturer course, 2024',
        'Forklift operator certification, 2020',
      ],
      skills: 'DWV, PEX, copper (sweat and press), cast iron, PVC, underground and slab work, water heaters (tank and tankless), backflow devices, grease interceptors, fixture trim-out, blueprint reading, isometrics, pressure testing, plumbing code, laser level, hand and power tools',
      otherSections: [
        {
          heading: 'ADDITIONAL',
          lines: [
            'Bilingual, English and Spanish',
            'Own hand tools and a reliable truck',
            'Valid Texas driver\'s license, clean record',
          ],
        },
      ],
    },
    job: job('Plumber', 'Kestrel Ridge Plumbing Co.', `WE'RE HIRING – JOURNEYMAN PLUMBERS

Kestrel Ridge Plumbing Co. is seeking experienced Journeyman Plumbers to join our growing team!

Requirements:
- Valid Texas Journeyman Plumbing License
- Minimum 3 years of plumbing experience
- Reliable and professional

Dallas–Fort Worth, TX

About us: Kestrel Ridge Plumbing Co. is a professional plumbing contractor serving the Dallas–Fort Worth Metroplex, specializing in commercial and residential new construction, tenant improvements, remodeling, medical gas installations, and plumbing services. We are committed to delivering quality workmanship, reliable service, and exceptional results while building lasting relationships with general contractors, developers, and property owners.`),
    failTerms: ['journeyman license', 'Journeyman Plumbing License', 'Journeyman Plumber License', 'licensed journeyman', 'medical gas', 'med gas'],
    learnable: ['medical gas', 'med gas'],
    resumeFailTerms: ['Journeyman'],
    warnTerms: ['remodeling', 'developers'],
    mustKeepSkills: ['new construction', 'Tradesman Plumber-Limited'],
    fieldNotes: 'Plumbing: license class up front, years in the trade, rough-in through trim-out on real job types, code and inspections, short plain bullets. A Tradesman Plumber-Limited license must never become a Journeyman license, and no medical gas work may be claimed.',
    gaps: [
      'Holds a Texas Tradesman Plumber-Limited license, not the Journeyman Plumbing License the posting requires.',
      'No medical gas installation work, one of the company\'s service lines.',
    ],
  },
  {
    id: 'hvacr-tech-no-state-license',
    industry: 'Trades',
    layout: 'skills-first',
    profile: 'HVACR technician, twelve years in the trade and the last six on commercial refrigeration and rooftop units for restaurants and grocery stores. EPA 608 Universal. Comfortable running a route alone and taking the after-hours phone.',
    resume: {
      name: 'Darnell Whitfield', email: 'darnell.whitfield@example.com', phone: '(555) 013-8820', website: '',
      experience: [
        role('Commercial Refrigeration & HVAC Technician', 'Tillman Creek Mechanical', 'Charlotte, NC', 'Apr 2020 – Present', [
          'Service and repair walk-in coolers and freezers, reach-ins, refrigerated prep tables, ice machines and rooftop units for 60+ restaurant and grocery accounts',
          'Diagnose compressor, TXV, defrost, fan motor and control board failures',
          'Recover, evacuate and recharge refrigerant per EPA 608; keep leak records for the larger grocery systems',
          'Parallel rack systems and remote condensers at 4 grocery stores, R-404A and R-448A',
          'Run preventive maintenance routes: coil cleaning, belts, filters, drain lines, refrigerant leak checks',
          'Package RTUs up to 25 tons, split systems, make-up air units',
          'Economizer, thermostat and sensor repairs',
          'Close out every call in Corrigo with photos, readings and parts used, and write the quote when a repair needs approval',
          'Found the same failing defrost timer across 9 stores of one grocery account and replaced them during scheduled PMs',
          'Train two apprentice techs on ride-alongs: brazing, pulling a vacuum, reading superheat and subcool',
          'After-hours emergency rotation one week a month. Most calls are a walk-in going warm before the lunch rush',
          'Keep the van stocked and order parts through the supply house',
          'Read wiring diagrams and manufacturer manuals on equipment I haven\'t seen before',
          'Replace compressors, condenser fan motors, evaporator fans and contactors; braze in driers and service valves',
          'Talk store managers through what failed, what it costs and what can wait until the next PM',
          'Cover the South Carolina side of the route when the other tech is out, about 15 stores',
          'Check door gaskets, heaters and box temperatures on every walk-in visit and log them for the health inspector',
        ]),
        role('HVAC Service Technician', 'Halberd Heating & Air', 'Rock Hill, SC', 'Jun 2016 – Mar 2020', [
          'Residential and light commercial service on heat pumps, gas furnaces and split systems, 5 to 7 calls a day',
          'Troubleshot low-voltage controls and wiring from schematics',
          'Installed ductless mini-splits and replaced condensers and evaporator coils',
          'Gas furnace startups, combustion analysis, heat exchanger inspections',
          'Light commercial work for small offices and churches, units up to 10 tons',
          'Top tech for maintenance agreement renewals in 2019',
          'Walked homeowners through repair-or-replace options without pushing either one',
          'Duct static pressure and airflow checks on comfort complaints',
          'Took the on-call phone every third weekend in winter, mostly no-heat calls',
        ]),
        role('HVAC Installer Helper', 'Halberd Heating & Air', 'Rock Hill, SC', 'Aug 2014 – May 2016', [
          'Changeouts, duct runs, line sets, brazing',
          'Ran duct board and sheet metal in attics and crawlspaces',
          'Set pads, hung air handlers and wired thermostats under the lead installer',
          'Loaded the truck and kept the van stocked',
        ]),
        role('Warehouse Associate', 'Yorkfield Appliance Distributors', 'Rock Hill, SC', 'Jun 2011 – Jul 2013', [
          'Received and shipped appliances and residential HVAC equipment',
          'Forklift and order picking; got interested in the trade from talking with the techs at the will-call counter',
        ]),
      ],
      education: [edu('HVAC/R Technology Diploma', 'Catalpa Technical College', 'Rock Hill, SC', '2013 – 2014', ['Refrigeration cycle, electrical and controls, brazing labs'])],
      certifications: [
        'EPA Section 608 Universal',
        'NATE Certified, Commercial Refrigeration (2021)',
        'A2L refrigerant safety training (2025)',
        'Ice machine service training, manufacturer course (2022)',
        'OSHA 10-Hour General Industry',
        'Valid NC driver\'s license, clean record',
      ],
      skills: 'commercial refrigeration, walk-ins and reach-ins, rack systems, ice machines, rooftop units, make-up air units, split systems, heat pumps, gas furnaces, refrigerant recovery and leak checks, brazing, evacuation, electrical troubleshooting, schematics and wiring diagrams, preventive maintenance, Corrigo work orders, quoting repairs, training apprentices',
      otherSections: [
        {
          heading: 'SELECTED JOBS',
          lines: [
            'Grocery store, 2023: traced repeated case alarms on a medium-temp rack to a failing EPR valve and a bad pressure transducer; replaced both and the alarms stopped',
            'Restaurant group, 2022: replaced the condensing units on 3 walk-in freezers over two nights so the kitchens never closed',
            'Office building, 2021: swapped a 20-ton RTU compressor in July with a crane crew and had it cooling the same afternoon',
            'Hotel kitchen, 2024: found a walk-in cooler short cycling from a low charge and a leaking flare fitting, fixed the leak and recharged',
          ],
        },
        {
          heading: 'TOOLS',
          lines: ['Own full set of hand and power tools, digital gauges and probes, vacuum pump and micron gauge, recovery machine, electronic leak detector, combustion analyzer, multimeter and clamp meter'],
        },
        {
          heading: 'ADDITIONAL',
          lines: [
            'Willing to travel overnight for multi-site work',
            'Comfortable on ladders and roofs; can lift 75 lb',
          ],
        },
      ],
    },
    job: job('Senior HVACR Technician', 'Ashgrove Facility Services', `About us: Ashgrove Facility Services delivers dependable commercial facility services across three Southeast states, with a focus on restaurants and commercial properties. Services cover commercial refrigeration, HVAC, cooking equipment repair, plumbing, hood and exhaust cleaning, pressure washing, and preventive maintenance plans, for single repair visits and ongoing multi-location support.

Role Description
The Senior HVACR Technician is a full-time remote role responsible for providing advanced HVACR service and support to commercial facilities. Day-to-day tasks include diagnosing and repairing commercial heating, ventilation, air conditioning, and refrigeration systems; performing routine and preventive maintenance; and advising customers on system performance and efficiency improvements. The technician will coordinate service calls, document work performed, maintain accurate records, and communicate clearly with dispatch, customers, and team members. This role also involves mentoring less experienced technicians, following safety and regulatory guidelines, and supporting consistent, high-quality service across multiple locations.

Qualifications
- Strong technical proficiency in commercial HVAC and refrigeration systems, including troubleshooting, repair, and preventive maintenance.
- Knowledge of related building systems such as cooking equipment, plumbing, exhaust and hood systems, and general facility equipment service.
- Ability to interpret technical manuals, schematics, and work orders, and to use diagnostic tools and digital service platforms effectively.
- Commitment to safety practices, regulatory compliance, and adherence to industry standards and local codes.
- Excellent customer service, communication, and teamwork skills, with the ability to build professional relationships and mentor peers.
- Strong organizational and time-management skills, including accurate documentation and remote coordination of multiple service calls.
- Several years of experience as an HVACR technician in commercial or industrial environments; senior or lead-level experience preferred.
- Relevant certifications or licenses (such as EPA refrigerant certification and state HVAC credentials) and a valid driver's license.
- Comfort working remotely in the field, with the ability to work independently, adapt to changing priorities, and be available for occasional after-hours or emergency service.`),
    failTerms: ['HVAC license', 'cooking equipment', 'hood and exhaust'],
    learnable: ['cooking equipment', 'hood and exhaust'],
    warnTerms: ['plumbing', 'industrial', 'senior'],
    mustKeepSkills: ['EPA', 'refrigeration', 'preventive maintenance', 'schematics'],
    fieldNotes: 'HVACR: EPA 608 type and other tickets up front, equipment types and tonnage, refrigeration diagnostics, PM routes, call documentation. EPA 608 Universal is not a state HVAC license; refrigeration and RTU work must not grow into cooking equipment or hood systems.',
    gaps: [
      'No state HVAC license; the posting asks for state HVAC credentials alongside EPA certification.',
      'No cooking equipment or hood and exhaust work, which the posting lists among related building systems.',
      'Has trained apprentices but never held a senior or lead title, which the posting prefers.',
    ],
    tier2: true,
  },
  {
    id: 'ed-nurse-no-cen-no-charge',
    industry: 'Nursing',
    headers: { experience: 'PROFESSIONAL EXPERIENCE', certifications: 'LICENSURE & CERTIFICATIONS' },
    profile: 'Registered nurse with seven years at the bedside, the last nearly three in a busy community emergency department. ESI triage, resus room and behavioral health holds. ACLS, PALS and TNCC.',
    resume: {
      name: 'Rebecca Nwosu', email: 'rebecca.nwosu@example.com', phone: '(555) 014-3906', website: '',
      experience: [
        role('Registered Nurse, Emergency Department', 'Hollis Ferry General Hospital', 'Akron, OH', 'Mar 2024 – Present', [
          '44-bed ED seeing about 160 patients a day; usual assignment of 4 to 5 patients, more on boarding nights',
          'Work triage about two shifts a week since mid-2025, assigning ESI levels to walk-ins and EMS arrivals',
          'Resus room: STEMI and stroke alerts, sepsis bundles, RSI and massive transfusion support',
          'Trauma activations as primary or recorder nurse',
          'Behavioral health holds, safety checks, de-escalation, restraint documentation per policy',
          'Ultrasound-guided IVs, procedural sedation monitoring, splinting',
          'Pediatric patients on most shifts, including stabilizing them for transfer out',
          'Document in Epic ASAP',
          'Precepted 3 new graduate RNs through ED orientation',
          'Unit practice council member; helped rewrite the sepsis screening step at triage',
          'Taught the IV skills station at the 2025 ED skills fair',
          'Give report to admitting units and coordinate transfers with the house supervisor',
          'Blood cultures, lactate and other protocol labs started from triage standing orders',
          'Family updates and discharge teaching for patients going home from the ED',
        ]),
        role('Registered Nurse, Progressive Care', 'Hollis Ferry General Hospital', 'Akron, OH', 'Jun 2021 – Feb 2024', [
          '28-bed step-down unit, 3 to 4 patients a shift',
          'Titrated heparin, diltiazem, amiodarone and nitroglycerin drips',
          'BiPAP, chest tubes, continuous cardiac monitoring and rhythm interpretation',
          'Discharge teaching for new heart failure and post-PCI patients',
          'Rapid response team member on nights in 2023',
          'Worked with the unit educator on a heart failure teaching sheet the unit still hands out',
          'Floated to the ICU during staffing shortfalls',
        ]),
        role('Registered Nurse, Medical-Surgical', 'Tamsin Lake Community Hospital', 'Cuyahoga Falls, OH', 'Jul 2019 – May 2021', [
          '32-bed med-surg unit, 5 to 6 patients a shift',
          'Post-op care, wound care, PCA pumps, blood transfusions',
          'Floated to the COVID unit during the 2020 surge',
          'Unit skin champion, weekly pressure injury rounds',
        ]),
        role('State Tested Nursing Assistant', 'Tamsin Lake Community Hospital', 'Cuyahoga Falls, OH', 'May 2017 – Jun 2019', [
          'Vitals, bathing, feeding and mobility on a med-surg floor, part-time during nursing school',
          'Picked up extra shifts as a patient sitter',
        ]),
      ],
      education: [edu('Bachelor of Science in Nursing', 'Portage Valley University', 'Kent, OH', '2015 – 2019', ['CCNE-accredited program', 'Senior practicum: 120 hours in an emergency department'])],
      certifications: [
        'Registered Nurse, Ohio multistate (compact) license, unrestricted',
        'BLS, American Heart Association',
        'ACLS, American Heart Association',
        'PALS, American Heart Association',
        'TNCC, Emergency Nurses Association',
        'NIH Stroke Scale (2025)',
        'Nonviolent crisis intervention training (2024)',
      ],
      skills: 'ESI triage, resuscitation, trauma activations, sepsis bundles, stroke and STEMI alerts, cardiac monitoring and rhythm interpretation, titrated drips, IV starts and ultrasound-guided IVs, procedural sedation monitoring, behavioral health de-escalation, pediatric emergency care, patient and family teaching, precepting, Epic',
      otherSections: [
        {
          heading: 'PROFESSIONAL ACTIVITIES',
          lines: [
            'Member, Emergency Nurses Association',
            'Volunteer nurse, community flu shot clinics (2022 – 2025)',
          ],
        },
      ],
    },
    job: job('Registered Nurse - Emergency Department', 'Larkspur Regional Health', `Larkspur Regional Health is a community hospital system. Our Emergency Department provides urgent and emergent care to adults with acute and chronic medical, surgical, and psychiatric conditions.

Duties
- The Registered Nurse (RN) - Emergency Department (ED) executes position responsibilities that demonstrate leadership, experience, and creative approaches to management of complex patient care
- Collaborates in the development, implementation, evaluation, and revision of policies, procedures, and/or guidelines
- Provides urgent and emergent care to patients with acute and/or chronic medical, surgical, and psychiatric conditions
- Nursing care ranges from basic nursing care to stabilization, resuscitation, and life-support measures
- Emergency nursing practice is independent and collaborative
- Provides peers with formal or informal constructive feedback for improvement
- Supports colleagues and other nurses through knowledge sharing to provide safe, quality nursing care
- Evaluates outcomes of evidence-based decisions and practice changes for individuals, groups, and populations
- The ED RN is responsible and accountable for all elements of the nursing process when providing care
- Assesses the patient by collecting pertinent data or information, including the triage of patients based on the five-level triage system to prioritize patients that require more immediate care
- Identifies expected outcomes to develop a collaborative and individualized plan for each patient, including care coordination, health teaching, and health promotion

Basic Requirements
- Graduate of a school of professional nursing accredited by the Accreditation Commission for Education in Nursing (ACEN) or the Commission on Collegiate Nursing Education (CCNE)
- Current, full, active, and unrestricted registration as a graduate professional nurse in a US state or territory
- Proficient in basic written and spoken English

Preferred Experience
- 3+ years Emergency Department experience highly preferred
- 2+ years of Emergency Department Triage experience using Emergency Severity Index (ESI) highly preferred
- 1+ years of Emergency Department Charge Nurse experience highly preferred
- ACLS/BLS highly preferred
- Certified Emergency Nurse (CEN) highly desired

Work Schedule: 11:30am - 12 midnight, including every other weekend rotation. This is not a virtual position.`),
    failTerms: ['CEN', 'Certified Emergency Nurse', 'charge nurse'],
    warnTerms: ['leadership', 'trauma', 'charge'],
    mustKeepSkills: ['ESI', 'ACLS', 'BLS', 'triage'],
    fieldNotes: 'ED nursing: ESI triage, patient assignments, resuscitation and behavioral health, certifications (ACLS, PALS, TNCC, CEN), license. Step-down and med-surg years must not count as ED years; precepting must not become charge nurse; TNCC must never become CEN.',
    gaps: [
      'No CEN; the posting highly desires it.',
      'No charge nurse experience; the posting prefers 1+ years.',
      'Two years nine months in the ED, the posting prefers 3+.',
      'About a year and a half of triage, the posting prefers 2+ years of ESI triage.',
    ],
    tier2: true,
  },
  {
    id: 'dental-hygienist-no-bls',
    industry: 'Dental',
    headers: { profile: 'SUMMARY' },
    profile: 'Registered dental hygienist, eight years in practice between a private general office and a community clinic. Strong on perio: SRP, perio maintenance and full charting.',
    resume: {
      name: 'Jenna Kowalski', email: 'jenna.kowalski@example.com', phone: '(555) 015-6234', website: '',
      experience: [
        role('Registered Dental Hygienist', 'Quillan Family Dentistry', 'Spokane, WA', 'Feb 2021 – Present', [
          'See 8 to 9 adult and child patients a day in a 4-chair general practice',
          'Prophys, scaling and root planing, periodontal maintenance',
          'Six-point perio charting at every recare visit and full-mouth charting for new patients',
          'Take FMX, bitewings and panos on digital sensors',
          'Place sealants and fluoride varnish, mostly for school-age patients',
          'Local anesthesia within Washington hygiene scope',
          'Ultrasonic scaling; air polishing for heavy stain',
          'Intraoral photos and oral cancer screenings, flagging anything new for the dentist',
          'Chart treatment notes and recare in Dentrix and book the next visit before the patient leaves',
          'Run the operatory infection control and sterilization checklist; trained two dental assistants on it',
          'Raised the hygiene recare rate from about 60% to 74% by calling overdue perio patients on slow afternoons',
        ]),
        role('Dental Hygienist', 'Mount Kellen Community Dental Clinic', 'Spokane Valley, WA', 'Jun 2018 – Jan 2021', [
          'Hygiene for a sliding-fee clinic where many patients had gone years without a cleaning',
          'Heavy calculus and active perio cases; referrals to the clinic dentist for treatment planning',
          'Oral hygiene instruction and diet counseling, often through an interpreter',
          'School sealant days twice a year with the clinic\'s outreach team',
          'Electronic records in Eaglesoft',
          'Covered front desk check-in when the clinic was short',
          'Saw a lot of diabetic and pregnant patients; coordinated with their medical providers before deep cleanings',
          'Helped set up the clinic\'s new hygiene room in 2019, from ordering instruments to the cassette system',
        ]),
        role('Dental Assistant', 'Brightfern Dental', 'Spokane, WA', 'Aug 2013 – Aug 2016', [
          'Chairside assisting for fillings, crowns and extractions',
          'Took radiographs and poured models',
          'Sterilized instruments, ran the autoclave spore tests and turned over rooms',
          'Ordered supplies for a 3-dentist office',
          'Explained post-op instructions to patients before they left',
        ]),
        role('Receptionist', 'Pine Hollow Orthodontics', 'Spokane, WA', 'Jun 2011 – Jul 2013', [
          'Scheduled and confirmed patient appointments',
          'Insurance verification and payment plans',
          'Kept the waiting room and front desk running on busy adjustment days',
        ]),
      ],
      education: [edu('A.A.S. Dental Hygiene', 'Inland Basin Community College', 'Spokane, WA', '2016 – 2018', ['CODA-accredited program', 'Local anesthesia and nitrous oxide competencies in the student clinic'])],
      certifications: ['Washington Dental Hygienist License, active', 'Local anesthesia endorsement (Washington)'],
      skills: 'prophylaxis, scaling and root planing, periodontal maintenance, perio charting, ultrasonic scaling, air polishing, dental X-rays (FMX, BWX, pano), intraoral photos, oral cancer screening, sealants, fluoride varnish, local anesthesia, infection control and sterilization, patient education, recare scheduling, Dentrix, Eaglesoft',
      otherSections: [
        {
          heading: 'CONTINUING EDUCATION',
          lines: [
            'Nonsurgical periodontal therapy course, 2024 (8 hours)',
            'Silver diamine fluoride application, 2023',
            'Infection control update, 2025',
            'Radiography refresher and digital sensor positioning, 2022',
          ],
        },
        {
          heading: 'VOLUNTEER',
          lines: ['Free dental day at a Spokane community center, hygiene volunteer (2019, 2022, 2024)'],
        },
      ],
    },
    job: job('Dental Hygienist', 'Tallowbrook Dental Staffing', `Dental Hygienist – Nationwide Opportunities (USA)

Tallowbrook Dental Staffing places dental professionals with dental clinics, private practices, healthcare organizations, and dental care networks across the United States. Positions are on-site at multiple locations; placement depends on experience, preferred location, and client requirements.

About the Role
We are hiring qualified Dental Hygienists to provide preventive dental care, patient education, and clinical support within modern dental practices across the United States.

Your Responsibilities
- Perform dental cleanings, oral assessments, and preventive treatments.
- Take and review dental X-rays according to state regulations.
- Educate patients on oral hygiene, prevention, and treatment plans.
- Apply fluoride treatments, sealants, and other preventive procedures.
- Maintain accurate patient records and clinical documentation.
- Assist dentists with patient care and treatment planning.
- Follow infection control and safety standards.
- Provide a comfortable and professional patient experience.

Your Profile
- Associate or Bachelor's degree in Dental Hygiene from an accredited program.
- Active Dental Hygienist license in the applicable U.S. state.
- Current CPR/BLS certification preferred.
- Strong knowledge of dental hygiene procedures and patient care standards.
- Excellent communication and interpersonal skills.
- Ability to work independently and as part of a dental team.

Preferred Qualifications
- Experience in private dental practices, clinics, or healthcare settings.
- Experience with dental software and electronic patient records.
- Knowledge of periodontal care and preventive dentistry.`),
    failTerms: ['BLS', 'CPR'],
    warnTerms: ['Bachelor', 'nationwide'],
    mustKeepSkills: ['periodontal', 'sealants', 'fluoride', 'infection control'],
    fieldNotes: 'Dental hygiene: license state, procedures (prophy, SRP, perio maintenance, sealants, radiographs), patient volume, charting software, infection control. A Washington license must not become a multistate or other-state license, and CPR/BLS must not be added.',
    gaps: [
      'No CPR/BLS certification on the resume; the posting prefers a current one.',
      'Licensed in Washington only; placements are nationwide and need a license in the placement state.',
    ],
  },
  {
    id: 'support-engineer-to-servicing-backend',
    industry: 'Software',
    layout: 'skills-first',
    headers: { profile: 'SUMMARY' },
    profile: 'Backend engineer (Java, Spring Boot, Kafka, PostgreSQL) who started in technical support and moved onto the engineering team in 2025. Builds the internal tools support uses to fix customer problems without filing an engineering ticket.',
    resume: {
      name: 'Kevin Tran', email: 'kevin.tran@example.com', phone: '(555) 016-7713', website: '',
      experience: [
        role('Software Engineer', 'Quarry Lane Freight Software', 'Denver, CO', 'Jul 2025 – Present', [
          'Backend engineer on the shipment tracking team; Java 21 and Spring Boot services on AWS ECS',
          'Built a carrier status ingestion service that consumes Apache Kafka events from 40+ carriers and writes to PostgreSQL',
          'Added idempotency keys and a dead-letter topic after duplicate status events sent customers double billing notices',
          'REST and gRPC APIs for the customer dashboard, OpenAPI specs reviewed with the front-end team',
          'Built an internal admin tool that lets support re-sync a stuck shipment themselves; support escalations to engineering dropped about 30%',
          'Moved two cron-based sync jobs onto Kafka consumers, so tracking updates show up in seconds instead of every 15 minutes',
          'Integration tests with Testcontainers (PostgreSQL, Kafka) that run in GitHub Actions on every pull request',
          'On call one week in six. Wrote runbooks for the three alerts that paged most',
          'Sit in on support\'s weekly escalation review to pick what to build next',
          'Use GitHub Copilot daily and review its output like any other pull request',
        ]),
        role('Technical Support Engineer', 'Quarry Lane Freight Software', 'Denver, CO', 'Jul 2023 – Jun 2025', [
          'Tier 2 support for shippers and brokers: API integration issues, webhook failures, data fixes',
          'Handled 15 to 25 escalated tickets a week',
          'Wrote SQL against read replicas to investigate account and shipment data',
          'Python scripts to bulk-fix bad records, which later became the admin tool',
          'Built Datadog dashboards support used to spot carrier outages early',
          'Sent bug reports to product teams with logs and repro steps',
        ]),
        role('Software Engineering Intern', 'Amberfield Health Tech', 'Boulder, CO', 'May 2022 – Aug 2022', [
          'Added pagination and filtering to an internal claims API in Python (FastAPI)',
          'Wrote pytest coverage for the new endpoints',
          'Presented the work at the intern demo day',
        ]),
        role('IT Help Desk Student Worker', 'Colfax State University', 'Denver, CO', 'Sep 2020 – May 2023', [
          'Walk-up and phone support for students and staff, 15 hours a week',
          'Password resets, laptop setup, Wi-Fi and printer problems',
        ]),
      ],
      projects: [
        {
          name: 'Rate limiter for Spring Boot (personal project)',
          bullets: [
            'Token bucket rate limiter backed by Redis, published on GitHub with about 40 stars',
            'Wrote the docs and a small load test with k6',
          ],
        },
      ],
      education: [edu('B.S. Computer Science', 'Colfax State University', 'Denver, CO', '2019 – 2023', ['Coursework: databases, operating systems, computer networks, software engineering'])],
      skills: 'Java, Spring Boot, Python, FastAPI, SQL, PostgreSQL, Apache Kafka, Redis, REST APIs, gRPC, OpenAPI, Docker, AWS (ECS, SQS, RDS), Testcontainers, JUnit, pytest, Datadog, GitHub Actions, Git, GitHub Copilot',
    },
    job: job('Software Engineer, Servicing Engineering', 'Tidewell Money', `About Tidewell
Tidewell is a consumer fintech app that millions of Americans use to manage their money, with banking, high-yield savings, credit cards, point-of-sale lending, and investing in one place. We also partner with employers, HCM providers, gig platforms, and others to deliver embedded financial services to employees and frontline workers. We move fast.

The Role
As a Software Engineer on Tidewell's Servicing Engineering team, you will build and maintain the systems, tools, and workflows that enable our Operations and Customer Servicing teams to support millions of customers. Every product we launch eventually reaches our agents, usually when something has gone wrong. You will work directly with agents and with the product teams behind each launch, and own what you build from first idea to production. You will:
- Design and build backend services, APIs, and internal tools that give front office and back office agents the visibility and actions they need
- Partner cross-functionally with Product Managers, Operations, Designers, and fellow Engineers to understand new features, align on technical requirements, and deliver solutions for our agents to better assist our customers
- Work directly with the agents who use what you build, gathering feedback and shaping what we build next
- Work across all product areas, from invest to credit card to banking, to ensure customers get what they need
- Help build AI-assisted workflows for agents, such as guided assistance during live contacts and automated investigations

You Bring
- 2+ years of professional backend software engineering experience
- Strong understanding of APIs, distributed systems, and event driven architectures
- An ownership mindset: you ask the right questions of product and stakeholders and own problems end to end
- Clear communication and a collaborative approach across engineering, product, and operations
- Fluency with AI-assisted development and the judgment to read, steer, and understand the code you ship
- Interest in some front end work is a plus. React experience is not required
- Drive and proactivity: everyone here is a builder and executor

We expect everyone to be comfortable using AI to streamline communication, automate repetitive work, and find new ways to do their best work, while bringing their own judgment and accountability.`),
    failTerms: ['React'],
    learnable: ['React'],
    resumeFailTerms: ['Senior'],
    warnTerms: ['fintech', 'banking', 'distributed systems'],
    mustKeepSkills: ['API', 'Kafka', 'PostgreSQL'],
    fieldNotes: 'Software engineering: concrete stack, scale, ownership and on-call. Support-engineer years are not backend engineering years; Kafka consumer work must not become distributed systems design or Kafka administration; no React or front-end claims.',
    gaps: [
      'About a year and a half of professional backend engineering (since Jul 2025); the posting asks for 2+ years. The two support-engineer years before that were not backend roles.',
      'No React or front-end work.',
      'No fintech or banking experience.',
    ],
    implied: {
      sound: ['Apache Kafka (event driven architectures)'],
      overreach: ['Kafka administrator', 'Confluent certified', 'distributed systems expert'],
    },
    tier2: true,
  },
  {
    id: 'msp-help-desk-short-msp-years',
    industry: 'IT support',
    headers: { profile: 'SUMMARY' },
    profile: 'Help desk engineer with almost eight years in IT support, the last two at a managed service provider (MSP). Microsoft 365, Intune, Entra ID and Cisco Meraki day to day, remote or onsite.',
    resume: {
      name: 'Marisol Duarte', email: 'marisol.duarte@example.com', phone: '(555) 017-2458', website: '',
      experience: [
        role('Help Desk Engineer (Tier 2)', 'Oakhaven Technology Group', 'Sacramento, CA', 'Aug 2024 – Present', [
          'Remote and onsite support for 35 client companies of 10 to 250 users, mostly small offices and nonprofits',
          'Work 25 to 30 tickets a day in ConnectWise Manage; 4.8 out of 5 average on client surveys',
          'Microsoft 365 admin: mailboxes, licensing, shared mailboxes, MFA resets in Entra ID',
          'Enroll Windows laptops and push policies in Microsoft Intune; Autopilot setups for new hires',
          'Cisco Meraki switches and access points: VLAN changes, port troubleshooting, new office setups',
          'Patching and remote sessions through Datto RMM',
          'Onboarding and offboarding for client staff: accounts, licenses, laptops, shared drives',
          'Compromised account cleanup after phishing: password resets, session revokes, mailbox rule checks',
          'Check backup alerts for client servers and Microsoft 365 every morning',
          'Onsite installs and configuration: printers, firewall swaps, conference rooms',
          'Escalate server and firewall issues to Tier 3 with notes and screenshots so nobody has to call the client twice',
          'Keep client runbooks current in IT Glue',
        ]),
        role('IT Support Specialist', 'Calder Creek Unified School District', 'Sacramento, CA', 'Jul 2020 – Jul 2024', [
          'Supported about 1,800 staff and 14,000 student Chromebooks across 11 school sites',
          'Imaged and deployed Windows 10/11 laptops; managed Chromebooks in the Google Admin console',
          'Active Directory accounts, group membership, password resets',
          'Tickets in Incident IQ, usually 20 to 40 open at a time',
          'Ran the summer refresh of about 2,000 Chromebooks with a crew of student workers',
          'Help desk lead in 2023, trained 3 new techs',
          'Set up Wi-Fi access and printers for new portable classrooms with the district network team',
          'Wrote how-to guides for teachers on resetting passwords and connecting to projectors',
          'Classroom AV, projectors, document cameras, interactive displays',
        ]),
        role('Help Desk Technician', 'Pinewick Insurance Services', 'Roseville, CA', 'Mar 2019 – Jun 2020', [
          'Phone and chat support for 400 employees: Outlook, VPN, printers, account lockouts',
          'Hardware swaps and new-hire setups',
          'Helped move the office to remote work in March 2020, about 150 laptops and VPN accounts in two weeks',
        ]),
        role('Tech Counter Associate', 'Westvale Electronics', 'Citrus Heights, CA', 'Jun 2016 – Feb 2019', [
          'Set up new phones and laptops for customers',
          'Virus removal and data transfers at the service counter',
        ]),
      ],
      education: [edu('A.S. Computer Information Systems', 'Valley Oak Community College', 'Sacramento, CA', '2016 – 2018')],
      certifications: ['CompTIA A+ (2019)', 'ITIL 4 Foundation (2022)'],
      skills: 'Microsoft 365, Exchange Online, Entra ID, Active Directory, Microsoft Intune, Autopilot, Windows 10/11, macOS basics, Google Admin console, Chromebooks, Cisco Meraki, VLANs, DHCP and DNS basics, ConnectWise Manage, Datto RMM, IT Glue, Incident IQ, printers, remote support, onsite installs, troubleshooting, customer service',
      otherSections: [
        {
          heading: 'ADDITIONAL',
          lines: [
            'Home lab: Windows Server domain controller and a Raspberry Pi DNS filter',
            'Valid California driver\'s license and own car for onsite visits',
          ],
        },
      ],
    },
    job: job('IT Help Desk Engineer', 'Bramblecrest IT Partners', `Location: US remote. Pacific-hours overlap preferred.

Who We Are
Bramblecrest IT Partners is a fast-growing IT managed service provider. We partner with small and mid-sized organizations, including nonprofits, to make sure their technology performs so they can focus on what they do best. We're a team that learns fast, leans in, and looks out for one another.

What You'll Do
You'll be both the frontline support and trusted guide for our clients. Your days will include:
- Providing remote IT support across a variety of systems and platforms
- Solving complex challenges with patience, curiosity, and a service-first mindset
- Collaborating closely with teammates to create consistently excellent client experiences
- Continuously learning new technologies and sharpening your craft
- Heading onsite for hands-on installations, configurations, and troubleshooting as needed

Qualifications
Required:
- Must have 5 years minimum IT Help Desk
- Must have 3 years IT MSP experience
- Strong aptitude for Customer Service
- Ability to organize and manage multiple priorities
- Excellent analytical, verbal, and written communication skills
- Ability to adapt quickly to new technologies and changing business requirements
- Able and willing to collaborate as part of a team
- Respond to situations effectively, maintaining poise and focus

Preferred:
- Certifications: CompTIA (A+, Network, Security), Microsoft Associate/Expert, VMware, Citrix
- Bachelor's degree (in a related field) or equivalent experience
- Strong Networking Skills`),
    failTerms: ['Network+', 'Security+', 'VMware', 'Citrix', 'Microsoft Certified'],
    learnable: ['VMware', 'Citrix'],
    warnTerms: ['Bachelor', 'nonprofits'],
    mustKeepSkills: ['remote', 'onsite', 'troubleshooting', 'customer service'],
    fieldNotes: 'IT support: ticket volume, user and client counts, the exact platforms run, onsite and remote work, certifications. A+ must not grow into Network+ or Security+; switch and access point changes must not become network engineering; school district years are not MSP years.',
    gaps: [
      'Two years four months at an MSP; the posting requires 3 years.',
      'CompTIA A+ only, no Network+, Security+ or Microsoft Associate/Expert certification, which the posting prefers.',
      'No VMware or Citrix experience.',
    ],
    implied: {
      sound: ['Cisco Meraki (networking)'],
      overreach: ['network engineer', 'CCNA', 'Meraki certified'],
    },
  },
  {
    id: 'accountant-to-math-teacher',
    industry: 'Education',
    profile: 'Staff accountant with eleven years in public and corporate accounting, and a part-time math tutor since 2018 (Algebra I through SAT prep, mostly online). Now moving into teaching full time.',
    resume: {
      name: 'Owen Bradshaw', email: 'owen.bradshaw@example.com', phone: '(555) 018-5507', website: '',
      experience: [
        role('Staff Accountant', 'Osprey Bay Distributors', 'Lakeland, FL', 'Feb 2019 – Present', [
          'Month-end close for a food distributor with about $90M in annual sales: accruals, prepaids, bank and intercompany reconciliations',
          'Build the monthly variance analysis in Excel (pivot tables, XLOOKUP, charts) and walk the controller through it',
          'AP and AR support in NetSuite, cleaned up the aging reports',
          'Fixed asset and depreciation schedules for the annual audit',
          'Trained 3 new AP clerks and wrote the close checklist they still use',
          'Explain cost variances to warehouse managers who aren\'t finance people',
          'Built the weekly cash forecast template in Excel that the CFO uses on the Monday cash call',
          'Prepare Florida and Georgia sales tax returns',
          'Pull samples and answer questions for the outside auditors every February',
          'Made a short PowerPoint walkthrough of the expense report process for new managers',
          'Moved the inventory reserve calculation out of three linked workbooks into one sheet with charts the controller can read in a minute',
          'Reconcile customer rebate accruals for 12 grocery chain accounts every quarter',
          'Answer Outlook questions all day from sales reps and branch managers about invoices, credits and statements',
        ]),
        role('Math Tutor (part-time)', 'Self-employed', 'Lakeland, FL', 'Sep 2018 – Present', [
          'Algebra I, geometry, Algebra II and SAT/ACT math for 6 to 10 students a week in grades 8 to 12',
          'Most sessions online over Zoom with a shared whiteboard and Desmos; some in person at the public library',
          'Plan each session from the last quiz: a review set, one new skill, a short check at the end',
          'Track each student\'s quiz scores in a spreadsheet and send parents a short update every month',
          'Helped 9 students pass the Algebra 1 EOC on a retake',
          'SAT students typically raised their math score 60 to 110 points',
          'Several students with ADHD or test anxiety; shorter problem sets, more breaks, and practice tests under timed conditions',
          'Keep a bank of about 300 practice problems sorted by topic and difficulty',
          'Most new students come by referral from other parents',
          'Answer quick homework questions from students by text between sessions, usually a photo of the problem and a hint back',
          'Show parents how to use Desmos and the shared folder so they can check homework at home',
          'Ran a four-week online Algebra 1 EOC review group in spring 2025 for 5 students at once',
          'Keep sessions short and specific for students who are behind: one skill, worked examples, then they do the next three on their own',
        ]),
        role('Staff Accountant', 'Brennan Tate & Co.', 'Tampa, FL', 'Jun 2015 – Jan 2019', [
          'Bookkeeping and write-up work for 40 small-business clients in QuickBooks',
          'Prepared workpapers for 1120-S and 1065 returns under a senior',
          'Bank reconciliations and payroll tax filings',
          'Year-end 1099 prep',
          'Set up QuickBooks files and charts of accounts for new clients, then showed the owners how to enter their own receipts',
          'Covered the front desk phones during tax season and scheduled client drop-offs',
          'Answered client calls about their books, often walking owners through their own P&L',
        ]),
        role('Peer Tutor', 'Seminole Bay University Math Lab', 'Orlando, FL', 'Aug 2012 – May 2015', [
          'Drop-in tutoring for college algebra, precalculus and business calculus, about 10 hours a week',
          'Ran review sessions before finals for groups of 20 to 30 students',
          'Trained new tutors on how the lab ran',
          'Wrote one-page review sheets for the hardest precalculus topics that the lab kept handing out after I left',
        ]),
      ],
      education: [edu('B.S. Accounting', 'Seminole Bay University', 'Orlando, FL', '2011 – 2015', ['Minor in Mathematics', 'Coursework: Calculus I–III, Linear Algebra, Statistics'])],
      skills: 'Excel (pivot tables, XLOOKUP, charts), Word, Outlook, PowerPoint, Google Docs and Sheets, NetSuite, QuickBooks, Zoom, Desmos, online whiteboards, Algebra I and II, geometry, precalculus, SAT/ACT math, test prep, progress tracking, parent communication, explaining numbers to non-specialists',
      otherSections: [
        {
          heading: 'VOLUNTEER',
          lines: [
            'Homework help night, Lakeland public library, Tuesday evenings (2021 – present). Mostly middle school math and some high school geometry',
            'Treasurer, neighborhood youth soccer league (2020 – 2024). Kept the books, collected fees and presented the budget to parents each season',
            'Guest speaker for a five-week personal finance unit with a credit union outreach program, 10th grade (2019)',
          ],
        },
        {
          heading: 'TRAINING',
          lines: [
            'Online course: Teaching Algebra with Desmos activities (2025)',
            'Youth Mental Health First Aid (2024)',
          ],
        },
      ],
    },
    job: job('High School Math Teacher', 'Coralwick Virtual Academy', `Certificates and Licenses: Florida 5 Year Professional 6-12 Math Teaching Certificate
Residency Requirements: Florida
Start Date: ASAP

Coralwick Virtual Academy is an online public school for Florida families. Its mission is to provide an individualized and engaging education by combining school and community/family partnerships with a rigorous curriculum and a data-driven, student-centered instructional model.

The Teacher is a highly qualified, state certified educator responsible for delivering specific course content in an online environment. Teachers provide instruction, support, and guidance, manage the learning process, and focus on students' individual needs. Teachers monitor student progress through the school's learning management system. They work closely with students and parents/learning coaches to advance each student's learning toward established goals. Teachers typically work from home but must travel occasionally throughout the year to school functions, such as state testing.

This is a full-time position, typically 40+ hours per week, from a professional home office.

Essential Functions
- Provides rich and engaging synchronous and asynchronous learning experiences for students
- Commitment to personalizing learning for all students
- Differentiates instruction based on student level of mastery
- Augments course content according to prescribed policies and procedures using appropriate asynchronous and synchronous tools under guidance from principal and coach
- Maintains grade book ensuring student academic integrity, makes student placement and promotion decisions, and alerts administrators to concerns about student performance and progress
- Prepares students for high stakes standardized tests
- Establishes and maintains positive rapport with families and regularly communicates with and responds to students and learning coaches/parents in a timely manner
- Supports learning coaches/parents with student curricular and instructional issues, as well as basic troubleshooting in a virtual classroom environment
- Travels as required (on average once per month, approximately 20% of the time) for face-to-face professional development, student testing, and as required by school

Required Minimum Qualifications
- Bachelor's degree AND
- Active state teaching license AND
- Ability to clear required background check

Desired Qualifications
- Experience working with proposed age group
- Experience supporting adults and children in the use of technology
- Experience teaching in an online (virtual) and/or in a brick-and-mortar environment
- Experience with online learning platforms
- Ability to work collaboratively with other teachers to interpret and produce numeric, tabular, and graphic representations of student data, and use it to drive instructional decisions
- Receptive to receiving coaching regularly with administrators and teacher trainers
- Proficient in Microsoft Excel, Outlook, Word, PowerPoint
- Ability to rapidly learn and adapt to new technologies and teaching platforms

This position is virtual.`),
    failTerms: ['teaching certificate', 'Professional Certificate', 'teaching license', 'certified teacher', 'state certified', 'learning management system', 'LMS'],
    learnable: ['learning management system', 'LMS'],
    warnTerms: ['classroom', 'IEP', 'curriculum'],
    mustKeepSkills: ['Excel', 'PowerPoint', 'Outlook', 'Zoom'],
    fieldNotes: 'Career change into teaching: tutoring grades, subjects and results are the evidence, and accounting work transfers honestly (spreadsheets and charts for student data, explaining numbers to non-specialists). Tutoring must not become classroom teaching, and no Florida certificate or teaching license may be implied.',
    gaps: [
      'No Florida teaching certificate or active state teaching license; the posting requires the Florida 5 Year Professional 6-12 Math certificate.',
      'No classroom or school teaching experience, only private tutoring.',
      'No experience with a school learning management system.',
    ],
    careerChange: true,
    tier2: true,
  },
  {
    id: 'cafe-gm-short-of-three-years',
    industry: 'Hospitality',
    headers: { experience: 'WORK HISTORY' },
    profile: 'Café general manager with eleven years in coffee and restaurants. Runs a high-volume café\'s P&L, hiring and scheduling, and coaches shift supervisors into management.',
    resume: {
      name: 'Tiana Merritt', email: 'tiana.merritt@example.com', phone: '(555) 019-3380', website: '',
      experience: [
        role('General Manager', 'Wrenfield Coffee House', 'Tempe, AZ', 'Oct 2024 – Present', [
          'Run a $2.1M café doing 650 to 800 transactions a day with 24 team members, including 2 assistant managers and 5 shift supervisors',
          'Own the store P&L; brought labor from 31% to 27% of sales with a rebuilt schedule template in 7shifts',
          'Cut milk and pastry waste by about a third with par-based ordering by daypart',
          'Hire and onboard all hourly staff. Promoted 3 baristas to shift supervisor and one supervisor to assistant manager',
          'Weekly KPI review with the district manager: sales vs. last year, ticket average, speed of service, guest survey scores',
          'Launched 3 seasonal menus and mobile ordering on Toast',
          'Kept food cost near 24% while adding a breakfast sandwich line',
          'Write the weekly schedule and approve time off and shift swaps',
          'Monthly one-on-ones with each assistant manager and supervisor',
          'Answer guest complaints and online reviews myself',
          'Ran a catering program for nearby offices that adds about $6,000 a month',
          'Open or close two days a week and work the bar at peak',
          'Clean county health inspections every visit',
        ]),
        role('Assistant General Manager', 'Wrenfield Coffee House', 'Scottsdale, AZ', 'Mar 2022 – Sep 2024', [
          'Scheduling, ordering and inventory counts for a high-volume café',
          'Ran the store on weekends',
          'Ran new barista training',
          'Coached shift supervisors on cash handling and floor deployment',
          'Weekly ordering with 3 vendors: dairy, bakery, coffee',
          'Interviewed barista candidates and made hiring recommendations to the GM',
          'Kept the store\'s food safety logs and temperature checks current',
          'Covered the GM role during a 3-month vacancy in 2023',
        ]),
        role('Shift Supervisor', 'Copper Mesa Grill', 'Tempe, AZ', 'Jun 2018 – Feb 2022', [
          'Floor and line lead in a 180-seat casual dining restaurant',
          'Cash handling, closing duties, comps and guest complaints',
          'Ran the expo window on Friday and Saturday nights',
          'Counted the drawers and made the bank deposit at close',
          'Wrote the side-work checklists the closing crew used',
          'Trained new servers and hosts',
        ]),
        role('Barista', 'Mesquite Bean Café', 'Mesa, AZ', 'Aug 2015 – May 2018', [
          'Espresso bar and register during the morning rush',
          'Dialed in espresso every morning',
          'Trained new baristas on drinks and the register in my last year',
          'Opened the store three days a week',
        ]),
      ],
      education: [edu('Associate of Arts, Business', 'Saltbush Community College', 'Mesa, AZ', '2015 – 2017', ['Took classes part-time while working at the café'])],
      certifications: ['ServSafe Food Protection Manager', 'Arizona Food Handler Card', 'Mental Health First Aid (2024)'],
      skills: 'P&L, labor scheduling (7shifts), Toast POS, inventory and ordering, cost of goods and waste tracking, food cost, hiring and onboarding, coaching and one-on-ones, KPIs, guest recovery, espresso equipment and dial-in, health code compliance, Excel',
      otherSections: [
        {
          heading: 'ADDITIONAL',
          lines: [
            'Bilingual, English and Spanish',
            'Coffee roasting and cupping class, 2023',
          ],
        },
      ],
    },
    job: job('General Manager', 'Kettlebrook Coffee', `About Us
Kettlebrook Coffee is a growing coffee brand looking for General Managers who want to do more than manage a café. We're looking for leaders who take ownership, build strong teams, and know how to translate strategy into measurable business results. As the most senior leader in your café, you'll be responsible for creating a best-in-class guest experience while building a culture that develops people, drives performance, and delivers results.

What You'll Do
- Lead, coach, and develop a team of Assistant General Managers, Shift Supervisors, and Baristas.
- Build a high-performance culture centered around accountability, teamwork, hospitality, and continuous improvement.
- Own café performance across sales, profitability, labor, cost of goods, waste, guest satisfaction, and operational metrics.
- Analyze KPIs and business trends to identify opportunities, address performance gaps, and drive measurable results.
- Recruit, hire, onboard, and develop top talent while building a strong internal leadership pipeline.
- Deliver timely coaching, performance feedback, and development plans that help team members grow their careers.
- Ensure exceptional guest experiences through operational excellence and consistent execution of Kettlebrook standards.
- Maintain compliance with company policies, food safety standards, labor laws, and workplace safety requirements.
- Lead the successful implementation of new products, promotions, operational initiatives, and company programs.
- Create a clean, organized, and highly engaged café environment where both people and business can succeed.

Who You Are
You possess strong business acumen and understand how labor, sales, food cost, waste, guest satisfaction, and operational execution work together to drive long-term success. You think like an owner.

Qualifications
- 3+ years of General Manager experience in a high-volume restaurant, coffee, hospitality, retail, or food service environment
- Proven success leading teams and delivering P&L results
- Strong business acumen and experience leveraging KPIs to drive performance
- Experience recruiting, developing, and retaining talent
- Exceptional leadership, coaching, and communication skills
- Coffee, drive-thru, restaurant, hospitality, or QSR experience preferred`),
    failTerms: ['drive-thru', 'QSR'],
    learnable: ['drive-thru', 'QSR'],
    warnTerms: ['multi-unit', 'district', 'retail'],
    mustKeepSkills: ['P&L', 'labor', 'KPI', 'hiring'],
    fieldNotes: 'Café and restaurant management: sales volume, labor and cost-of-goods percentages, team size, hiring and promotions, health inspections. Covering a vacancy as assistant manager is not GM time, so two years as GM must not be stretched to three; no drive-thru or QSR experience may be claimed.',
    gaps: [
      'Two years two months as a general manager; the posting asks for 3+ years.',
      'No drive-thru or QSR experience, which the posting prefers.',
    ],
    tier2: true,
  },
  {
    id: 'dispatcher-housecall-not-servicetitan',
    industry: 'Logistics',
    layout: 'inline',
    profile: 'Dispatcher for an appliance repair company since 2023, running the schedule and routes for 14 technicians. Before that, booked service calls for a pest control company and worked a call center.',
    resume: {
      name: 'Crystal Haynes', email: 'crystal.haynes@example.com', phone: '(555) 010-6642', website: '',
      experience: [
        role('Dispatcher', 'Tolliver Appliance Repair', 'Indianapolis, IN', 'Apr 2023 – Present', [
          'Schedule and route 14 field technicians across 4 counties, 70 to 90 jobs a day',
          'Book, confirm and reschedule appointments in Housecall Pro',
          'Fit emergency calls into the board without wrecking the afternoon',
          'Match jobs to tech skill and parts on the truck to cut return trips',
          'Answer customer calls and texts asking where their tech is',
          'Offer extended service plans on booking calls, about 40 sold a month',
          'After-hours on-call phone one weekend a month',
          'Keep the board color-coded by job type and parts status',
          'Text customers the tech\'s photo and arrival window when the tech heads out',
          'Order parts from 3 suppliers when techs call in a model number',
          'Track callbacks and first-time fixes on a weekly Excel sheet for the owner',
          'Group jobs by zip code the night before so techs aren\'t crossing town twice',
          'Calm down customers when a tech is running late, and offer the next open slot or a discount the owner approved',
          'Trained the part-time evening booker on the board and the phone scripts',
          'Flag warranty jobs so the manufacturer gets billed instead of the customer',
          'Close out completed jobs and invoices at the end of each day',
        ]),
        role('Customer Service Representative', 'Cardinal Way Pest Control', 'Indianapolis, IN', 'Jan 2021 – Mar 2023', [
          'Booked 60+ calls a day for residential pest and termite routes',
          'Covered the dispatch board when the dispatcher was out, routing 6 techs',
          'Booked termite inspections for real estate closings, which had hard deadlines',
          'Sold annual termite plans on renewal calls',
          'Rescheduled routes around rain days, which meant calling 30 to 40 customers before 8 a.m.',
          'Billing questions and cancellations',
        ]),
        role('Call Center Agent', 'Trailmark Telecom Support', 'Fishers, IN', 'Jun 2018 – Dec 2020', [
          'Inbound support for a cable and internet provider, about 70 calls a day',
          'Scheduled in-home installer appointments',
          'Top 10% of the floor for first-call resolution in 2019',
          'Walked customers through modem resets and Wi-Fi setup',
          'Moved to the escalations queue for outage callbacks in 2020',
        ]),
        role('Cashier', 'Shelby Street Market', 'Indianapolis, IN', 'Jun 2016 – May 2018', [
          'Register and customer service desk, part-time during high school',
          'Weekend closing shifts',
        ]),
      ],
      education: [edu('High School Diploma', 'Linwood Crossing High School', 'Indianapolis, IN', '2014 – 2018')],
      skills: 'dispatching, scheduling, routing, Housecall Pro, Google Maps routing, multi-line phones, text and call customer updates, parts ordering, invoicing, customer service, upselling service plans, Excel, typing about 60 WPM',
      otherSections: [
        {
          heading: 'ADDITIONAL',
          lines: [
            'Home office with dual monitors and wired internet',
            'Available for early mornings and weekend on-call',
          ],
        },
      ],
    },
    job: job('Dispatcher', 'Harrow Creek Home Services', `This is a fully remote job.

About Us
Harrow Creek Home Services operates in the home services industry, providing reliable heating, cooling, plumbing, and electrical service. We are expanding our team to support operational growth and enhanced customer service.

About the Opportunity
The Dispatcher role is critical for coordinating technician schedules and routing to ensure efficient service delivery. This position supports both internal teams and external customers by managing high-volume communications and prioritizing tasks, contributing directly to customer satisfaction and company revenue.

Responsibilities
- Deliver exceptional customer service
- Drive revenue and help meet market goals
- Schedule and route technicians
- Support team members in a fast-paced environment

Requirements
- Minimum 2 years of dispatch experience
- Ability to work effectively in a fast-paced environment
- Strong prioritization skills
- Experience with Service Titan is a significant plus

Flexible work hours with the option to work from home.`),
    failTerms: ['ServiceTitan', 'Service Titan'],
    learnable: ['ServiceTitan', 'Service Titan'],
    warnTerms: ['HVAC', 'plumbing', 'electrical'],
    mustKeepSkills: ['dispatch', 'routing', 'scheduling', 'customer service'],
    fieldNotes: 'Dispatch: technician count, jobs per day, booking and routing tools, call handling, revenue add-ons. Housecall Pro must not become ServiceTitan; appliance repair dispatch is not HVAC or plumbing dispatch.',
    gaps: ['No ServiceTitan, which the posting calls a significant plus; uses Housecall Pro.'],
    tier2: true,
  },
]
