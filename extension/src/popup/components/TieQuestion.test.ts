import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import TieQuestion from './TieQuestion'

const tie = { skill: 'PostgreSQL', via: 'Supabase', points: 9 }
const text = (props: object) => renderToStaticMarkup(createElement(TieQuestion, { inSkills: true, onAnswer: () => {}, ...props })).replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim()

describe('the question about a skill a tool on the resume shows (#455)', () => {
  test('names the tool and the skill, and says what Yes writes', () => {
    expect(text({ tie })).toBe('Your resume shows Supabase. The posting asks for PostgreSQL. Count your Supabase work as PostgreSQL? Yes adds "PostgreSQL (via Supabase)" to your skills. Yes No')
  })

  test('with no skills section, says the skill goes beside the tool', () => {
    expect(text({ tie, inSkills: false })).toContain('Yes adds PostgreSQL beside Supabase on this resume.')
  })

  test('shows nothing when there is nothing to ask or confirm', () => {
    expect(text({})).toBe('')
  })
})
