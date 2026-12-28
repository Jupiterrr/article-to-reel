import type { PDFDocumentProxy } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { isPicture, type Article } from '../shared/article'
import { openArticle } from './openArticle'
import type { PictureSource } from './readArticle'

/** A picture from the PDF, before it is stored. */
export type ImportedPicture = { id: string; name: string; credit: string; file: File }

/** Reads the text and the pictures of a PDF, in the browser. */
export async function importPdf(file: File) {
  // Loaded only when needed, and never on the server.
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
  const loading = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })

  try {
    const { article, sources } = await openArticle(loading.promise, pdfjs)
    return { article, pictures: await extractPictures(await loading.promise, article, sources) }
  } finally {
    await loading.destroy()
  }
}

/** Turns the pictures inside the PDF into image files. They keep the ID of their block. */
async function extractPictures(
  pdf: PDFDocumentProxy,
  article: Article,
  sources: PictureSource[],
) {
  const files = new Map<string, Blob>()
  for (const { blockId, page: number, name } of sources) {
    const page = await pdf.getPage(number)
    const store = name.startsWith('g_') ? page.commonObjs : page.objs
    const image = await new Promise<{ bitmap?: ImageBitmap; width: number; height: number }>(
      (resolve) => store.get(name, resolve),
    )
    if (!image?.bitmap) continue
    const canvas = new OffscreenCanvas(image.width, image.height)
    const context = canvas.getContext('2d')!
    // JPEG has no transparency: without a ground, a transparent chart would become black.
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image.bitmap, 0, 0)
    files.set(blockId, await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.9 }))
  }
  return article.blocks.filter(isPicture).flatMap(({ id, type, caption, credit }): ImportedPicture[] => {
    const file = files.get(id)
    const name = caption || (type === 'chart' ? 'Chart' : 'Picture without caption')
    if (!file) return []
    return [{ id, name, credit, file: new File([file], `${id}.jpg`, { type: 'image/jpeg' }) }]
  })
}
