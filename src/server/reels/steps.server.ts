import type { Angle } from '../../shared/angle'
import { explainError } from '../platform/explainError'
import { findAngles } from './plan/findAngles'
import { finishReel, type ReelTexts } from './design/finishReel'
import { writerInstructions } from './formGuide'
import { models } from '../platform/model.server'
import type { Outline } from './outlineSchema'
import { fixOutline, reviewOutline, type Version } from './review/reviewOutline'
import { writeOutline } from './write/writeOutline'
import type { Article } from '../../shared/article'
import { shrinkPicturesForAi } from './design/shrinkPicturesForAi.server'
import type { Picture } from '../../reel/format'
import { readAloud } from '../speech/readAloud.server'
import { library } from '../platform/library.server'
import { StepFailed } from '../../shared/work'

/** The agents that turn an article into Reels. ReelJobs decides which step comes next. */
export const steps = {
  /** The lead agent plans the Reels: which stories, and in which forms. */
  plan: (article: Article) => run('Angles', (use) => findAngles(article, use)),

  /** A writer for each Reel. They work side by side and know nothing of each other. */
  write: (article: Article, angle: Angle) =>
    run('Writer', async ({ writer }) => {
      const instructions = writerInstructions(angle)
      return (await writeOutline(article, { model: writer, instructions })).output
    }),

  /** The QA agent. An empty list means that nothing is wrong. */
  review: (article: Article, work: { outline: Outline; angle: Angle; isFirst: boolean }) =>
    run('QA', ({ checker }) => reviewOutline(work, article, checker)),

  /** The writer corrects what the QA agent found. */
  fix: (article: Article, work: Version & { earlier: Version[]; angle: Angle }) =>
    run('Fix', ({ writer }) => fixOutline(work, article, writer)),

  /** Pictures and look for the finished texts. The AI sees the pictures. */
  design: (article: Article, { pictures, ...texts }: ReelTexts & { pictures: Picture[] }) =>
    run('Design', async (use) =>
      finishReel(texts, article, await shrinkPicturesForAi(await filesOf(pictures)), use),
    ),

  readAloud,
}

export type Steps = typeof steps

const filesOf = (pictures: Picture[]) =>
  Promise.all(
    pictures.map(async ({ id, url }) => {
      const media = await library.readMedia(url.replace('/files/', ''))
      if (!media) throw new Error(`Picture ${id} could not be read`)
      return { id, file: media.body }
    }),
  )

async function run<T>(name: string, step: (use: ReturnType<typeof models>) => Promise<T>) {
  if (!process.env.OPENROUTER_API_KEY) {
    throw new StepFailed('Add OPENROUTER_API_KEY to the .env file, then restart the app.')
  }
  const startedAt = Date.now()
  try {
    const value = await step(models())
    console.info(`${name}: ${((Date.now() - startedAt) / 1000).toFixed(1)} s`)
    return value
  } catch (error) {
    console.error(
      `${name} failed:`,
      error instanceof Error ? `${error.name}: ${error.message}` : error,
    )
    throw new StepFailed(explainError(error))
  }
}
