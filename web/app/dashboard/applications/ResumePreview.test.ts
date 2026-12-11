import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { TailoredResume } from '@/lib/pdf/types'
import { ResumePreview } from './ResumePreview'

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ')

describe('ResumePreview', () => {
  const resume: TailoredResume = {
    name: 'Pat Lee', phone: '555-0100', email: 'pat@example.com', website: '',
    headline: 'Backend Engineer',
    experience: [],
    projects: [{ name: 'tidewatch', tech: 'Go, SQLite', link: 'github.com/pat/tidewatch', bullets: ['Uptime monitor'] }],
    education: [],
    skills: 'Languages: Go, Python\nInfrastructure: Terraform, AWS',
    otherSections: [{
      heading: 'Open Source',
      lines: ['Speaker, GopherCon 2024'],
      entries: [{ name: 'pg-outbox', subtitle: 'Creator', link: 'github.com/pat/pg-outbox', bullets: ['Outbox library'] }],
    }],
  }
  const html = renderToStaticMarkup(createElement(ResumePreview, { resume }))

  it('shows the headline, and a project with its tech and link', () => {
    expect(text(html)).toContain('Backend Engineer')
    expect(text(html)).toMatch(/tidewatch github\.com\/pat\/tidewatch Go, SQLite/)
  })

  it('shows each skills group on its own line with the label in bold', () => {
    expect(html).toContain('<p><b>Languages:</b> Go, Python</p>')
    expect(html).toContain('<p><b>Infrastructure:</b> Terraform, AWS</p>')
  })

  it("shows a section's entries and its loose lines", () => {
    const t = text(html)
    expect(t).toMatch(/pg-outbox github\.com\/pat\/pg-outbox Creator/)
    expect(t).toContain('Outbox library')
    expect(t).toContain('Speaker, GopherCon 2024')
  })

  it("shows a job's and a degree's link under that entry, not on the contact line (#236)", () => {
    const t = text(renderToStaticMarkup(createElement(ResumePreview, { resume: {
      ...resume,
      links: ['pat.dev'],
      experience: [{ title: 'Engineer', company: 'Initech', location: 'Austin', dates: '2022', link: 'initech.example/launch', bullets: ['Built billing'] }],
      education: [{ institution: 'State U', degree: 'BS CS', location: 'Austin', dates: '2020', link: 'stateu.example/thesis', bullets: ['Thesis on search'] }],
    } })))
    expect(t).toMatch(/Initech Austin initech\.example\/launch • Built billing/)
    expect(t).toMatch(/BS CS Austin stateu\.example\/thesis • Thesis on search/)
    expect(t.slice(0, t.indexOf('Engineer 2022'))).not.toMatch(/initech\.example|stateu\.example/)
  })
})
