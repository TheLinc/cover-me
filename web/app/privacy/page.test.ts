import { describe, expect, it } from 'vitest'

async function text() {
  const { renderToStaticMarkup } = await import('react-dom/server')
  const { createElement } = await import('react')
  const { default: Page } = await import('./page')
  return renderToStaticMarkup(createElement(Page))
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;|&apos;/g, "'")
    .replace(/\s+/g, ' ')
}

describe('/privacy', () => {
  it('says the reader also runs on the device when Cover Me opens, not only on Generate or Tailor Resume (#346)', async () => {
    const page = await text()
    expect(page).not.toMatch(/injected only when you click Generate/)
    expect(page).not.toMatch(/only triggered when you click Generate/)
    expect(page).not.toMatch(/reads a page only when you click Generate/)
    expect(page).not.toMatch(/Only when you click Generate or Tailor Resume, the job-posting reader is injected/)
    expect(page.match(/when you open Cover Me on a page/gi)?.length).toBeGreaterThanOrEqual(4)
    expect(page).toMatch(/We receive a page's address and content only when you click Generate or Tailor Resume on it, or ask for an answer on it\./)
  }, 20_000)

  it('says that on a Lever apply page the reader fetches the posting from Lever and adds a hidden copy of it (#602)', async () => {
    const page = await text()
    expect(page).not.toMatch(/read (that )?stays on your device/)
    expect(page).not.toMatch(/the only change they make to a page is the answer or link/)
    expect(page).not.toMatch(/does not otherwise modify the page or add anything to it/)
    expect(page).not.toMatch(/We do not modify, inject into, or interact with web pages in any way beyond reading job posting data, and typing/)
    expect(page.match(/On a Lever apply page, the reader fetches the posting from Lever and adds a hidden copy of it to the page/g)?.length).toBe(2)
  }, 20_000)

  it('says where answers about applying and hearing back go, in both modes (#540)', async () => {
    const page = await text()
    expect(page).toMatch(/sends one count \(checkin_answered\) with the answer you picked, or that you undid it, and not the job/)
    expect(page).toMatch(/in Hosted mode each answer also goes to our server to update that job\. Before it asks, the extension also sends the job's title, company and posting address to our server to check where the job stands\. In BYOK mode none of this is sent anywhere/)
  }, 20_000)

  it('names the right-click answer wherever it says when a page copy is sent, since asking for an answer sends one too', async () => {
    const sendSentences = (await text()).split(/(?<=\.) /).filter((s) => /(sends a copy|address and content) only when you click Generate|copy of the page you click Generate/.test(s))
    expect(sendSentences.length).toBeGreaterThanOrEqual(3)
    for (const s of sendSentences) expect(s).toMatch(/ask for an answer/)
  }, 20_000)

  it('says where skill answers are kept and that only the ones a job asks for are sent (#686)', async () => {
    const page = await text()
    expect(page).toMatch(/Those answers are saved in your browser too, not in your account\. A request for a resume, letter or answer includes only the skills that job asks for/)
    expect(page).toMatch(/Skills you say you haven't used are never sent/)
    expect(page).toMatch(/also your answers about skills: whether you've used each one, at which job, and what you did there/)
  }, 20_000)
})
