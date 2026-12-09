import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Marked, type Token } from 'marked'
import { parse } from 'yaml'
import { GUIDES, readingMinutes, type Guide } from '@/lib/guides'

export type MarkdownGuide = {
  guide: Guide
  intro: string
  sections: { title: string; html: string }[]
  minutes: number
}

const marked = new Marked({
  renderer: {
    html: () => '',
    link({ href, tokens }) {
      return /^(https?:|mailto:|\/|#)/i.test(href) ? false : this.parser.parseInline(tokens)
    },
  },
})

const FRONT_MATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/

function day(value: unknown, field: string, slug: string): string {
  const date = String(value).slice(0, 10)
  if (Number.isNaN(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) throw new Error(`${slug}.md: ${field} is not a date: ${value}`)
  return date
}

export function parseGuide(slug: string, source: string): MarkdownGuide {
  const match = FRONT_MATTER.exec(source)
  if (!match) throw new Error(`${slug}.md has no front matter`)
  const data = (parse(match[1]) ?? {}) as Record<string, unknown>
  const text = (field: string) => {
    const value = data[field]
    if (typeof value !== 'string' || !value.trim()) throw new Error(`${slug}.md is missing ${field}`)
    return value.trim()
  }
  const body = source.slice(match[0].length)

  const intro: Token[] = []
  const sections: { title: string; tokens: Token[] }[] = []
  for (const token of marked.lexer(body)) {
    if (token.type === 'heading' && token.depth === 1) continue
    if (token.type === 'heading' && token.depth === 2) sections.push({ title: token.text, tokens: [] })
    else (sections.at(-1)?.tokens ?? intro).push(token)
  }

  const title = text('title')
  const image = text('image')
  if (!image.startsWith('/')) throw new Error(`${slug}.md: image must be a file in web/public, not ${image}`)
  return {
    guide: {
      slug,
      title,
      description: text('description'),
      date: day(data.date, 'date', slug),
      updated: data.updated ? day(data.updated, 'updated', slug) : undefined,
      image,
      imageAlt: typeof data.imageAlt === 'string' && data.imageAlt.trim() ? data.imageAlt.trim() : title,
    },
    intro: marked.parser(intro) as string,
    sections: sections.map((s) => ({ title: s.title, html: marked.parser(s.tokens) as string })),
    minutes: readingMinutes(body),
  }
}

export function loadGuides(dir: string): MarkdownGuide[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((file) => file.endsWith('.md'))
    .map((file) => {
      const slug = file.slice(0, -'.md'.length)
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) throw new Error(`${file}: a guide's file name must be lowercase words joined by hyphens`)
      if (GUIDES.some((g) => g.slug === slug)) throw new Error(`${file} has the same slug as a guide in lib/guides.ts`)
      const parsed = parseGuide(slug, readFileSync(join(dir, file), 'utf8'))
      if (!existsSync(join(process.cwd(), 'public', parsed.guide.image))) throw new Error(`${file}: no image at web/public${parsed.guide.image}`)
      return parsed
    })
}

// ChatFeatured publishes articles here through pull requests (#532).
export const MARKDOWN_GUIDES = loadGuides(join(process.cwd(), process.env.MARKDOWN_GUIDES_DIR ?? 'content/guides'))

export const ALL_GUIDES: Guide[] = [...GUIDES, ...MARKDOWN_GUIDES.map((g) => g.guide)]

export function getMarkdownGuide(slug: string): MarkdownGuide {
  const found = MARKDOWN_GUIDES.find((g) => g.guide.slug === slug)
  if (!found) throw new Error(`Unknown markdown guide: ${slug}`)
  return found
}
