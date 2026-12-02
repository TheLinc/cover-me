import { parseHTML } from 'linkedom'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { answersLeft, fieldMaxLength, fieldQuestion, handleAnswerMessage, linkFor } from './answer-field'

const field = (html: string, selector = '#f') => {
  const { document } = parseHTML(`<!doctype html><html><body>${html}</body></html>`)
  return document.querySelector(selector) as unknown as HTMLElement
}

describe('fieldQuestion', () => {
  test('reads a label pointing at the box, without the required mark (Greenhouse, Ashby)', () => {
    const el = field(`<label for="f">Why do you want to work at Acme? <span aria-hidden="true">*</span></label><textarea id="f"></textarea>`)
    expect(fieldQuestion(el)).toBe('Why do you want to work at Acme?')
  })

  test('reads a label wrapped around the box, leaving out the box itself', () => {
    const el = field(`<label>Describe a project you led<textarea id="f">draft text</textarea></label>`)
    expect(fieldQuestion(el)).toBe('Describe a project you led')
  })

  test('reads aria-labelledby, joining every id it names', () => {
    const el = field(`<p id="q">Tell us about a hard bug.</p><p id="h">Max 200 words.</p><div id="f" contenteditable="true" aria-labelledby="q h"></div>`)
    expect(fieldQuestion(el)).toBe('Tell us about a hard bug. Max 200 words.')
  })

  test('reads aria-label', () => {
    expect(fieldQuestion(field(`<textarea id="f" aria-label="Cover note"></textarea>`))).toBe('Cover note')
  })

  test('falls back to the nearest text above the box (Lever)', () => {
    const el = field(`<ul><li class="application-question">
      <div class="application-label"><div class="text">What interests you about this role?<span class="required">✱</span></div></div>
      <div class="application-field"><textarea id="f" name="cards[abc][field0]"></textarea></div>
    </li></ul>`)
    expect(fieldQuestion(el)).toBe('What interests you about this role?')
  })

  test('uses the placeholder when nothing else names the box', () => {
    expect(fieldQuestion(field(`<div><textarea id="f" placeholder="Anything else we should know?"></textarea></div>`))).toBe('Anything else we should know?')
  })

  test('is empty when nothing names the box', () => {
    expect(fieldQuestion(field(`<div><textarea id="f"></textarea></div>`))).toBe('')
  })
})

describe('fieldMaxLength', () => {
  test("reads the box's maxlength", () => {
    expect(fieldMaxLength(field(`<textarea id="f" maxlength="500"></textarea>`))).toBe(500)
  })

  test('is undefined with no limit, or a meaningless one', () => {
    expect(fieldMaxLength(field(`<textarea id="f"></textarea>`))).toBeUndefined()
    expect(fieldMaxLength(field(`<textarea id="f" maxlength="-1"></textarea>`))).toBeUndefined()
    expect(fieldMaxLength(field(`<div id="f" contenteditable="true"></div>`))).toBeUndefined()
  })
})

describe('answersLeft', () => {
  test('says what a free account has left, and when the week runs out', () => {
    expect(answersLeft({ kind: 'starter', limit: 5, remaining: 4 })).toBe('4 of your first 5 free answers left.')
    expect(answersLeft({ kind: 'weekly', limit: 5, remaining: 1 })).toBe('1 free answer left this week.')
    expect(answersLeft({ kind: 'weekly', limit: 5, remaining: 0 })).toBe("That was this week's last free answer. More on Monday.")
  })

  test("shows Pro's daily cap only once it runs low, and nothing for an own key", () => {
    expect(answersLeft({ kind: 'daily', limit: 50, remaining: 40 })).toBe('')
    expect(answersLeft({ kind: 'daily', limit: 50, remaining: 3 })).toBe('3 answers left today.')
    expect(answersLeft(undefined)).toBe('')
  })
})

describe('linkFor', () => {
  test('adds https:// only for a box that takes web addresses and only when the link has no scheme', () => {
    expect(linkFor('github.com/ada', 'url')).toBe('https://github.com/ada')
    expect(linkFor('http://ada.dev', 'url')).toBe('http://ada.dev')
    expect(linkFor('github.com/ada', 'text')).toBe('github.com/ada')
    expect(linkFor('github.com/ada', '')).toBe('github.com/ada')
    expect(linkFor('ada.dev:8080/work', 'url')).toBe('https://ada.dev:8080/work')
  })
})

describe('ANSWER_LINK', () => {
  afterEach(() => vi.unstubAllGlobals())

  // The fallback path: execCommand is refused, as on pages that block it (#473).
  const focused = (html: string) => {
    const { document, window } = parseHTML(`<!doctype html><html><body>${html}</body></html>`)
    const el = Object.assign(document.querySelector('#f') as unknown as HTMLInputElement, { select: () => {} })
    Object.defineProperty(document, 'activeElement', { value: el, configurable: true })
    Object.assign(document, { execCommand: () => false })
    vi.stubGlobal('document', document)
    vi.stubGlobal('HTMLInputElement', window.HTMLInputElement)
    vi.stubGlobal('HTMLTextAreaElement', window.HTMLTextAreaElement)
    vi.stubGlobal('Event', window.Event)
    return el
  }
  const typeLink = (link: string) => handleAnswerMessage({ type: 'ANSWER_LINK', link }, () => {})

  test('types the link at the cursor, keeping the text around it', () => {
    const el = focused('<textarea id="f"></textarea>')
    el.value = 'See  for more'
    el.selectionStart = el.selectionEnd = 4
    typeLink('ada.dev')
    expect(el.value).toBe('See ada.dev for more')
  })

  test('replaces only the selected text', () => {
    const el = focused('<input id="f" type="text">')
    el.value = 'Site: old.com'
    el.selectionStart = 6
    el.selectionEnd = 13
    typeLink('ada.dev')
    expect(el.value).toBe('Site: ada.dev')
  })

  test('adds https:// in a web-address box', () => {
    const el = focused('<input id="f" type="url">')
    typeLink('linkedin.com/in/ada')
    expect(el.value).toBe('https://linkedin.com/in/ada')
  })

  test('a box the form filled with just "https://" gets the whole link once', () => {
    const el = focused('<input id="f" type="url">')
    el.value = 'https://'
    el.selectionStart = el.selectionEnd = 8
    typeLink('linkedin.com/in/ada')
    expect(el.value).toBe('https://linkedin.com/in/ada')

    const text = focused('<input id="f" type="text">')
    text.value = 'https://'
    typeLink('https://ada.dev')
    expect(text.value).toBe('https://ada.dev')
  })
})
