import { isPicture, type Article } from '../article/article'
import type { Cover } from '../reel/cover'
import { checkFacts } from './checkFacts'
import { checkScene } from './checkRules'
import type { ReelDesign } from './designReel'
import type { Outline, OutlineScene } from './outlineSchema'

const MOST_WORDS = 9 // The prompt asks for 7

/**
 * The cover is seen by more people than the Reel and stands alone, so its headline gets a fact check
 * of its own. Returns null if it fails. The app then uses the opening, which has been checked.
 */
export async function buildCover(
  { cover }: ReelDesign,
  outline: Outline,
  article: Article,
  model: string,
): Promise<Cover | null> {
  const headline = cover.headline.trim()
  const photo = article.blocks.find(
    (block) => isPicture(block) && block.type !== 'chart' && block.id === cover.pictureId,
  )
  const asScene: OutlineScene = {
    layout: 'text',
    text: headline,
    emphasis: null,
    speaker: null,
    sources: [...new Set(outline.scenes.flatMap(({ sources }) => sources))],
    pictureId: photo?.id ?? null,
  }
  if (checkScene(asScene, article, MOST_WORDS).length) return null

  const { mistake } = (await checkFacts({ scenes: [asScene] }, article, { model })).scenes[0]
  if (mistake && mistake !== 'picture') return null
  const keyword = cover.keyword.trim()
  return {
    headline,
    keyword: keyword && headline.includes(keyword) ? keyword : null,
    picture:
      photo && !mistake
        ? { id: photo.id, focus: { x: inPercent(cover.focusX), y: inPercent(cover.focusY) } }
        : null,
  }
}

const inPercent = (value: number) => Math.round(Math.min(100, Math.max(0, value)))
