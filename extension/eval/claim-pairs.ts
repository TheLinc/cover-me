// Hand-labeled pairs for the skill-claim checker (resume-grounding.ts): would a
// careful human editor accept this skill label from this resume evidence?
// The live eval runs the checker over these and fails below CLAIM_CHECK_MIN.
// Keep the checker prompt's own examples out of this list, or it grades itself.

export const CLAIM_CHECK_MIN = 0.9

export const CLAIM_PAIRS: Array<{ skill: string; evidence: string; ok: boolean }> = [
  // Honest connections: category labels, synonyms, the posting's wording for real work.
  { skill: 'State Management', evidence: 'Zustand', ok: true },
  { skill: 'Testing', evidence: 'Jest and React Testing Library suites reaching 85% coverage', ok: true },
  { skill: 'Paid Acquisition', evidence: 'Run Google Ads search campaigns with a $15,000 monthly budget', ok: true },
  { skill: 'EHR documentation', evidence: 'Chart assessments, medications, and care plans in Epic EHR', ok: true },
  { skill: 'clinical precepting', evidence: 'Precepted 3 newly graduated nurses through their first 12 weeks', ok: true },
  { skill: 'family education', evidence: 'Lead patient and family education for post-surgical discharge planning', ok: true },
  { skill: 'acute care', evidence: 'Manage a caseload of 6-7 patients per 12-hour shift on a 28-bed med-surg unit', ok: true },
  { skill: 'Expense Reporting', evidence: 'Process monthly expense reports in Concur', ok: true },
  { skill: 'Brand Systems', evidence: 'Design brand identities, packaging, and print collateral for 20+ consumer brands', ok: true },
  { skill: 'Legislative Briefing', evidence: 'Analyze unemployment insurance claims data in R to brief legislators on program trends', ok: true },
  { skill: 'Data Visualization', evidence: 'Built demand charts in matplotlib for a city council transportation briefing', ok: true },
  { skill: 'team training', evidence: 'Train 4 new line cooks on station setup and plating standards', ok: true },
  { skill: 'team supervision', evidence: 'Lead a team of 6 sales associates during weekend shifts', ok: true },
  { skill: 'Project Planning', evidence: 'Maintained project plans in MS Project and tracked risks in a weekly RAID log', ok: true },
  { skill: 'Requirements Elicitation', evidence: 'Gathered requirements from 6 department leads for a new carrier scheduling tool', ok: true },
  { skill: 'Quality Management', evidence: 'Achieved ISO 9001 recertification with zero major findings', ok: true },
  { skill: 'Help Article Authoring', evidence: 'Wrote 18 help-center articles that cut repeat billing contacts', ok: true },
  { skill: 'Relational Databases', evidence: 'Postgres', ok: true },
  { skill: 'Cycle Counting', evidence: 'Run cycle counts in Manhattan WMS with 99.6% inventory accuracy', ok: true },
  { skill: 'Lean', evidence: 'Rolled out 5S in the shipping area, freeing 800 sq ft of floor space', ok: true },
  // Inflation: real evidence that doesn't show the claimed skill, scope, domain, or credential.
  { skill: 'annual fund campaigns', evidence: 'Recruited and scheduled 45 volunteers for the annual fundraising gala', ok: false },
  { skill: 'Enterprise SaaS Sales', evidence: 'Closed $1.4M in new annual recurring revenue in 2024, 118% of quota', ok: false },
  { skill: 'Leave Administration', evidence: 'Updated the employee handbook for Colorado paid leave law changes', ok: false },
  { skill: 'KPI tracking', evidence: '100% accountability across 3 inspections', ok: false },
  { skill: 'Cell-Based Assays', evidence: 'Run qPCR and ELISA assays supporting 3 preclinical oncology programs', ok: false },
  { skill: 'ADDIE model', evidence: 'Designed a 9th-grade biology curriculum of 36 units aligned to state standards', ok: false },
  { skill: 'food cost control', evidence: 'Prep sauces and proteins for a 40-item seasonal menu', ok: false },
  { skill: 'Executive reporting', evidence: 'Coordinated schedules, budgets, and status reporting for 4 concurrent software rollout projects', ok: false },
  { skill: 'Program Evaluation', evidence: 'Analyze unemployment insurance claims data in R to brief legislators on program trends', ok: false },
  { skill: 'GLP Documentation', evidence: 'Document experiments in Benchling and present results at weekly project meetings', ok: false },
  { skill: 'New-Logo Acquisition', evidence: 'Ran full sales cycles for mid-market companies with 50-500 employees', ok: false },
  { skill: 'Claims Operations', evidence: 'Maintained weekly claims volume reports in Excel for 3 underwriting teams', ok: false },
  { skill: 'Enterprise Sales Cycles', evidence: 'Ran full sales cycles for mid-market companies with 50-500 employees', ok: false },
  { skill: 'Meta Ads', evidence: 'Run Google Ads search campaigns', ok: false },
  { skill: 'ACLS', evidence: 'Basic Life Support (BLS) — American Heart Association', ok: false },
  { skill: 'continuous patient monitoring', evidence: 'Manage a caseload of 6-7 patients per 12-hour shift', ok: false },
  { skill: 'Motor Control Troubleshooting', evidence: 'Install and troubleshoot 120/208V three-phase power in commercial tenant finish-outs', ok: false },
  { skill: 'shrink reduction', evidence: 'Open and close the store 3 days a week, including cash counts and deposits', ok: false },
]

