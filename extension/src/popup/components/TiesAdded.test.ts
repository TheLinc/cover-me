import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { TailoredResume } from '../../types'
import TiesAdded, { tieLine } from './TiesAdded'

const tie = { skill: 'PostgreSQL', via: 'Supabase' }
const base = { name: 'Maya Chen', experience: [], education: [] } as unknown as TailoredResume

describe('tieLine (#455)', () => {
  it('marks the added skill on its skills line, cut to the words around it', () => {
    const r = { ...base, skills: 'Languages: TypeScript, Python\nData: Supabase, PostgreSQL (via Supabase), Redis, Kafka, Snowflake, BigQuery, dbt, Airflow, Looker' }
    expect(tieLine(r, tie)).toEqual({ where: 'Skills', before: 'Data: Supabase, ', mark: 'PostgreSQL (via Supabase)', after: ', Redis, Kafka, Snowflake, BigQuery, …' })
  })

  it('marks only the part a bullet gained, under the job it sits in', () => {
    const r = { ...base, experience: [{ title: 'Engineer', company: 'Harbor & Pine', bullets: ['Built the booking app on Supabase (PostgreSQL) for 4,000 guests'] }] } as unknown as TailoredResume
    expect(tieLine(r, tie)).toEqual({ where: 'Harbor & Pine', before: 'Built the booking app on Supabase ', mark: '(PostgreSQL)', after: ' for 4,000 guests' })
  })

  it('finds nothing once the line was edited away', () => {
    expect(tieLine({ ...base, skills: 'TypeScript' }, tie)).toBeNull()
  })
})

describe('TiesAdded (#455)', () => {
  const shown = (r: TailoredResume) => renderToStaticMarkup(createElement(TiesAdded, { resume: r, onRemove: () => {}, onAddBack: () => {} }))
  const added = { ...tie, points: 9, gaps: ['PostgreSQL'] }

  it('drops a tie once the user rewrote its line, so Remove never claims a skill is gone that is still there', () => {
    expect(shown({ ...base, skills: 'TypeScript, PostgreSQL', toolTies: [added] })).toBe('')
    expect(shown({ ...base, skills: 'TypeScript, PostgreSQL (via Supabase)', toolTies: [added] })).toContain('Remove')
  })

  it('offers Add back only while the gap is still open', () => {
    const removed = { ...tie, points: 9, removed: true }
    expect(shown({ ...base, skills: 'TypeScript, Supabase', atsGaps: ['PostgreSQL'], toolTies: [removed] })).toContain('Add back')
    expect(shown({ ...base, skills: 'TypeScript, Supabase, PostgreSQL', atsGaps: [], toolTies: [removed] })).toBe('')
  })
})
