import { isPicture, type Article } from '../../../shared/article'
import type { Cover } from '../../../reel/cover'
import { checkFacts } from '../review/checkFacts'
import { checkScene } from '../review/checkRules'
import type { ReelDesign } from './designReel'
import type { Outline, OutlineScene } from '../outlineSchema'

export const MOST_WORDS = 9 // The prompt asks for 7

/**
 * The cover is seen by more people than the Reel and stands alone, so its headline gets a fact check
 * of its own. If it fails, the question of the plan is tried. Returns null if that fails too.
 */
export async function buildCover(
  { cover }: ReelDesign,
  outline: Outline,
  article: Article,
  model: string,
  question = '',
): Promise<Cover | null> {
  const headline = cover.headline.trim()
  const tryQuestion = () =>
    question && question !== headline
      ? buildCover(
          { cover: { ...cover, headline: question } } as ReelDesign,
          outline,
          article,
          model,
        )
      : null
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
  if (checkScene(asScene, article, MOST_WORDS).length) return tryQuestion()

  const { mistake } = (await checkFacts({ scenes: [asScene] }, article, { model })).scenes[0]
  if (mistake && mistake !== 'picture') return tryQuestion()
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
