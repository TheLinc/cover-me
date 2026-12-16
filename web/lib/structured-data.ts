import { CHROME_STORE_URL } from '@/lib/utils'
import { PLAN_LIMITS as L } from '@/lib/limits'

export const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.cover-me.dev'

// Must match the Chrome Web Store listing; update when reviews change. (#269)
export const STORE_RATING = { value: 5, count: 5 }

export const AUTHOR = {
  '@type': 'Person',
  name: 'Lincoln Laylor',
  url: `${BASE}/about`,
  sameAs: ['https://www.linkedin.com/in/lincolnlaylor/', 'https://github.com/TheLinc'],
}

export const SOCIAL = {
  youtube: 'https://www.youtube.com/@cover-me-dev',
  tiktok: 'https://www.tiktok.com/@cover.me.resume',
  instagram: 'https://www.instagram.com/cover.me.resume/',
}

export const ORG_ID = `${BASE}/#organization`

export const CHROME_EXTENSION_PAGE_UPDATED = '2026-12-07'

const SITE_DESCRIPTION = 'Cover Me is a Chrome extension that tailors your resume and writes a cover letter for the job posting you have open, with an ATS match score and answers to application questions. It reads postings on LinkedIn, Indeed, Greenhouse, Lever, Workday, Ashby, BambooHR, Workable, Loxo, Rippling, Terminal and AppOne, and has a free plan to start.'

export const jsonLdOrg = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': ORG_ID,
  name: 'Cover Me',
  url: BASE,
  logo: `${BASE}/logo.png`,
  sameAs: [
    ...Object.values(SOCIAL),
    'https://github.com/TheLinc/cover-me',
    'https://github.com/TheLinc',
    'https://www.linkedin.com/in/lincolnlaylor/',
    CHROME_STORE_URL,
    'https://alternativeto.net/software/cover-me/about/',
    'https://toolradar.com/tools/cover-me',
    'https://www.opensourcealternatives.to/item/cover-me',
    'https://www.libhunt.com/r/cover-me',
    'https://www.saashub.com/cover-me-dev',
    'https://www.rankmyai.com/tools/7d6bc99e-7a27-420c-bc04-03329ea46349/cover-me',
    'https://peerlist.io/plainstackops/project/cover-me',
    'https://saasearch.io/product/cover-me',
  ],
  founder: AUTHOR,
  contactPoint: {
    '@type': 'ContactPoint',
    email: 'support@cover-me.dev',
    contactType: 'customer support',
  },
}

export const jsonLdWebSite = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'Cover Me',
  url: BASE,
  description: SITE_DESCRIPTION,
  publisher: { '@id': ORG_ID },
}

export const OG_IMAGE = { url: `${BASE}/opengraph-image`, width: 1200, height: 630, alt: 'Cover Me: tailor your resume to any job posting' }

// `version` is left out when GitHub can't be read, rather than naming a stale one. (#154)
export const jsonLdApp = (version: string | null) => ({
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Cover Me',
  applicationCategory: 'BusinessApplication',
  applicationSubCategory: 'Browser Extension',
  operatingSystem: 'Windows, macOS, Linux, ChromeOS',
  ...(version ? { softwareVersion: version } : {}),
  description: `${SITE_DESCRIPTION} A check removes skills your original resume doesn't support.`,
  url: BASE,
  installUrl: CHROME_STORE_URL,
  downloadUrl: CHROME_STORE_URL,
  screenshot: `${BASE}/opengraph-image`,
  author: AUTHOR,
  publisher: { '@id': ORG_ID },
  aggregateRating: {
    '@type': 'AggregateRating',
    ratingValue: STORE_RATING.value,
    ratingCount: STORE_RATING.count,
    bestRating: 5,
    worstRating: 1,
  },
  offers: [
    {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
      name: 'Free',
      description: `${L.free_starter} AI generations to start, then ${L.free_weekly} a week, letters and resumes, plus ${L.answer_starter} answers to application questions to start, then ${L.answer_weekly} a week, counted apart. Unlimited with your own API key.`,
    },
    {
      '@type': 'Offer',
      price: '15',
      priceCurrency: 'USD',
      name: 'Pro',
      description: `Up to ${L.pro_daily} letters or tailored resumes and up to ${L.answer_pro_daily} answers to application questions a day, counted apart, every letter and tailored resume saved to your account, $15/month or $35 every 3 months.`,
      eligibleQuantity: {
        '@type': 'QuantitativeValue',
        unitText: 'month',
      },
    },
  ],
  featureList: [
    'AI cover letter generation from job posting',
    'AI resume tailoring with ATS keyword matching',
    'ATS match score and gap analysis',
    'Reads the job posting when you click',
    'Works on LinkedIn, Indeed, Greenhouse, Lever, Workday, Ashby, BambooHR, Workable, Loxo, Rippling, Terminal, AppOne',
    'Cover letter and tailored resume download as PDF, the resume also as Word; a Word upload keeps its own design in the Word download (beta)',
    "Removes skills and claims the original resume doesn't support",
    'Writes answers to the written questions on job applications, from a right-click on the question box',
    'Free and unlimited with your own OpenAI or Claude API key, no account needed',
    'Open source under the MIT license',
  ],
  isAccessibleForFree: true,
  license: 'https://opensource.org/licenses/MIT',
})

export const jsonLdHowTo = {
  '@context': 'https://schema.org',
  '@type': 'HowTo',
  name: 'How to generate a cover letter with Cover Me',
  description: 'Generate a tailored cover letter and resume for a job posting with the Cover Me Chrome extension.',
  totalTime: 'PT1M',
  step: [
    {
      '@type': 'HowToStep',
      name: 'Install and configure',
      text: 'Install Cover Me from the Chrome Web Store. Upload your resume as a PDF, DOCX or TXT file, and the text is pulled out on your device. Add your own Claude or OpenAI key for unlimited free use with no account, or sign up for a free account with 10 generations to start.',
      position: 1,
    },
    {
      '@type': 'HowToStep',
      name: 'Open a job posting',
      text: 'Open any job on LinkedIn, Indeed, Greenhouse, Lever, Workday, Ashby, BambooHR, Workable, Loxo, Rippling, Terminal or AppOne, click the Cover Me icon and choose Generate. Cover Me reads the posting when you click. If it can\'t read it, paste the description.',
      position: 2,
    },
    {
      '@type': 'HowToStep',
      name: 'Generate, edit, and apply',
      text: 'Cover Me matches the job requirements to your experience and writes the letter. Edit it in place, copy it, or export it as a PDF.',
      position: 3,
    },
  ],
}

export const jsonLdSpeakable = {
  '@context': 'https://schema.org',
  '@type': 'WebPage',
  speakable: {
    '@type': 'SpeakableSpecification',
    cssSelector: ['h1', 'h2', 'h3'],
  },
  url: BASE,
}

export const scriptJson = (data: object) => JSON.stringify(data).replace(/</g, '\\u003c')
