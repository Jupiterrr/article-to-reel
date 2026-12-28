import { z } from 'zod'
import type { Outline } from '../server/reels/outlineSchema'
import type { Article } from './article'
import type { Cover } from '../reel/cover'
import type { Picture, Scene } from '../reel/format'

// The human eval. Everything is in evals/rounds/<number>/, apart from what the app stores:
//
//   round.json    the Reels, and the models and the version of the prompts that made them
//   articles/     the article of each Reel
//   media/        pictures of the articles, and the voices
//   prompts/      a copy of the prompts and the code around them at that time
//   ratings.json  what the person said

export type EvalReel = {
  id: string
  /** Title of the article. */
  title: string
  form: string
  scenes: Scene[]
  /** In the file, the addresses of pictures and voices are names in media/. */
  pictures: Picture[]
  cover: Cover
  caption: string
  /** The texts as the writer returned them, for a later round with the same texts. */
  outline: Outline
  /** The question the Reel answers. The first rounds had none. */
  question?: string
  /** Every text with the parts of the article it is based on. */
  texts: { text: string; sources: string[] }[]
  /** What the automatic check still found. */
  problems: string[]
}

/** Pictures as in EvalReel, but all that the article has. */
export type EvalArticle = { article: Article; pictures: Picture[] }

export type Round = {
  round: number
  createdAt: string
  /** Short hash of the files in prompts/. */
  promptVersion: string
  writer: string
  checker: string
  designer?: string
  /** The round whose texts were taken over, if only the look is new. */
  textsOf?: number
  reels: EvalReel[]
}

export const ratingSchema = z.object({
  /** Would you keep watching? 1 to 5. */
  stars: z.number().int().min(1).max(5).optional(),
  /** Could you publish it? */
  usable: z.enum(['yes', 'changes', 'no']).optional(),
  good: z.string().max(5000).optional(),
  bad: z.string().max(5000).optional(),
})
export type Rating = z.infer<typeof ratingSchema>

/** By the ID of the Reel. */
export const ratingsSchema = z.record(z.string(), ratingSchema)
export type Ratings = z.infer<typeof ratingsSchema>

/** The numbers of a round, without any text, so they can be committed. */
export type Score = Omit<Round, 'reels'> & {
  reels: number
  rated: number
  averageStars: number | null
  usable: number
  withSmallChanges: number
  notUsable: number
}

export const isRated = (rating?: Rating) => !!rating?.stars && !!rating.usable

export function scoreOf({ reels, ...version }: Round, ratings: Ratings): Score {
  const rated = reels.map(({ id }) => ratings[id]).filter((rating) => isRated(rating))
  const count = (answer: Rating['usable']) => rated.filter(({ usable }) => usable === answer).length
  const stars = rated.reduce((sum, rating) => sum + rating.stars!, 0)
  return {
    ...version,
    reels: reels.length,
    rated: rated.length,
    averageStars: rated.length ? Math.round((10 * stars) / rated.length) / 10 : null,
    usable: count('yes'),
    withSmallChanges: count('changes'),
    notUsable: count('no'),
  }
}
