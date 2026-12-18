import { pdfPageText, type PdfTextItem } from '@/lib/pdf/page-text'

export interface ResumeFile {
  text: string
  pages?: number
}

export async function readResumeFile(file: File): Promise<ResumeFile> {
  const name = file.name.toLowerCase()
  const unreadable = () => {
    throw new Error(`Couldn't read ${file.name}. If it has a password, save a copy without one, or paste the text instead.`)
  }
  if (file.type === 'application/pdf' || name.endsWith('.pdf')) return readPdf(file).catch(unreadable)
  if (name.endsWith('.docx')) return readDocx(file).catch(unreadable)
  if (file.type === 'text/plain' || name.endsWith('.txt')) return { text: (await file.text()).trim() }
  throw new Error('Upload a PDF, a Word file (.docx) or a text file.')
}

async function readDocx(file: File): Promise<ResumeFile> {
  const { default: mammoth } = await import('mammoth')
  return { text: (await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value.trim() }
}

async function readPdf(file: File): Promise<ResumeFile> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/legacy/build/pdf.worker.min.mjs', import.meta.url).toString()
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  const pdf = await task.promise.catch(async (err: unknown) => {
    await task.destroy()
    throw err
  })
  const pages: string[] = []
  try {
    for (let i = 1; i <= pdf.numPages; i++) {
      const { items } = await (await pdf.getPage(i)).getTextContent()
      pages.push(pdfPageText(items as PdfTextItem[]))
    }
  } finally {
    await pdf.destroy()
  }
  return { text: pages.join('\n\n').replace(/[ \t]{2,}/g, ' ').replace(/ *\n */g, '\n').trim(), pages: pages.length }
}
