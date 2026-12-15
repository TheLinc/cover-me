# How applicant tracking systems read resumes

Date checked: 2026-12-11. Five research passes covered peer-reviewed papers, enterprise products, mid-market and hourly products, resume parsers and the market, and knockout questions and hiring law. Every source was opened and checked unless the entry says "snippet only". Pages that are now gone were read from a Wayback Machine capture, and the entry says so.

Source types, as in the [README](README.md):
- **A.** Peer-reviewed papers, regulator texts and laws.
- **B.** Surveys that publish their method, such as HBS and Accenture's *Hidden Workers*.
- **Product docs.** A vendor's own help centre, admin guide, API reference, release notes or published bias audit. These are cited only for what that vendor's software does, never for what recruiters prefer.
- **Vendor survey.** Cited only with its sample and method, and never alone.

No "how to beat the ATS" posts, resume builders or listicles are cited.

---

## A1. Software ranks and sorts. People reject, except through screening questions

**Finding.** In every product checked, the AI score is a sort order or a grade shown to a recruiter, and the vendor documents a human making the decision. The automatic rejection that products document comes from the applicant's answers to the employer's screening questions: location, work authorization, licence, degree, years. Workable's AI agent is the one exception. It auto-disqualifies only on criteria the employer marks "disqualify if not met".

**Consensus:** strong across product docs. How often employers turn knockouts on has no methodical source.

