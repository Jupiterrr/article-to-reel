import { readFileSync } from 'node:fs'
import { createCanvas, type Canvas } from '@napi-rs/canvas'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import type { SmallPicture } from '../src/server/reels/design/designReel'
import type { Article } from '../src/shared/article'
import { openArticle } from '../src/pdf-import/openArticle'
import { shrinkPicturesForAi } from '../src/server/reels/design/shrinkPicturesForAi.server'
import { splitStories } from '../src/shared/stories'

export type Import = { article: Article; files: Map<string, Buffer>; small: SmallPicture[] }

/** Reads the main article and its pictures. The app does the same in the browser. */
export async function readPdf(path: string): Promise<Import> {
  const data = new Uint8Array(readFileSync(path))
  const loading = pdfjs.getDocument({ data, verbosity: 0 })
  try {
    const { article: whole, sources } = await openArticle(loading.promise, pdfjs)
    const [{ article }] = splitStories(whole)
    const pdf = await loading.promise
    const files = new Map<string, Buffer>()
    for (const { blockId, page: number, name } of sources) {
      if (!article.blocks.some(({ id }) => id === blockId)) continue
      const page = await pdf.getPage(number)
      const store = name.startsWith('g_') ? page.commonObjs : page.objs
      const canvas = drawn(await new Promise<PdfImage>((resolve) => store.get(name, resolve)))
      if (!canvas) continue
      files.set(blockId, canvas.toBuffer('image/jpeg', 90))
    }
    return { article, files, small: await smallOnes(files) }
  } finally {
    await loading.destroy()
  }
}

/** What the design agent sees. */
export const smallOnes = (files: Map<string, Buffer>): Promise<SmallPicture[]> =>
  shrinkPicturesForAi([...files].map(([id, file]) => ({ id, file })))

type PdfImage = { width: number; height: number; data?: Uint8Array } | null

/** Outside a browser, pdf.js gives the pixels as RGB or RGBA. */
function drawn(image: PdfImage): Canvas | null {
  if (!image?.data) return null
  const { width, height, data } = image
  const channels = data.length / (width * height)
  if (channels !== 3 && channels !== 4) return null
  const canvas = createCanvas(width, height)
  const context = canvas.getContext('2d')
  const pixels = context.createImageData(width, height)
  for (let i = 0; i < width * height; i++) {
    for (let c = 0; c < 4; c++) {
      pixels.data[i * 4 + c] = c < channels ? data[i * channels + c] : 255
    }
  }
  context.putImageData(pixels, 0, 0)
  return canvas
}