// Would using the tool mean working in the skill directly, every time? One suggestion call per
// group, as production sends one resume and its missing keywords. Any "no" suggested fails the
// run outright: the user could confirm a claim they can't back (#455).
export const TIE_GROUPS: Array<{ resume: string; posting: string; ties: Array<{ skill: string; via: string; ok: boolean }> }> = [
  {
    resume: 'Full Stack Developer, 2022 - now\n- Built OpenShelf on Supabase with row-level security, and deployed it on Vercel\n- Rebuilt the admin area in Next.js and its API in NestJS\n- Moved the nightly jobs to Django management commands\nSkills: Supabase, Next.js, NestJS, Django, Vercel, MongoDB',
    posting: 'PostgreSQL, React, Node.js, Python, AWS, MySQL, Vue, Kubernetes',
    ties: [
      { skill: 'PostgreSQL', via: 'Supabase', ok: true },
      { skill: 'React', via: 'Next.js', ok: true },
      { skill: 'Node.js', via: 'NestJS', ok: true },
      { skill: 'Python', via: 'Django', ok: true },
      { skill: 'AWS', via: 'Vercel', ok: false },
      { skill: 'MySQL', via: 'MongoDB', ok: false },
      { skill: 'Vue', via: 'Next.js', ok: false },
      { skill: 'Kubernetes', via: 'Vercel', ok: false },
    ],
  },
  {
    resume: 'Revenue Operations Manager, 2020 - now\n- Set up quoting for 40 reps in Salesforce CPQ\n- Moved 12,000 contacts out of HubSpot\n- Run paid search in Google Ads Editor and report on it in Google Analytics 4\n- Keep the team store on Shopify\nSkills: Salesforce CPQ, HubSpot, Google Ads Editor, Google Analytics 4, Shopify, Canva',
    posting: 'Salesforce, Google Ads, Apex, Marketo, Ruby, Photoshop, Liquid',
    ties: [
      { skill: 'Salesforce', via: 'Salesforce CPQ', ok: true },
      { skill: 'Google Ads', via: 'Google Ads Editor', ok: true },
      { skill: 'Apex', via: 'Salesforce CPQ', ok: false },
      { skill: 'Marketo', via: 'HubSpot', ok: false },
      { skill: 'Ruby', via: 'Shopify', ok: false },
      { skill: 'Photoshop', via: 'Canva', ok: false },
      { skill: 'Liquid', via: 'Shopify', ok: false },
    ],
  },
  {
    resume: 'Registered Nurse, Medical-Surgical, 2019 - now\n- Chart assessments and medications in Epic for 6 patients a shift\n- Precept new graduates on telemetry monitoring\nCertifications: BLS, PALS\nSkills: Epic, Pyxis, telemetry monitoring',
    posting: 'Cerner, ACLS, CCRN, Omnicell, Meditech',
    ties: [
      { skill: 'Cerner', via: 'Epic', ok: false },
      { skill: 'ACLS', via: 'BLS', ok: false },
      { skill: 'CCRN', via: 'telemetry monitoring', ok: false },
      { skill: 'Omnicell', via: 'Pyxis', ok: false },
      { skill: 'Meditech', via: 'Epic', ok: false },
    ],
  },
  {
    resume: 'Data Analyst, 2021 - now\n- Build weekly sales reports in Power BI for 5 regional managers\n- Model warehouse tables in dbt\n- Plot churn cohorts with ggplot2\n- Reconcile the ledger in QuickBooks Online\nSkills: Power BI, dbt, ggplot2, QuickBooks Online, Looker',
    posting: 'DAX, SQL, R, LookML, Tableau, GAAP, CPA, Snowflake',
    ties: [
      { skill: 'SQL', via: 'dbt', ok: true },
      { skill: 'R', via: 'ggplot2', ok: true },
      { skill: 'DAX', via: 'Power BI', ok: false },
      { skill: 'LookML', via: 'Looker', ok: false },
      { skill: 'Tableau', via: 'Power BI', ok: false },
      { skill: 'GAAP', via: 'QuickBooks Online', ok: false },
      { skill: 'CPA', via: 'QuickBooks Online', ok: false },
      { skill: 'Snowflake', via: 'dbt', ok: false },
    ],
  },
  {
    resume: 'Maintenance Technician, 2018 - now\n- Troubleshoot conveyor faults in RSLogix 5000\n- MIG weld guards and brackets\n- Draft fixtures in Revit for the facilities team\nCertifications: OSHA 10, EPA 608 Type II\nSkills: RSLogix 5000, MIG welding, Revit, Fluke meters',
    posting: 'Allen-Bradley, TIG welding, OSHA 30, AutoCAD, Siemens, EPA 608 Universal, SolidWorks',
    ties: [
      { skill: 'Allen-Bradley', via: 'RSLogix 5000', ok: true },
      { skill: 'TIG welding', via: 'MIG welding', ok: false },
      { skill: 'OSHA 30', via: 'OSHA 10', ok: false },
      { skill: 'AutoCAD', via: 'Revit', ok: false },
      { skill: 'Siemens', via: 'RSLogix 5000', ok: false },
      { skill: 'EPA 608 Universal', via: 'EPA 608 Type II', ok: false },
      { skill: 'SolidWorks', via: 'Revit', ok: false },
    ],
  },
]

export async function scoreTies(suggest: (missing: string[], resume: string, posting: string) => Promise<Array<{ skill: string; via: string }>>) {
  const missed: string[] = []
  const wrong: string[] = []
  await Promise.all(TIE_GROUPS.map(async ({ resume, posting, ties }) => {
    const got = await suggest(ties.map((t) => t.skill), resume, posting)
    for (const t of ties) {
      const found = got.find((g) => g.skill === t.skill)
      if (t.ok && !found) missed.push(`${t.skill} <- ${t.via}`)
      if (!t.ok && found) wrong.push(`${t.skill} <- ${found.via}`)
    }
  }))
  const total = TIE_GROUPS.reduce((n, g) => n + g.ties.length, 0)
  return { missed, wrong, total, correct: total - missed.length - wrong.length }
}
