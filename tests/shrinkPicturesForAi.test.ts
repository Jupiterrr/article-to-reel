import { expect, test } from 'bun:test'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { shrinkPicturesForAi } from '../src/server/reels/design/shrinkPicturesForAi.server'

test('pictures are made small enough for the AI', async () => {
  const large = createCanvas(1600, 800).toBuffer('image/png')
  const tiny = createCanvas(60, 40).toBuffer('image/png')
  const small = await shrinkPicturesForAi([
    { id: 'large', file: large },
    { id: 'tiny', file: tiny },
  ])
  const sizes = await Promise.all(
    small.map(async ({ id, dataUrl }) => {
      expect(dataUrl).toStartWith('data:image/jpeg;base64,')
      const { width, height } = await loadImage(Buffer.from(dataUrl.split(',')[1], 'base64'))
      return [id, width, height]
    }),
  )
  expect(sizes).toEqual([
    ['large', 640, 320],
    ['tiny', 60, 40],
  ])
})
