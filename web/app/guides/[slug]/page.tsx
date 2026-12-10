import type { Metadata } from 'next'
import { GuideArticle } from '@/components/site/GuideArticle'
import { MARKDOWN_GUIDES, getMarkdownGuide } from '@/lib/markdown-guides'

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.cover-me.dev'

type Props = { params: Promise<{ slug: string }> }

export const dynamicParams = false

export function generateStaticParams() {
  return MARKDOWN_GUIDES.map((g) => ({ slug: g.guide.slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { guide } = getMarkdownGuide((await params).slug)
  const url = `${BASE}/guides/${guide.slug}`
  const image = `${BASE}${guide.image}`
  return {
    title: guide.title,
    description: guide.description,
    alternates: { canonical: url },
    openGraph: {
      title: `${guide.title} | Cover Me`,
      description: guide.description,
      url,
      siteName: 'Cover Me',
      type: 'article',
      images: [{ url: image, alt: guide.imageAlt }],
    },
    twitter: { card: 'summary_large_image', title: `${guide.title} | Cover Me`, description: guide.description, images: [image] },
  }
}

const Html = ({ html }: { html: string }) => <div className="guide-md" dangerouslySetInnerHTML={{ __html: html }} />

export default async function Page({ params }: Props) {
  const { guide, intro, sections, minutes } = getMarkdownGuide((await params).slug)
  return (
    <GuideArticle
      guide={guide}
      lede={guide.description}
      intro={intro && <Html html={intro} />}
      sections={sections.map((s) => ({ title: s.title, body: <Html html={s.html} /> }))}
      minutes={minutes}
      cta={{
        title: 'Tailor your resume to the job you have open',
        body: 'Cover Me writes a tailored resume and a matching cover letter for the posting, with an ATS match score. Free plan available.',
      }}
    />
  )
}
