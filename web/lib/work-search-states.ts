export type StateRule = {
  name: string
  week: string
  more?: string
  asks: string | null
  other?: string
  lines?: string
  keep: string
  note?: string
  links: [string, string][]
}

const ID = 'Claimant ID'
const SSN = 'Social Security number'
const LAST4 = 'Last 4 digits of Social Security number'
const SIGN = 'Signature|Date signed'

// Sources for every entry were read on December 30, 2026 for https://github.com/TheLinc/cover-me/issues/542
export const STATES: StateRule[] = [
  {
    name: 'Alabama', week: '3 employer contacts', more: 'Don’t list the same employer again unless they have since told you they are hiring.', asks: null,
    keep: 'Report them when you certify each week.',
    note: 'Alabama lists the details only inside its online claim, so we could not read them. Our log shows the details most states ask for.',
    links: [['State rule', 'https://admincode.alaleg.gov/administrative-code/480-4-3-.15']],
  },
  {
    name: 'Alaska', week: '2 activities', more: '1 if you live more than 55 road miles from the nearest job center in rural Alaska.',
    asks: 'method contact',
    keep: 'Report when you file, and keep your log.',
    links: [['Work search page', 'https://labor.alaska.gov/unemployment/work_search.htm'], ['State rule', 'https://www.akleg.gov/basis/aac.asp#8.85.352'], ['Log form (PDF)', 'https://labor.alaska.gov/unemployment/documents/work_search_log.pdf']],
  },
  {
    name: 'Arizona', week: '4 activities, on 4 different days',
    asks: 'method address web phone|email person job result confirmation proof?', other: 'address|web method', lines: `${SSN}|${SIGN}`,
    keep: 'Enter them when you file each week. Keep your log and proof until 2 years after your claim begins.',
    note: 'Arizona’s paper log form says you can use plain paper instead.',
    links: [['Work search page', 'https://des.az.gov/services/employment/unemployment-individual/work-search-and-eligibility-ui-benefits'], ['What to write down (PDF)', 'https://des.az.gov/sites/default/files/dl/UIB-1266A.pdf'], ['Log form UB-101-A', 'https://des.az.gov/digital-library/work-search-log-english-spanish']],
  },
  {
    name: 'Arkansas', week: '5 activities',
    asks: 'address phone|web method job result proof?', lines: `${SSN}|Signature`,
    keep: 'Report when you certify each week, and keep your own log.',
    links: [['Handbook (PDF)', 'https://reemployment.arkansas.gov/wp-content/uploads/2026/12/UI-Handbook-2026-Restyled-2.pdf'], ['Weekly claim form (PDF)', 'https://dws.arkansas.gov/wp-content/uploads/ESD-ARK-502RB-wWork-Search-1.pdf']],
  },
  {
    name: 'California', week: 'At least 1 activity', more: 'The state mails you a notice with the rules for your claim, and it may add specific requirements.',
    asks: 'address person job result',
    keep: 'You don’t send in your record each week, but keep it ready to show if the state asks. The state doesn’t say how long to keep it.',
    note: 'These details come from the table on California’s paper claim form. If the state marked an X in the box under question 3 on that form, you must fill in the table. If you claim online, the state’s Work Search Record screen is optional.',
    links: [['Work search page', 'https://edd.ca.gov/en/unemployment/return-to-work/'], ['Claim guide DE 1275B (PDF)', 'https://edd.ca.gov/siteassets/files/pdf_pub_ctr/de1275b.pdf'], ['Claim form DE 4581CTO (PDF)', 'https://edd.ca.gov/siteassets/files/pdf_pub_ctr/de4581cto.pdf']],
  },
  {
    name: 'Colorado', week: 'No set number', more: 'The state’s page suggests 3 to 5 in one place and at least 5 in another.',
    asks: 'address phone email web person|confirmation method job proof?',
    keep: 'Report when you request payment. Keep proof for 2 years.',
    links: [['Work search page', 'https://cdle.colorado.gov/ui/claimants/weekly-payment-requests/work-search-requirements'], ['Log form (PDF)', 'https://cdle.colorado.gov/sites/cdle/files/WorkSearchLog_1.pdf']],
  },
  {
    name: 'Connecticut', week: '3 activities', more: 'At least 1 must be an employer contact.',
    asks: 'address|web phone email? method person|jobId job result proof?', other: 'address|web person',
    keep: 'Report with your weekly claim. Keep records for 3 years.',
    links: [['Work search questions', 'https://portal.ct.gov/dol/unemployment-benefits/work-search/work-search-faqs'], ['Record form (PDF)', 'https://portal.ct.gov/-/media/DOLUI/Work-Search-Record-UI-230.pdf']],
  },
  {
    name: 'Delaware', week: 'At least 1 new contact',
    asks: 'address phone email web method person job result applied confirmation proof?',
    keep: 'Report when you claim, and keep your log.',
    links: [['Work search questions', 'https://labor.delaware.gov/divisions/unemployment-insurance/unemployment-benefits-faqs/works-search-frequently-asked-questions/'], ['Handbook with log (PDF)', 'https://laborfiles.delaware.gov/main/dui/handbook/UI%20Claimant%20Handbook.pdf']],
  },
  {
    name: 'District of Columbia', week: '2 contacts',
    asks: 'address phone email? fax? web method person job jobId result confirmation', lines: LAST4,
    keep: 'Have the details ready when you claim each week, and keep your log. The District can ask for it during or after your benefit year.',
    links: [['Work search page', 'https://unemployment.dc.gov/page/work-search-requirements-0'], ['Questions and log (PDF)', 'https://does.dc.gov/sites/default/files/dc/sites/does/publication/attachments/Work%20Search%20Requirement%20FAQ%20Revised%2010.15.19%20Correct%20%20%281%29.pdf']],
  },
  {
    name: 'Florida', week: '5 work search contacts', more: 'Or 3 in counties with 75,000 people or fewer. A meeting at a CareerSource Florida center can count instead.',
    asks: 'method address phone web|email job result',
    keep: 'Report every two weeks, when you request benefits.',
    links: [
      ['After you apply', 'https://www.floridajobs.org/workforce-resources/reemployment-assistance/claimants/after-applying-for-benefits'],
      ['Questions and answers', 'https://floridajobs.org/workforce-resources/reemployment-assistance/claimants/claimant-faq'],
    ],
  },
  {
    name: 'Georgia', week: 'At least 3 new activities', more: 'Do them on at least 3 different days.',
    asks: 'method contactKind address|web phone person email? job jobId|web result learned? proof',
    keep: 'Report every week on the state’s website, or fax its form DOL-2798. Keep a copy.',
    note: 'Georgia accepts no other form, so don’t send in our printout. Use it to fill in the state’s website or form.',
    links: [['Work search page', 'https://dol.georgia.gov/learn-about-work-search-requirements'], ['Handbook (PDF)', 'https://dol.georgia.gov/document/unemployment-benefits/ui-claimant-handbook/download'], ['Record form (PDF)', 'https://dol.georgia.gov/document/unemployment-benefits/ui-weekly-work-search-record-dol-2798/download']],
  },
  {
    name: 'Hawaii', week: '3 work search activities',
    asks: 'address phone email? web jobId method job result', other: 'address method result', lines: SSN,
    keep: 'Keep your record, and send it when your claims office asks.',
    links: [['Questions and answers', 'https://labor.hawaii.gov/ui/faq/'], ['Record form (PDF)', 'https://labor.hawaii.gov/ui/files/2024/07/UC-253-Record-of-Work-Search-Activities.pdf.pdf']],
  },
  {
    name: 'Idaho', week: 'At least 5 actions',
    asks: 'method address email|web person phone job jobId|confirmation nextStep proof?', other: 'method address|web nextStep',
    keep: 'Report when you certify. Keep your log, and don’t send it in.',
    note: 'If you can’t get a phone number, Idaho asks you to write the reason in the phone box.',
    links: [['Requirements', 'https://www.labor.idaho.gov/unemployment-benefits/work-search-requirements/'], ['Log form (PDF)', 'https://www.labor.idaho.gov/wp-content/uploads/2026/09/Work-search-log.pdf']],
  },
  {
    name: 'Illinois', week: 'No set number', more: 'You must be actively looking and register on IllinoisJobLink.com.',
    asks: 'address person? method job pay hours result', lines: `${ID} or ${SSN}`,
    keep: 'Keep your record for 53 weeks, or until any appeal is settled, and send it if the state asks.',
    links: [['State rule', 'https://www.ilga.gov/commission/jcar/admincode/056/056027200B01150R.html'], ['Record form (PDF)', 'https://ides.illinois.gov/content/dam/soi/en/web/ides/ides_forms_and_publications/ADJ034F.pdf']],
  },
  {
    name: 'Indiana', week: '2 activities',
    asks: 'address|phone|email|web person? job jobId? method result proof', other: 'address|phone|email|web method result proof', lines: 'Email',
    keep: 'Keep your record for 6 months, and send it if the state asks.',
    links: [['State rule (PDF)', 'https://www.in.gov/dwd/files/646_IAC_5-9-3.1_3.2_Final.pdf'], ['Log form (PDF)', 'https://www.in.gov/dwd/files/Work-Search-Activity-Log.pdf']],
  },
  {
    name: 'Iowa', week: '4 activities', more: 'At least 3 must be job applications.',
    asks: 'address method person phone|email web job occupation interest applied result proof?', other: 'person',
    keep: 'Enter them in IowaWORKS with each weekly claim.',
    note: 'If you don’t have a contact’s name, Iowa’s form says to enter “Unknown.” If you don’t have a phone number, enter 999-999-9999.',
    links: [['Activity page', 'https://workforce.iowa.gov/unemployment/reemployment/how-do-i-reemployment-activities']],
  },
  {
    name: 'Kansas', week: '3 activities', more: 'At least 1 must be a job application or resume.',
    asks: 'address job method contact phone? person proof?', lines: `${ID}|${SSN}`,
    keep: 'Report when you certify each week, and keep proof.',
    note: 'Kansas took its unemployment system offline on December 8, 2026. While it is down, file on the state’s alternative page. You still have to do your activities and keep records.',
    links: [['Alternative weekly certification', 'https://www.dol.ks.gov/unemployment/file-weekly-certification'], ['Activity guide (PDF)', 'https://www.dol.ks.gov/home/showpublisheddocument/1473/639192722724130000']],
  },
  {
    name: 'Kentucky', week: '5 activities', more: 'At least 3 must be applications or interviews.',
    asks: 'address person method phone|email|fax|web job result proof', other: 'address|web person proof',
    keep: 'Report every two weeks. Keep proof until 2 years after the day you filed. That is a year after your claim expires.',
    links: [['Claimant guide (PDF)', 'https://kcc.ky.gov/career/Documents/PAM400.pdf']],
  },
  {
    name: 'Louisiana', week: '5 activities', more: 'Or 3 if you first filed before January 4, 2026.', asks: null,
    keep: 'Report each week when you file, and keep a detailed record.',
    note: 'Louisiana’s page asks for a “detailed record” but doesn’t list the details. Our log shows the ones most states ask for.',
    links: [['Questions and answers', 'https://www.laworks.net/faqs/faq_ui_claimantbenefits.asp'], ['Benefit rights booklet (PDF)', 'https://www.laworks.net/Downloads/UI/UIBenefitRightsInformation.pdf']],
  },
  {
    name: 'Maine', week: '1 activity',
    asks: 'address phone contact method person job result', other: 'address|web proof',
    keep: 'Report with your weekly claim. Keep records for a year after you are paid.',
    note: 'How you made contact and the result come from a 2017 picture of Maine’s online form, which may have changed. If you go to a state job fair or workshop, keep the certificate.',
    links: [['Work search page', 'https://www.maine.gov/unemployment/faq/worksearch/'], ['State rule (Word file)', 'https://www.maine.gov/sos/sites/maine.gov.sos/files/content/assets/172c010.docx']],
  },
  {
    name: 'Maryland', week: '3 activities', more: 'At least 1 must be a direct job contact.',
    asks: 'address method person phone|email job occupation interest proof?', other: '',
    keep: 'Enter them in the Maryland Workforce Exchange each week, and keep proof.',
    links: [['Job search page', 'https://labor.maryland.gov/unemployment-insurance/claimants/job-search.shtml']],
  },
  {
    name: 'Massachusetts', week: 'At least 3 activities',
    asks: 'job pay address person|jobId email|web|phone result proof?', other: '', lines: ID,
    keep: 'Report with your weekly claim, and keep a written record.',
    links: [['Unemployment questions', 'https://www.mass.gov/info-details/faqs-about-unemployment-insurance-for-workers'], ['Log form (PDF)', 'https://www.mass.gov/doc/work-search-log-0/download']],
  },
  {
    name: 'Michigan', week: 'At least 3 different activities', more: 'Up from 1 since July 19, 2026. Asking an employer if they have openings doesn’t count, unless you must find work through a union hall. Applying for the same job again within 4 weeks doesn’t count either.',
    asks: 'method address|web contact job|jobId result proof?', other: 'method address|web result', lines: ID,
    keep: 'Report when you certify. Keep a copy and proof for 2 years.',
    links: [['Work search requirement', 'https://www.michigan.gov/en/leo/bureaus-agencies/uia/UIA-Resources-for-Claimants/Finding-Employment-Work-Search/work-search-requirement'], ['2026 change', 'https://www.michigan.gov/leo/bureaus-agencies/uia/law-changes'], ['Work search questions', 'https://www.michigan.gov/leo/bureaus-agencies/uia/frequently-asked-questions/for-employees/work-search'], ['Weekly form (PDF)', 'https://www.michigan.gov/leo/-/media/Project/Websites/leo/Documents/UIA/Claimant-Forms/UIA-1785-Weekly-Paper-Cert.pdf']],
  },
  {
    name: 'Minnesota', week: 'No set number found',
    asks: 'address phone|fax person job method result', other: '',
    keep: 'Keep your record. The state can ask for it any time in your benefit year or an extension.',
    links: [['Record form (PDF)', 'https://www.uimn.org/assets/work-search-record_tcm1068-192634.pdf']],
  },
  {
    name: 'Mississippi', week: '3 employer contacts', more: 'At least 1 must be an application. You can’t report the same employer again for 3 weeks, unless you are moving through its hiring steps.',
    asks: 'method address phone contact person job? result', lines: SSN,
    keep: 'Report when you certify each week, and keep a written list.',
    note: 'Mississippi’s site was offline when we checked. This comes from saved copies of its page and form from 2025. For an online application, note the site you used, such as Indeed.',
    links: [['Current news from the state', 'https://www.mdes.ms.gov/important-update'], ['Work search page (saved copy)', 'https://web.archive.org/web/20251128213534/https://mdes.ms.gov/unemployment-claims/benefit-information/worksearch-requirements/'], ['Record form (saved copy, PDF)', 'https://web.archive.org/web/20250212020753/https://mdes.ms.gov/media/7473/Work_Search_Record.pdf']],
  },
  {
    name: 'Missouri', week: '3 activities',
    asks: 'address|phone|web|email method? person job result', other: '',
    keep: 'Enter them in UInteract each week.',
    note: 'Missouri’s page doesn’t list the details. These come from a 2019 picture of its online form, which may have changed.',
    links: [['Work search page', 'https://labor.mo.gov/faqs/knowledge-base/do-i-need-search-work'], ['Picture of the form (PDF)', 'https://jobs.mo.gov/sites/g/files/zuston471/files/media/pdf/2022/10/claimant_point_of_view_screenshots_10-2019.pdf#page=19']],
  },
  {
    name: 'Montana', week: '1 job application', more: 'A resume sent to an employer counts. Don’t use the same employer two weeks in a row unless they ask you to.',
    asks: 'address phone contact person job method result confirmation',
    keep: 'Report when you request payment. Keep records for 3 years.',
    links: [['Work search page', 'https://uid.dli.mt.gov/claimants/work-search-requirements'], ['Record form (PDF)', 'https://uid.dli.mt.gov/_docs/forms/work-search-record.pdf']],
  },
  {
    name: 'Nebraska', week: '5 activities', more: 'At least 2 must be applications.',
    asks: 'address method person? phone? email? web job occupation interest result interviewAt? startDate? proof?',
    keep: 'Enter them in NEworks before or while you file your weekly claim.',
    note: 'Some of these come from a 2019 picture of Nebraska’s online form, which may have changed. If you apply online, keep proof of the date and the job, because the state asks for it.',
    links: [['Activity list (PDF)', 'https://dol.nebraska.gov/webdocs/getfile/ca6cca60-c52c-4a87-9cd3-f1c91ebf0ab3'], ['Claim steps with the form (PDF)', 'https://dol.nebraska.gov/webdocs/getfile/d9c15f48-1d09-4f82-9839-1ceaaa388159']],
  },
  {
    name: 'Nevada', week: '3 applications to different employers', more: 'Or other activities the state approves.',
    asks: 'address phone|web person job method result', other: 'address|web result', lines: ID,
    keep: 'Report when you certify each week, and keep your record.',
    note: 'A 2021 state page also asks about any job you were offered or turned down. Write that in the notes.',
    links: [['2021 questions and answers (PDF)', 'https://detr.nv.gov/content/media/RESEA_FAQ_ENG_SPA_FIN_330.pdf'], ['Handbook (PDF)', 'https://detr.nv.gov/content/media/DETR_250032_001_Claimant_Handbook_EN_v3_8_2026.pdf'], ['Record form (PDF)', 'https://detr.nv.gov/Content/Media/NUCS_4482_Work_Search_Record_English.pdf']],
  },
  {
    name: 'New Hampshire', week: 'No set number', more: 'Your local office may give you one.',
    asks: 'method address phone person? fax? email? web job jobId? result interviewAt? startDate?', lines: `${SSN}|${SIGN}`,
    keep: 'Report with your weekly claim. Bring your log if your local office calls you in.',
    links: [['Work search duties (PDF)', 'https://mm.nh.gov/files/uploads/nhes/documents/nhes0188.pdf'], ['Work search booklet (PDF)', 'https://mm.nh.gov/files/uploads/nhes/documents/nhes0376-mrp-booklet.pdf'], ['Log form (PDF)', 'https://mm.nh.gov/files/uploads/nhes/documents/nhes0162.pdf']],
  },
  {
    name: 'New Jersey', week: 'At least 1 different employer', more: 'You must also do all that is reasonable to find work.',
    asks: 'address phone method person web job applied? result proof?',
    keep: 'Keep your record. The state can ask for it at any time during your claim.',
    note: 'If you apply online, New Jersey says to print a copy of the contact and any reply.',
    links: [['Work search page', 'https://www.nj.gov/labor/myunemployment/before/about/howtoapply/worksearch.shtml'], ['Record form (PDF)', 'https://www.nj.gov/labor/myunemployment/assets/forms/work_search_record.pdf']],
  },
  {
    name: 'New Mexico', week: 'At least 2 different contacts',
    asks: 'address phone|web|email|fax method person|web job jobId? applied result proof?', lines: SSN,
    keep: 'Report when you certify, and keep your log. State papers say 5 to 8 years, so keep it for 8.',
    links: [['Verification form (PDF)', 'https://www.dws.nm.gov/portals/0/dm/ui/worksearchform.pdf'], ['Work search page', 'https://www.dws.nm.gov/Work-Search-Requirement-Information'], ['Log form (PDF)', 'https://www.dws.nm.gov/Portals/0/DM/UI/Regular_Work_Search_Log_Fillable_05112015.pdf']],
  },
  {
    name: 'New York', week: 'At least 3 activities', more: 'Part-time work counts as one.',
    asks: 'job address web? person? method result proof?', other: 'method address|web', lines: ID,
    keep: 'Report when you claim. Keep your record for a year from the start of your claim. The week runs Monday to Sunday.',
    note: 'If you applied online and can’t find an address, New York accepts the employer’s name alone.',
    links: [['Work search page', 'https://dol.ny.gov/services/ui/wsr'], ['Weekly claim page', 'https://dol.ny.gov/services/ui/pfg/certify'], ['State rule', 'https://dol.ny.gov/4734-work-search'], ['Record form WS5 (PDF)', 'https://forms.labor.ny.gov/DEWS/WS5.pdf']],
  },
  {
    name: 'North Carolina', week: 'At least 3 job contacts', more: 'One can be a reemployment activity, such as a workshop.',
    asks: 'method contact', other: 'method contact', lines: `${ID}|${SIGN}`,
    keep: 'Enter them online before you claim the week. State papers say to keep records 2 to 5 years, so keep them for 5.',
    note: 'For an online contact, North Carolina wants the employer’s main web address, not a link to the job post.',
    links: [['Work search page', 'https://www.des.nc.gov/worksearch'], ['Correction form (PDF)', 'https://www.des.nc.gov/work-search-correction-form/open']],
  },
  {
    name: 'North Dakota', week: 'The number the state gives you',
    asks: 'address phone web method person job|jobId applied', lines: SSN,
    keep: 'Keep your record, and give it to Job Service if they ask.',
    note: 'Interviews and follow-ups don’t count in North Dakota. Signing up with a recruiter counts only if you apply for a specific job. A phone call counts only if the employer asks people to call or you leave your contact information.',
    links: [['Claimant guide (PDF)', 'https://www.jobsnd.com/sites/default/files/documents/jsnd-documents/UI/uiclaimantguidejsnd4003_0824%202026%20%283%29.pdf'], ['Record form (PDF)', 'https://www.jobsnd.com/sites/default/files/documents/jsnd-documents/uijobcontactsrecordsfn58789.pdf']],
  },
  {
    name: 'Ohio', week: '2 activities',
    asks: 'address person? method job result', other: 'address method result',
    keep: 'Report on each weekly claim. Keep records for 18 months.',
    note: 'Asking an employer whether they are hiring does not count in Ohio.',
    links: [['Requirements', 'https://ohiomeansjobs.ohio.gov/job-seekers/learn-about-benefits/unemployment-claimants/unemployment-requirements'], ['State policy (PDF)', 'https://dam.assets.ohio.gov/image/upload/jfs.ohio.gov/EBS/Programs%20Rules%20and%20Resources/OUIO/Active_Work_Search_And_Reemployment_Activities.pdf'], ['Log form', 'https://sf.ebs.jfs.ohio.gov/forms/s/?formNumber=JFS20130']],
  },
  {
    name: 'Oklahoma', week: 'At least 2 work search efforts',
    asks: 'address phone email? web person job jobId method result', lines: `${ID}|DUA or TAA number, if you have one`,
    keep: 'Keep records for 2 years, even after you find work.',
    note: 'Asking an employer whether they are hiring does not count in Oklahoma.',
    links: [['Unemployment page', 'https://oklahoma.gov/oesc/individuals/unemployment.html'], ['Work search form (PDF)', 'https://oklahoma.gov/content/dam/ok/en/oesc/documents/forms/OES-622.pdf']],
  },
  {
    name: 'Oregon', week: '5 activities', more: 'At least 2 must be direct contact with an employer.',
    asks: 'address|jobId phone|jobId person job method result', other: '',
    keep: 'Report on every weekly claim, and keep a record.',
    links: [['Handbook (PDF)', 'https://unemployment.oregon.gov/uploads/docs/UIPUB350-EN.pdf'], ['Record form (PDF)', 'https://unemployment.oregon.gov/uploads/docs/FORM2554-EN.pdf']],
  },
  {
    name: 'Pennsylvania', week: '3 activities', more: 'At least 2 must be job applications. This starts in the third week of your benefit year. If you work part time and get a reduced payment, you need only 1 application that week.',
    asks: 'person phone|email method job? result proof?', other: 'address person phone|email', lines: `${LAST4}|${SIGN}`,
    keep: 'Keep your record for 2 years. Send it only if the state asks.',
    note: 'You can use your own record in Pennsylvania if it has the same details as form UC-304. If you worked part time or were excused that week, use the state’s form, which has boxes for that.',
    links: [['Eligibility page', 'https://www.pa.gov/agencies/dli/resources/for-claimants-workers/benefits-information/benefit-guide/eligibility-information'], ['Record form UC-304 (PDF)', 'https://www.pa.gov/content/dam/copapwp-pagov/en/dli/documents/uc/uc-forms/uc-304.pdf']],
  },
  {
    name: 'Rhode Island', week: '3 activities', more: 'At least 1 must be an application for a full-time job.',
    asks: 'job pay address person! phone result', other: 'address person phone result job? pay? hours?', lines: `${LAST4}|Previous job|Previous pay|Minimum pay you will accept|Jobs you are looking for now`,
    keep: 'Keep your log for at least a year.',
    note: 'Rhode Island wants the name and phone number of someone who can confirm each activity. If you worked part time, choose “Something else” and add the job, pay and hours.',
    links: [['Benefit rights guide (PDF)', 'https://dlt.ri.gov/sites/g/files/xkgbur571/files/2025-11/FINAL%20UI%20Benefit%20Rights%20-%20Nov.%202025.pdf'], ['Log form (PDF)', 'https://dlt.ri.gov/sites/g/files/xkgbur571/files/2025-09/Work%20Search%20Log%20.pdf']],
  },
  {
    name: 'South Carolina', week: '2 job searches in SC Works Online Services', asks: null,
    keep: 'The state’s site records your searches for you.',
    note: 'A log like ours does not count in South Carolina. You must do your searches while signed in to SC Works Online Services. You can still use ours for your own notes.',
    links: [['Search for work page', 'https://dew.sc.gov/individuals/search-work']],
  },
  {
    name: 'South Dakota', week: 'At least 2 activities', more: 'Make your job contacts at different businesses.',
    asks: 'address phone email? web person job method',
    keep: 'Report when you request payment. Keep your record even after your claim ends.',
    note: 'Phone calls do not count as job contacts in South Dakota.',
    links: [['Record keeping page', 'https://dlr.sd.gov/ra/overpayments/reporting.aspx'], ['Work search page', 'https://dlr.sd.gov/ra/individuals/work_search_requirements.aspx'], ['Tracking sheet (PDF)', 'https://dlr.sd.gov/workforce_services/wioa/wioa_manual/workforce_form66_jobsearch.pdf']],
  },
  {
    name: 'Tennessee', week: '4 activities',
    asks: 'job method address? phone? email? web? person?',
    keep: 'Report when you certify each week.',
    note: 'Tennessee’s pages don’t list the details. These come from the state’s own video of its online claim, which may have changed.',
    links: [['State video of the claim', 'https://www.youtube.com/watch?v=NsAzqUbzVCk'], ['Eligibility page', 'https://www.tn.gov/workforce/unemployment/apply-for-benefits-redirect-2/do-i-qualify.html']],
  },
  {
    name: 'Texas', week: '5 in most counties', more: 'The state sets the number by county. It is 5 in 164 of the 254 counties, and 1 to 4 in the rest. Your letter from the state gives yours.',
    asks: 'job address|email|web phone person method email? fax? result startDate?', other: 'job address|email|web method result', lines: `${SSN}|Number of required searches`,
    keep: 'Keep your log for 2 years. Send in a copy only if the state asks.',
    note: 'You can use your own log in Texas if it has the same details as the state’s form. Texas took its online claims system down in December 2026. While it is down, the state says you can request a payment by phone at 800-558-8321.',
    links: [['Work search page', 'https://www.twc.texas.gov/work-search'], ['Number by county', 'https://www.twc.texas.gov/programs/unemployment-benefits/required-number-work-search-activities-county'], ['Log form (PDF)', 'https://www.twc.texas.gov/sites/default/files/ui/docs/work-search-log-twc.pdf']],
  },
  {
    name: 'Utah', week: 'At least 4 new employer contacts', more: 'They must be for full-time work.',
    asks: 'address|phone|email|web|person web job jobId method result',
    keep: 'Report with your weekly claim. Keep your records and email confirmations.',
    links: [['Claimant guide with record (PDF)', 'https://jobs.utah.gov/ui/jobseeker/claimantguide.pdf']],
  },
  {
    name: 'Vermont', week: '3 job contacts',
    asks: 'address phone email? person method job result shifts?', lines: `${LAST4}|Signature`,
    keep: 'Report with your weekly claim, and keep your list and confirmation emails.',
    note: 'Phone calls do not count as job contacts in Vermont. Neither does applying for the same job again within 5 weeks.',
    links: [['Handbook (PDF)', 'https://labor.vermont.gov/sites/labor/files/documents/Unemployment%20Insurance%20Claimant%20Handbook.pdf'], ['Report form (PDF)', 'https://labor.vermont.gov/sites/labor/files/doc_library/Work%20Search%20Tracking%20Sheet_fillable.pdf']],
  },
  {
    name: 'Virginia', week: 'At least 2 different employers',
    asks: 'address phone fax? email|web person job result',
    keep: 'Report with your weekly claim. Keep your records for one year. If you file by phone, you also send written details every 4 weeks on the form the state gives you.',
    note: 'Virginia’s sample log has no separate boxes for the address, fax number, and email or web address, but its written rule asks for them. Our log follows the written rule.',
    links: [['Work search requirements', 'https://www.vec.virginia.gov/unemployed/benefits-information'], ['Eligibility page', 'https://www.vec.virginia.gov/benefits-eligibility'], ['Sample log (Excel)', 'https://www.vec.virginia.gov/sites/default/files/Sample-Work-Search-Log.xlsx']],
  },
  {
    name: 'Washington', week: '3 activities',
    asks: 'job|jobId method address web|email phone', other: 'address|web proof', lines: `${ID} or ${SSN}`,
    keep: 'Keep your log at least 30 days after your benefit year or your last extension payment, whichever is later. The state may deny benefits if your log is missing or not complete.',
    note: 'You can use your own log in Washington if it has everything the state’s log asks for.',
    links: [['Requirements', 'https://esd.wa.gov/get-financial-help/unemployment-benefits/weekly-unemployment-claims/job-search-requirements'], ['Job search log (PDF)', 'https://esd.wa.gov/media/pdf/1045/esd-job-search-log-251110-accessiblepdf']],
  },
  {
    name: 'West Virginia', week: '4 activities',
    asks: 'method person address phone email? web proof time? job? jobId? pay? result?', other: 'address|web proof', lines: ID,
    keep: 'Keep dated proof of each activity for your benefit year plus 6 months, and send it when the state asks.',
    links: [['Unemployment basics', 'https://workforcewv.org/unemployment-insurance-benefits/unemployment-resources/unemployment-basics/'], ['Handbook with log (PDF)', 'https://workforcewv.org/wp-content/uploads/2026/04/WorkForce-West-Virginia-Claimant-Handbook-Rev.-03.26.pdf']],
  },
  {
    name: 'Wisconsin', week: '4 actions',
    asks: 'job person method address|phone|email|web|fax result proof?', lines: SSN,
    keep: 'Report with your weekly claim. Keep proof for one year.',
    note: 'For an interview or an in-person application, also write the employer’s phone number and the name and title of the person you met.',
    links: [['Work search page', 'https://dwd.wisconsin.gov/ui/claimant/handbook/maintaining'], ['Log form (Word file)', 'https://dwd.wisconsin.gov/sites/default/files/2026-01/ucb-12-e.doc']],
  },
  {
    name: 'Wyoming', week: 'At least 2 activities', more: 'The state’s questions page says to contact at least 2 employers each week, so use different ones.',
    asks: 'address|web phone method person job jobId applied result',
    keep: 'Keep your record. The state may ask for it.',
    links: [['Questions and answers', 'https://dws.wyo.gov/dws-division/unemployment-insurance/claimants/faq2/'], ['Log form', 'https://drive.google.com/file/d/1SdvY7bQjVWKO0MpjWbZHAPmxFt3fkeB-/view']],
  },
]
