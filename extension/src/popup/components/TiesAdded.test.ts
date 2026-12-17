import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { TailoredResume } from '../../types'
import TiesAdded, { tieSlips } from './TiesAdded'

const tie = { skill: 'PostgreSQL', via: 'Supabase' }
const base = { name: 'Maya Chen', experience: [], education: [] } as unknown as TailoredResume

describe('tieSlips (#455)', () => {
  it('marks the added skill on its skills line, cut to the words around it', () => {
    const r = { ...base, skills: 'Languages: TypeScript, Python\nData: Supabase, PostgreSQL (via Supabase), Redis, Kafka, Snowflake, BigQuery, dbt, Airflow, Looker' }
    expect(tieSlips(r, [tie])).toEqual([{ where: 'Skills', parts: [
      { text: 'Data: Supabase, ' }, { text: 'PostgreSQL (via Supabase)', mark: true }, { text: ', Redis, Kafka, Snowflake, BigQuery, …' },
    ] }])
  })

  it('puts two ties on one line into one slip', () => {
    const r = { ...base, skills: 'Tools: Mercure, SSE (via Mercure), Claude Code, AI coding tools (via Claude Code)' }
    const slips = tieSlips(r, [{ skill: 'SSE', via: 'Mercure' }, { skill: 'AI coding tools', via: 'Claude Code' }])
    expect(slips).toHaveLength(1)
    expect(slips[0].parts.filter((p) => p.mark).map((p) => p.text)).toEqual(['SSE (via Mercure)', 'AI coding tools (via Claude Code)'])
  })

  it('marks only the part a bullet gained, under the job it sits in', () => {
    const r = { ...base, experience: [{ title: 'Engineer', company: 'Harbor & Pine', bullets: ['Built the booking app on Supabase (PostgreSQL) for 4,000 guests'] }] } as unknown as TailoredResume
    expect(tieSlips(r, [tie])).toEqual([{ where: 'Harbor & Pine', parts: [
      { text: 'Built the booking app on Supabase ' }, { text: '(PostgreSQL)', mark: true }, { text: ' for 4,000 guests' },
    ] }])
  })

  it('finds nothing once the line was edited away', () => {
    expect(tieSlips({ ...base, skills: 'TypeScript' }, [tie])).toEqual([])
  })
})

describe('TiesAdded (#455)', () => {
  const shown = (r: TailoredResume) => renderToStaticMarkup(createElement(TiesAdded, { resume: r, onRemove: () => {}, onAddBack: () => {} }))
  const added = { ...tie, points: 9, gaps: ['PostgreSQL'] }

  it('drops a tie once the user rewrote its line, so Take off never claims a skill is gone that is still there', () => {
    expect(shown({ ...base, skills: 'TypeScript, PostgreSQL', toolTies: [added] })).toBe('')
    expect(shown({ ...base, skills: 'TypeScript, PostgreSQL (via Supabase)', toolTies: [added] })).toContain('Take off')
  })

  it('offers Add back only while the gap is still open', () => {
    const removed = { ...tie, points: 9, removed: true }
    expect(shown({ ...base, skills: 'TypeScript, Supabase', atsGaps: ['PostgreSQL'], toolTies: [removed] })).toContain('Add back')
    expect(shown({ ...base, skills: 'TypeScript, Supabase, PostgreSQL', atsGaps: [], toolTies: [removed] })).toBe('')
  })
})
