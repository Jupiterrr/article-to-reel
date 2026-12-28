import type { Article } from '../../../shared/article'
import { coverFrom } from '../../../reel/cover'
import type { Scene } from '../../../reel/format'
import type { ReelForm } from '../../../shared/angle'
import { buildCover, MOST_WORDS } from './buildCover'
import { buildScenes } from './buildScenes'
import { checkFacts } from '../review/checkFacts'
import { designReel, type SmallPicture } from './designReel'
import type { models } from '../../platform/model.server'
import type { Outline } from '../outlineSchema'

/** The finished texts, and the question and the title from the plan. */
export type ReelTexts = {
  outline: Outline
  form: ReelForm
  question?: string
  story?: string
}

/** Turns the finished texts into scenes and a cover, with pictures that were checked. */
export async function finishReel(
  { outline, form, question, story }: ReelTexts,
  article: Article,
  pictures: SmallPicture[],
  { designer, checker }: Pick<ReturnType<typeof models>, 'designer' | 'checker'>,
) {
  const design = await designReel({ outline, form, question }, article, pictures, designer)
  const built = buildScenes(outline, design, article, form)
  const [scenes, cover] = await Promise.all([
    withoutWrongPictures(built, outline, article, checker),
    buildCover(design, outline, article, checker, question),
  ])
  const opening = coverFrom(scenes)
  // What someone says at the start is too long for a cover.
  if (story && opening.headline.split(/\s+/).length > MOST_WORDS) {
    Object.assign(opening, { headline: story, keyword: null })
  }
  return {
    scenes,
    cover: cover ? { ...cover, picture: cover.picture ?? opening.picture } : opening,
  }
}

/** The design may use other pictures than the ones QA has seen. Any that QA rejects are taken out. */
async function withoutWrongPictures(
  scenes: Scene[],
  outline: Outline,
  article: Article,
  model: string,
) {
  const chosen = outline.scenes.map((scene, i) => ({
    ...scene,
    pictureId: scenes[i].picture?.id ?? null,
  }))
  const isNew = chosen.some(
    ({ pictureId }, i) => pictureId && pictureId !== outline.scenes[i].pictureId,
  )
  if (!isNew) return scenes
  const verdict = await checkFacts({ ...outline, scenes: chosen }, article, { model })
  return scenes.map((scene, i) =>
    verdict.scenes[i]?.mistake === 'picture' ? { ...scene, picture: null } : scene,
  )
}
