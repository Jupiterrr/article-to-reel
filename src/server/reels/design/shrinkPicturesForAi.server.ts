import { createCanvas, loadImage } from '@napi-rs/canvas'
import type { SmallPicture } from './designReel'

const LONGEST_SIDE = 640
const MOST_PICTURES = 30

type PictureFile = { id: string; file: Uint8Array }

/** Small copies of the article's pictures, enough for the AI to see what they show. Server only. */
export function shrinkPicturesForAi(pictures: PictureFile[]): Promise<SmallPicture[]> {
  return Promise.all(
    pictures
      .slice(0, MOST_PICTURES)
      .map(async ({ id, file }) => ({ id, dataUrl: await shrink(file) })),
  )
}

async function shrink(file: Uint8Array) {
  const picture = await loadImage(file)
  const scale = Math.min(1, LONGEST_SIDE / Math.max(picture.width, picture.height))
  const canvas = createCanvas(
    Math.max(1, Math.round(picture.width * scale)),
    Math.max(1, Math.round(picture.height * scale)),
  )
  const context = canvas.getContext('2d')
  // JPEG has no transparency: without a ground, transparent parts would become black.
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(picture, 0, 0, canvas.width, canvas.height)
  return `data:image/jpeg;base64,${canvas.toBuffer('image/jpeg', 75).toString('base64')}`
}
