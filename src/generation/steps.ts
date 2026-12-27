import type { Angle, ReelForm } from '../ai/angle'
import { explainError } from '../ai/explainError'
import { findAngles } from '../ai/findAngles'
import { finishReel } from '../ai/finishReel'
import { writerInstructions } from '../ai/formGuide'
import { models } from '../ai/model'
import type { Outline } from '../ai/outlineSchema'
import { fixOutline, reviewOutline, type Version } from '../ai/reviewOutline'
import { writeOutline } from '../ai/writeOutline'
import type { Article } from '../article/article'
import { smallPictures } from '../article/smallPictures'
import type { Picture } from '../reel/format'
import { readAloud } from '../speech/readAloud'
import { library } from '../storage/library'
import { StepFailed } from './work'

/** The agents that turn an article into Reels. ReelJobs decides which step comes next. */
export const steps = {
  /** The lead agent plans the Reels: which stories, and in which forms. */
  plan: (article: Article) => run('Angles', ({ planner }) => findAngles(article, planner)),

  /** A writer for each Reel. They work side by side and know nothing of each other. */
  write: (article: Article, angle: Angle) =>
    run('Writer', async ({ writer }) => {
      const instructions = writerInstructions(angle)
      return (await writeOutline(article, { model: writer, instructions })).output
    }),

  /** The QA agent. An empty list means that nothing is wrong. */
  review: (article: Article, work: { outline: Outline; angle: Angle }) =>
    run('QA', ({ checker }) => reviewOutline(work, article, checker)),

  /** The writer corrects what the QA agent found. */
  fix: (article: Article, work: Version & { earlier: Version[]; angle: Angle }) =>
    run('Fix', ({ writer }) => fixOutline(work, article, writer)),

  /** Pictures and look for the finished texts. The AI sees the pictures. */
  design: (
    article: Article,
    { outline, form, pictures }: { outline: Outline; form: ReelForm; pictures: Picture[] },
  ) =>
    run('Design', async (use) =>
      finishReel({ outline, form }, article, await smallPictures(await filesOf(pictures)), use),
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
