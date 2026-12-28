import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import { openArticle } from '../src/pdf-import/openArticle'

/** Reads a PDF like the app does in the browser. */
export async function readPdf(path: string) {
  const data = new Uint8Array(await Bun.file(path).arrayBuffer())
  const loading = pdfjs.getDocument({ data, verbosity: 0 })
  try {
    return (await openArticle(loading.promise, pdfjs)).article
  } finally {
    await loading.destroy()
  }
}

export const fixture = (name: string) => `${import.meta.dir}/fixtures/${name}.pdf`