**Sources:**
- [Workday HiredScore candidate grades](https://doc.workday.com/hiredscore/en-us/workday-hiredscore/recruiter-productivity-/reference--candidate-grades.html) and [Spotlight](https://doc.workday.com/hiredscore/en-us/workday-hiredscore/recruiter-productivity-/concept--spotlight.html). Product docs. Grades run from A to D, and "candidates with grades C or D might still be a fit for the role."
- [Greenhouse Talent Matching](https://support.greenhouse.io/hc/en-us/articles/41396009937307-Talent-Matching). Product docs, 2026. Sorts applicants into Strong, Good, Partial and Limited, and "does not automatically advance or reject candidates."
- [Greenhouse application rules](https://support.greenhouse.io/hc/en-us/articles/203105595-Application-Rules-Overview). Product docs. Auto-reject "uses custom application questions to screen and reject candidates based on their responses."
- [Ashby auto-reject](https://docs.ashbyhq.com/auto-reject-applications), [Lever archive rules](https://help.lever.co/hc/en-us/articles/20087374094365), [Workable knockouts](https://help.workable.com/hc/en-us/articles/115012238688), [Fountain rule stages](https://support.fountain.com/en/articles/9899526-rule-stage) and [Taleo prescreening](https://docs.oracle.com/en/cloud/saas/taleo-enterprise/20b/otrec/candidate-prescreening.html). Product docs. All reject on answers to questions. Taleo: "A candidate not meeting the required response can be instantly exited."
- [Workable Agent](https://help.workable.com/hc/en-us/articles/38381544828695-Using-the-Workable-Agent). Product docs. "Automatically disqualifies candidates who do not meet criteria marked as Disqualify if not met."
- [SmartRecruiters AI whitepaper](https://ta.smartrecruiters.com/rs/664-NIC-529/images/SmartRecruiters-AI-Whitepaper.pdf?version=1). Product docs, 2025. "AI-generated scores cannot be used as a criterion for automating hiring processes such as ... rejecting candidates".
- [Auburn University HR](https://htmlscript.auburn.edu/administration/human_resources/good2know/documents/gtk-030520.pdf). B, 2020. "Knockout questions immediately eliminate applicants who do not meet the minimum qualifications of a job."

**For Cover Me:** a resume can't pass a knockout question. The applicant answers it on the form. A missing licence or minimum is a gap to show the user (the gap chips), not something the tailor can fix.

## A2. Employers filter on credentials first, then rank on years and keywords

**Finding.** In the one methodical survey, most employers that use recruiting software filter on required credentials and then rank the rest on years of experience and keywords. Employers also filter or rank on employment gaps, work authorization and criminal record. Most believe this screens out qualified people.

**Consensus:** moderate. There is one survey, from 2020, of 2,275 executives in the US, UK and Germany.

**Sources:**
- [Fuller, Raman, Sage-Gavin and Hines, *Hidden Workers: Untapped Talent*](https://pubwww.hbs.edu/managing-the-future-of-work/Documents/research/hiddenworkers09032021.pdf). B, HBS and Accenture, 2021, with the October 2021 corrigendum.
  - 63% of employers use recruiting software, and 75% in the US.
  - Over 90% of those use it "to initially filter or rank" candidates.
  - p.20: employers filter on "a bachelor's degree, a professional license, or certification", then rank on "a minimum period of experience or the presence of key words".
  - 88% believe qualified high-skill candidates are screened out because they "did not match the exact criteria established by the job description".
  - Figure 7 gives the share of employers that rank or filter on each criterion: degrees, credentials, skills, years, gaps of six months or more, criminal record and work authorization. The gap figure is often quoted as "48% filter", but read against the chart's legend order it may be the rank share. Check the chart before quoting it.

**For Cover Me:** required credentials and years need to be easy to find, because they decide the first cut. The tailor already keeps licences and certifications.

## A3. Keyword search is a filter, and repeating a term barely matters

**Finding.** Recruiter keyword search in most products is an exact or near-exact filter (AND, OR, NOT, quoted phrases). A resume either contains the term or it doesn't. Of every product doc checked, only SAP SuccessFactors' search says how often a term appears raises a resume's rank. No vendor says its AI score counts keywords.

**Consensus:** strong.

**Sources:**
- [Greenhouse Talent Filtering](https://support.greenhouse.io/hc/en-us/articles/27104809835291) and [Boolean search](https://support.greenhouse.io/hc/en-us/articles/202360199-Search-candidates-using-Boolean-queries). Product docs. "The keyword from your search must exactly match the keyword in the application." Synonyms must be typed out by the recruiter.
- [Lever search](https://help.lever.co/hc/en-us/articles/20087317030685). Product docs. Results are sorted by last interaction date, not relevance.
- [Oracle Taleo keyword search](https://docs.oracle.com/en/cloud/saas/taleo-enterprise/21d/otrcg/c-advancedsearchkeywords.html). Product docs. Exact terms by default, with optional "related terms" and "conceptual" search.
- [Ashby candidate search](https://docs.ashbyhq.com/candidate-search) and [Workable search](https://help.workable.com/hc/en-us/articles/6058530293015). Product docs. Both offer fuzzy or "similar" matching.
- [SAP KBA 2082085](https://userapps.support.sap.com/sap/support/knowledge/en/2082085). Product docs. Ranking uses "criteria occurrence, frequency, stemming" and how close terms sit to each other. This is the only product found that uses frequency.
- [Samadi, Banerjee and Nilizadeh, BlackboxNLP 2021](https://aclanthology.org/2021.blackboxnlp-1.36/). A. Adding job-description terms raised rank in rankers the authors built: about 25 places under TF-IDF and about 16 under a sentence-embedding model. Gains flattened after 10 to 20 terms. They didn't test a commercial ATS.

**For Cover Me:** each real skill needs to appear in the posting's exact words at least once. Repeating it adds little for software, and readers notice stuffing (resumes.md R9). The 3-use cap stays an owner style rule.

## A4. AI matching checks each requirement, and must-haves count more

**Finding.** The AI scorers check the resume against each requirement in turn, and required items count more than preferred ones.

**Consensus:** strong.

**Sources:**
- [Lever Talent Fit](https://help.lever.co/hc/en-us/articles/26828963215645). Product docs. Each skill from the job description is scored 1 (found), 0.5 (unclear) or 0 (not found), "weighted evenly", and the tool "recognizes abbreviations". The same tool runs in JazzHR and Jobvite.
- [Workable Agent](https://help.workable.com/hc/en-us/articles/38381544828695-Using-the-Workable-Agent). Product docs. Must-haves are worth 2 points, nice-to-haves 1, and partial matches half.
- [Ashby AI-assisted review](https://docs.ashbyhq.com/ai-assisted-application-review). Product docs. Each criterion is marked met, not met or undecided, with a "% criteria met" column.
- [HiredScore grades](https://doc.workday.com/hiredscore/en-us/workday-hiredscore/recruiter-productivity-/reference--candidate-grades.html) and the [2026 LLM grader](https://doc.workday.com/hiredscore/en-us/workday-hiredscore/hiredscore-release-notes/2026/august/wednesday--5th-august.html). Product docs. An A means all basic qualifications and most preferred ones. The opt-in LLM grader "evaluates each screenable qualification individually against the candidate's parsed resume".
- [Workday Candidate Skills Match](https://doc.workday.com/admin-guide/en-us/human-capital-management/recruiting/candidates/candidate-skills-match/bmj1604095304483.html). Product docs. "Workday assigns greater weight to job applications with the required skills." Workday plans to retire it.
- [LinkedIn job post AI](https://business.linkedin.com/hire/post-jobs/ai-assistant). Product docs. "Top fit" means all must-haves plus a set share of preferred qualifications.
- [Oracle generative match API](https://docs.oracle.com/en/cloud/saas/human-resources/farws/op-recruitingcejobmatchscoregenerativeairesponses-post.html). Product docs. The overall score averages domain knowledge, relevant experience, role seniority and skills.

**For Cover Me:** every must-have the applicant really meets should be stated plainly where a reader or model finds it, in the summary or skills and in a bullet that shows it. This backs the 70/30 split between Tier 1 and Tier 2 in direction, though not the exact weights.

## A5. Matching is moving from exact words to meaning and skills taxonomies

**Finding.** Newer matching maps resume text to skills concepts and compares meaning. Recruiter keyword search is still exact in many products, so the posting's exact term on the page still matters.

**Consensus:** strong on the direction. Weak on how far inference goes.

**Sources:**
- [LinkedIn AI-assisted search guide](https://business.linkedin.com/content/dam/lem/business/en/hire/product-update/Using%20AI-Assisted_Search_Semantic%20Search.pdf). Product docs, 2025. It "will find candidates based on the meaning and context of the words". Keyword search "can lead to irrelevant results".
- [Workday skills suggestions](https://doc.workday.com/admin-guide/en-us/human-capital-management/recruiting/recruiting-setup/qqz1592342635105.html). Product docs. Skills come from the "entire uploaded resume, not just the Skills section."
- SAP's [AI-assisted skills matching](https://help.sap.com/docs/successfactors-recruiting/setting-up-and-maintaining-sap-successfactors-recruiting/ai-assisted-skills-matching-for-assisted-applicant-screening). Product docs, snippet only. It matches against a taxonomy, including related skills.
- [SmartRecruiters whitepaper](https://ta.smartrecruiters.com/rs/664-NIC-529/images/SmartRecruiters-AI-Whitepaper.pdf?version=1). Product docs. It maps skills from the CV and the job ad to ESCO and scores the overlap.
- [Eightfold engineering blog](https://eightfold.ai/engineering-blog/ai-powered-talent-matching-the-tech-behind-smarter-and-fairer-hiring/). Vendor engineering blog, weaker than product docs. It uses embeddings, not keyword overlap.
- [Textkernel search options](https://developer.textkernel.com/tx-platform/v10/search-match-v2/object-structures/options/) and [skills API](https://developer.textkernel.com/tx-platform/v10/skills-intelligence/skills-api/overview/). Product docs. Search auto-expands "synonyms and related terms", and a synonym layer maps variants to one skill.
- [Textkernel suggest skills from skills](https://developer.textkernel.com/tx-platform/v10/skills-intelligence/ontology-api/suggestskillsfromskills/). Product docs. Returns skills that knowing the given ones "implies". The docs don't say whether search uses it automatically.
- [ESCO](https://esco.ec.europa.eu/en/escopedia/essential), [O*NET technology skills](https://www.onetcenter.org/dictionary/30.1/excel/technology_skills.html) and [Lightcast related skills](https://docs.lightcast.io/lightcast-api/reference/skills_post_find_related_skills.md). A (ESCO, O*NET) and product docs (Lightcast). Public skill relationships and alternate titles.

**Conflicts:** no doc shows a search for one skill matching another named product. For example, nothing shows a PostgreSQL search matching Supabase.

**For Cover Me:** write the implied skill next to its source ("Supabase (PostgreSQL)"). Exact-match search then finds it, taxonomy matching links it, and a reader sees where it came from. This gives resumes.md R11 its first outside support.

## A6. Parsers compute years from job dates, and they disagree on the details

**Finding.** Parsers compute total and per-skill experience from start and end dates. Textkernel counts overlapping jobs once and ignores a stated total. RChilli adds overlapping jobs together and takes the higher of the stated and computed totals. Several products let recruiters filter or rank on years.

**Consensus:** strong that dates drive the computed figure. The products disagree on overlaps and stated totals.

**Sources:**
- [Textkernel parser API](https://developer.textkernel.com/tx-platform/v10/resume-parser/api/). Product docs. MonthsOfWorkExperience comes from "the range of start and end date values". "Overlapping date ranges are not double-counted. This value is NOT derived from text like 'I have 15 years of experience'." Per-skill MonthsExperience and LastUsed are "derived from position dates".
- [Textkernel search fields](https://developer.textkernel.com/tx-platform/v10/search-match-v2/object-structures/candidatesearchfields/) and [condition types](https://developer.textkernel.com/tx-platform/v10/search-match-v2/query-language/condition-types/). Product docs. Total years and years per skill can be searched ("Python, at least 5 years"), either as a must-have filter or as a ranking boost.
- [RChilli years calculation](https://help.rchilli.com/hc/en-us/articles/360014208333-How-do-you-calculate-the-total-number-of-years-in-experience). Product docs, 2024. Overlapping roles are added. "The higher value is taken" between the stated and computed totals.
- [Lever advanced search](https://help.lever.co/hc/en-us/articles/20087212721309). Product docs. "Years of experience are calculated based on parsed dates from the candidate's resume."
- [Workable screening](https://help.workable.com/hc/en-us/articles/23365968258711-Best-practices-Candidate-Screening). Product docs. Years come from the profile's experience records.
- [Oracle Suggested Candidates](https://docs.oracle.com/en/cloud/saas/talent-management/faush/understand-suggested-candidates.html), [HiredScore talent search](https://doc.workday.com/hiredscore/en-us/workday-hiredscore/recruiter-productivity-/concept--global-talent-search.html) and [LinkedIn Recruiter](https://business.linkedin.com/content/dam/lem/business/en/hire/product-update/Using%20AI-Assisted_Search_Semantic%20Search.pdf). Product docs. Each uses or filters on years. None says how years are computed.
- [Workday Skills Match](https://doc.workday.com/admin-guide/en-us/human-capital-management/recruiting/candidates/candidate-skills-match/bmj1604095304483.html). Product docs. It explicitly ignores total years and how recently a skill was used.

**For Cover Me:** every role needs clear dates on one line, because that is what software counts. A year count in the summary helps the human reader and RChilli-based systems, and Textkernel ignores it. This backs resumes.md R3: keep the applicant's stated count, and never compute one in the text.

## A7. Layout breaks parsing: columns, tables, text in headers, images

**Finding.** The ATS and parser makers' own docs list the layouts that make parsing fail. These are columns, tables, contact details in a header, footer or text box, images, and sections without a clear standard heading.

**Consensus:** strong. This moves resumes.md R15 from career-centre advice to the parser makers' own docs.

**Sources:**
- [Greenhouse unsuccessful resume parse](https://support.greenhouse.io/hc/en-us/articles/200989175-Unsuccessful-resume-parse). Product docs, 2026. Causes of failure:
  - resumes "uploaded as an image";
  - "Complex resumes with tables, headers, and footers";
  - contact details "in the header, footer, or text box";
  - "a columned layout";
  - graphics;
  - files over 2.5 MB.
- [Textkernel parser output](https://developer.textkernel.com/tx-platform/v10/resume-parser/overview/parser-output/). Product docs. Its resume quality codes:
  - columns are a fatal issue (433);
  - a PDF file is a major issue (300);
  - contact details are flagged when not at the top (311);
  - sections need "a clear, unambiguous, commonly-used header on a separate line" (151, 325);
  - date ranges written over several lines are flagged (418).

  Textkernel also warns these flags don't mean the parse failed.
- [Workday resume parsing](https://doc.workday.com/admin-guide/en-us/human-capital-management/recruiting/candidates/set-up-prospects-and-candidates/hdc1552497830785.html). Product docs. "Results can vary based on resume format", so avoid image-based styles.
- [Paradox resume matching](https://paradox.helpjuice.com/en_US/resume-matching-parsing). Product docs. It parses up to three jobs and three education entries, and matching uses the last three jobs.
- [Bast and Korzen, JCDL 2017](https://ad-publications.informatik.uni-freiburg.de/benchmark.pdf). A. 14 PDF extractors on 12,098 papers: two-column PDFs often come out with "lines in an order interleaving between the two columns".
- [Zhu et al. 2025](https://arxiv.org/html/2510.09722v1). Preprint. About 20% of 13,100 real resumes use multi-column layouts, and a commercial parser scored F1 0.82 on them.

**Conflicts:** Textkernel flags PDF as a major issue, while every ATS accepts PDF and Bullhorn says its newer parser handles columns. A text-based, single-column PDF stays the safe default. DOCX parses at least as well in every system checked, except Paradox's manual upload, which rejects DOCX.

**For Cover Me:** the exported resume should use a single column, put contact details in the body (not a header), give every section a standard heading on its own line, put date ranges on one line, and use no tables or images. Check the PDF export against this. A DOCX download would give users a second safe format.

## A8. Who wrote it and how it's framed sways AI screeners

**Finding.** LLM screeners prefer text their own model wrote. They respond to self-promotional framing among near-equal candidates. Some can be fooled by keyword stuffing that others reject. About 1% of real resumes hide keywords.

**Consensus:** moderate. The studies are recent, and several are preprints.

**Sources:**
- [Xu, Li and Jiang 2025](https://arxiv.org/abs/2509.00462). Preprint, accepted non-archivally at AIES and EAAMO. LLMs prefer their own resumes over human ones 67% to 82% of the time.
- [Baxi et al., Findings of ACL 2026](https://aclanthology.org/2026.findings-acl.142/). A. Self-promotional text with no new qualifications "reliably improves rankings" among near-equal candidates. The gain fades as more candidates do it.
- [Webster 2025](https://arxiv.org/abs/2507.11548). Preprint. One LLM screener rated a stuffed, irrelevant resume 92 out of 100. ChatGPT called it a "satirical or incoherent attempt".
- [Zhang et al., USENIX Security 2026](https://arxiv.org/abs/2605.28999). A. About 1% of 200,000 real resumes contain hidden injections, mostly hidden keywords in white or tiny text. The study didn't test whether they work.
- [Wilson and Caliskan, AIES 2024](https://arxiv.org/abs/2407.20371). A. Embedding retrieval favoured White-associated names in 85.1% of tests. The August 2026 errata says the gender results "should be inverted", so female-associated names were favoured. Name effects were larger when the resume held little job content.
- [An et al., PNAS Nexus 2025](https://academic.oup.com/pnasnexus/article/4/3/pgaf089/8071848) and [Armstrong et al., EAAMO 2024](https://arxiv.org/html/2405.04412v3). A. A name alone moves LLM scores, and the effects are largest on weaker resumes.

**For Cover Me:** never hide text and never stuff keywords. A resume full of specific, job-relevant content leaves names and framing less room to sway the score. Write for the person who makes the call (resumes.md R21).

## A9. Bias audits and hiring law

**Finding.** Scoring tools face audits and notice rules in NYC, Illinois, Colorado and California, and the EU treats recruitment AI as high-risk. The published audits count "selected" as scoring above a median or above a grade. They measure score gaps between groups, not rejections.

**Sources:**
- [NYC DCWP rule, 6 RCNY 5-300](https://rules.cityofnewyork.us/wp-content/uploads/2023/04/DCWP-NOA-for-Use-of-Automated-Employment-Decisionmaking-Tools-2.pdf). A, 2023. A tool falls under the rule when its simplified output (a score, tag or ranking) is relied on alone, weighted most, or used to overrule people.
- Published audits:
  - [Eightfold](https://eightfold.ai/trust/bias-audit-results/), 2026, over 29 million assessments, all impact ratios above 0.80;
  - [Greenhouse via Warden AI](https://trust.warden-ai.com/greenhouse/talent-matching/nyc), 2026, run on test data;
  - [SmartRecruiters via ConductorAI](https://ebgimages.s3.us-east-1.amazonaws.com/ebg_solutions/AEDT+BIAS+Audit.pdf), 2023;
  - [Workday HiredScore](https://www.workday.com/en-us/legal/responsible-ai-and-bias-mitigation.html), 2026, results table not readable.

  iCIMS says its Role Fit ranking is its only feature that falls under the rule ([iCIMS](https://www.icims.com/blog/how-icims-supports-the-nyc-automated-employment-decision-tools-law/)).
- [Illinois Public Act 103-0804](https://www.ilga.gov/Legislation/publicacts/view/103-0804). A. In force 1 January 2026. AI that discriminates, or uses zip codes as a proxy, is a civil rights violation.
- Colorado [SB25B-004](https://leg.colorado.gov/bills/sb25b-004) and [SB26-189](https://leg.colorado.gov/bills/sb26-189). A. The 2024 act was delayed, then repealed and replaced in May 2026. Some duties start 1 January 2027.
- [California Civil Rights Council ADS regulations](https://calcivilrights.ca.gov/2025/06/30/civil-rights-council-secures-approval-for-regulations-to-protect-against-employment-discrimination-related-to-artificial-intelligence/). A. In force 1 October 2025.
- [EU AI Act Annex III, point 4(a)](https://artificialintelligenceact.eu/annex/3/). A. Systems used "to analyse and filter job applications" are high-risk. The [AI Omnibus](https://fpf.org/blog/the-ai-act-implementation-timeline-what-changes-under-the-ai-omnibus) moved the deadline to 2 December 2027. That date comes from a secondary source.
- The [EEOC's 2023 technical assistance](https://web.archive.org/web/20230525153300/https://www.eeoc.gov/select-issues-assessing-adverse-impact-software-algorithms-and-artificial-intelligence-used) named "resume scanners that prioritize applications using certain keywords". The [OFCCP's 2024 guide](https://web.archive.org/web/20250110213908/https://www.dol.gov/agencies/ofccp/ai/ai-eeo-guide) used a scanner that rejects resumes with gaps as its example. A, both read from archive copies, because both are gone from the live sites.

**For Cover Me:** none of this applies to Cover Me directly, since it helps applicants and doesn't screen them. It does show that employers' tools are audited on score gaps, and that rules on gaps and proxies are tightening.

## A10. Market share

**Finding.** No neutral count of ATS market share exists. Vendor counts put Workday over 40% of the Fortune 500 and SAP SuccessFactors at 12%. Across a broader set of employers, Greenhouse, Workday, Lever and iCIMS each have about 14 to 19%. Nothing covers hourly work, healthcare or the trades.

**Sources:**
- [Jobscan Fortune 500 count](https://www.jobscan.co/blog/fortune-500-use-applicant-tracking-systems/). Vendor survey, 2026. They checked the career pages of all 500 companies and found an ATS at 487. The broader figures come from 13,130 companies whose job links Jobscan users pasted in, so they reflect where its users apply.
- [Ongig 2020 count](https://blog.ongig.com/applicant-tracking-system/top-applicant-tracking-systems-ats-software-2020/). Vendor survey, n=1,063 North American employers, by CRM and career-site HTML.
- Ownership changes:
  - [SAP bought SmartRecruiters](https://news.sap.com/2025/09/sap-completes-smartrecruiters-acquisition/) (2025);
  - [Workday bought Paradox](https://newsroom.workday.com/2025-10-01-Workday-Completes-Acquisition-of-Paradox) (2025);
  - [Bullhorn bought Textkernel](https://www.bullhorn.com/blog/bullhorn-acquires-textkernel-to-accelerate-its-ai-strategy/) (2024);
  - Textkernel had absorbed Sovren ([Textkernel](https://www.textkernel.com/learn-support/blog/textkernel-unveils-unified-brand-and-merges-acquired-companies), 2023).

**For Cover Me:** test parsing and scoring against Workday, Greenhouse, Lever and iCIMS first, and against Textkernel, which sits behind many systems.

---

## Products at a glance

| Product | Parser | Keyword search | AI ranking | Auto-reject | Years |
|---|---|---|---|---|---|
| Workday + HiredScore | In-house, skills from whole resume | Facets; method not documented | A to D grade on required and preferred qualifications; opt-in LLM grader | Not by the grade | Talent search filters on years; Skills Match ignores them |
| Oracle Recruiting / Taleo | Unnamed partner | Exact by default; related-terms and conceptual modes | 0 to 3 stars, or opt-in 0 to 5 generative scores | Taleo disqualification questions | Used in Suggested Candidates |
| SAP SuccessFactors (+ SmartRecruiters) | Not documented | Ranks on term frequency, stemming and proximity | Skills compatibility vs taxonomy; SmartRecruiters 1 to 5 stars vs ESCO | Knockout answers (snippet only) | Not documented |
| iCIMS | Not public | Copilot turns plain language into a search string | Role Fit ranking, its only feature under the NYC rule | Not public | Not public |
| Greenhouse | In-house ML and OpenAI | Exact match, typed-out synonyms | Strong / Good / Partial / Limited, no single score | Question rules (Plus, Pro) | Used in matching |
| Lever, JazzHR, Jobvite (Employ) | Not documented | Exact, sorted by last activity | Talent Fit %, each skill 1 / 0.5 / 0, off by default | Archive rules on answers | Computed from parsed dates |
| Ashby | Not documented | Contains, equals, similar | % of criteria met | Question rules at submission | Not documented |
| Workable | Own parser, image CVs too | Fuzzy by default | Agent score out of 100, must-haves weighted 2:1 | Yes/no knockouts; agent auto-disqualify | From experience records |
| Eightfold | Own | Embeddings | 0 to 5 match score | Says it doesn't | Through its title model |
| LinkedIn Recruiter | Profile data | Boolean, or AI search by meaning | Top fit / Maybe / Not a fit | Says it doesn't screen out | Filter on years, method not stated |
| Paradox, Fountain, UKG Rapid Hire (hourly) | Paradox: last 3 jobs | Not documented | Fountain match score; UKG does none | Chat or rule-stage answers | Not documented |

Sources for each row are in A1 to A7.

## Audit of Cover Me's ATS score

These are the assumptions in `extension/src/lib/ai/ats-score.ts` and `keyword-rules.ts`, checked against the findings above.

| Assumption | Verdict | Basis |
|---|---|---|
| Must-have keywords weigh more than preferred ones (70/30) | Supported in direction; weights unsourced | A4: Workday, Workable 2:1, Oracle, LinkedIn, Textkernel |
| Score is the share of keywords covered, each keyword equal within its tier | Supported | A4: Lever weights each skill evenly; Ashby % met |
| Presence counts, frequency doesn't | Supported | A3: only SAP search uses frequency |
| Judged by meaning: abbreviations, a named product for its category | Supported for AI matching; exact search still needs the term | A3, A5: Lever knows abbreviations; Greenhouse search is exact |
| `scoreText` matches on a 5-letter word prefix | Looser than any documented search; can credit near-misses ("managed" for "management") | A3. A ponytail note already names the limit |
| "X or Y" requirements are met by either | Unsourced, but consistent with Boolean OR | A3 |
| Years are a gating gap, totalled from the dates of relevant roles | Supported that software computes from dates (A6). Per-field totals match per-skill months, not the overall total Textkernel and Lever filter on | A6 |
| Each gating gap costs 10 points, capped at 25 | Unsourced. A missing required licence or degree can fail a knockout question outright (A1, A2), so the score likely understates it | A1, A2 |
| Soft skills are excluded from keywords | Unsourced, harmless | No product scores soft skills by name |
| The "before" score uses the same word match as the "after" score | Fair comparison, no source needed | Internal |

Suggested changes for #558. They aren't made in this PR.
1. Show a missing licence, degree or minimum as its own warning ("may be screened out by an application question") rather than only as points off the score.
2. Report which Tier 1 keywords appear nowhere in the posting's exact words, since exact search in Greenhouse, Lever and Taleo needs them.
3. Tighten the prefix match, so that "managed" no longer counts as "management".

## Myths

- **"The ATS auto-rejects most resumes."** No product doc describes rejection by resume score. Rejection comes from screening answers (A1). The "75%" figure is covered in resumes.md.
- **"Use a keyword 2 to 3 times or more to rank higher."** Only SAP search uses frequency. AI scorers check presence per requirement (A3, A4).
- **"The ATS reads 'X years of experience' in your summary."** Textkernel ignores it and computes from dates. RChilli takes the higher of the two (A6).
- **"PDFs can't be parsed."** Every ATS checked accepts text PDFs. Image-only PDFs fail without OCR (A7).
- **"99% of Fortune 500 companies use an ATS."** This is a vendor count, repeated even in the HBS report. The 2026 count found a detectable ATS at 487 of 500, which is close but says nothing about rejection (A10).
- **"Hidden white text beats the ATS."** About 1% of resumes try it. Detectors now look for it, and it fails with the human reader (A8).

## What this changes in resumes.md

- **R8.** Confirmed by product docs (A3, A5): use the posting's exact terms, because recruiter search in Greenhouse, Lever and Taleo is exact.
- **R9.** Confirmed (A3, A4): repeating a term adds nothing for AI scorers. Only SAP search counts frequency.
- **R3.** Confirmed (A6): software computes years from dates, so clear dates on every role matter more than a count in the summary.
- **R11.** Gains its first outside support (A5): products use skills taxonomies and related-skill links, but none documents inferring one named product from another. The pair keeps the exact term on the page.
- **R15.** Moves from career-centre advice to parser makers' own docs (A7).
- **R21.** The Wilson and Caliskan gender figures need the August 2026 errata (A8).
