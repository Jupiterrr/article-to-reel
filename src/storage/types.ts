import { z } from 'zod'
import { angleSchema } from '../ai/angle'
import { sceneContentSchema, speechSchema, type Picture } from '../reel/format'
import { coverSchema } from '../reel/cover'
import type { Article } from '../article/article'
import type { StoryChoice } from '../article/stories'

/** Names of articles, Reels and drafts. They become folders, so nothing else is allowed. */
export const idSchema = z.string().regex(/^[\w-]+$/).max(200)

const sceneSchema = z.intersection(
  z.object({
    id: z.string(),
    changed: z.boolean().optional(),
    review: z.string().optional(),
    readAloud: z.boolean().optional(),
    speech: speechSchema.optional(),
  }),
  sceneContentSchema,
)

export const pictureSchema = z.object({
  id: z.string(),
  name: z.string(),
  url: z.string(),
  credit: z.string().optional(),
})

/** What the lead agent planned. It stays, also if the Reel was never finished. */
export const plannedReelSchema = z.object({ id: idSchema, angle: angleSchema })

/** A Reel as the AI made it. It is never changed: the editor works on a draft. */
export const suggestionSchema = plannedReelSchema.extend({
  createdAt: z.number(),
  scenes: z.array(sceneSchema),
  /** Reels made before there were covers have none. */
  cover: coverSchema.optional(),
  caption: z.string(),
  /** What the QA agent still found wrong with the caption or the Reel as a whole. */
  problems: z.array(z.string()),
})

export const draftSchema = z.object({
  id: idSchema,
  /** The title of the article. */
  title: z.string(),
  /** The import and the suggestion this draft was made from. */
  articleId: idSchema.nullable(),
  reelId: idSchema.nullable(),
  /** In milliseconds. */
  updatedAt: z.number(),
  /** The page that saved it last. Missing until the editor changes something. */
  savedBy: z.string().optional(),
  scenes: z.array(sceneSchema),
  /** Pictures the editor added. The ones from the article belong to the article. */
  pictures: z.array(pictureSchema),
  music: z.string().nullable(),
  /** Missing until the editor changes it, if the Reel came without one. */
  cover: coverSchema.optional(),
  caption: z.string(),
  problems: z.array(z.string()),
  messages: z.array(
    z.object({
      id: z.number(),
      role: z.enum(['user', 'assistant']),
      text: z.string(),
      changes: z.array(z.string()).optional(),
      failed: z.boolean().optional(),
    }),
  ),
})

/** Not saved if the draft was changed in another window or deleted in the meantime. */
export type SaveAnswer = 'saved' | 'changed' | 'deleted'

export type PlannedReel = z.infer<typeof plannedReelSchema>
export type Suggestion = z.infer<typeof suggestionSchema>
export type Draft = z.infer<typeof draftSchema>

/** The briefing an article is a part of. */
export type BriefingRef = {
  id: string
  title: string
  /** Which of its stories this is. */
  storyId: string
  /** How many stories there are to choose from. */
  storyCount: number
}

/** A briefing and which of its stories are used already. */
export type BriefingStories = {
  id: string
  title: string
  stories: (StoryChoice & {
    pictureUrl: string | null
    /** The article that was made from it. */
    articleId: string | null
  })[]
}

/** An article with everything the AI made from it. */
export type StoredArticle = {
  id: string
  importedAt: number
  article: Article
  pictures: Picture[]
  /** Missing if the PDF was a single article. */
  briefing?: BriefingRef
  plan: PlannedReel[]
  suggestions: Suggestion[]
  /** The suggestion the editor picked last. */
  selectedReelId: string | null
  /** Draft IDs of the suggestions the editor has picked, by the ID of the suggestion. */
  drafts: Record<string, string>
}

export type ArticleSummary = {
  id: string
  title: string
  /** Title of the briefing, if this is not its main article. */
  briefingTitle: string | null
  importedAt: number
  reelCount: number
  /** Story of the selected Reel. */
  selected: string | null
  /** Drafts made from its Reels. */
  draftCount: number
}

/** What the start page shows. The drafts are the ones without an article. */
export type Overview = {
  /** Reels of a working article are still being made. */
  articles: (ArticleSummary & { isWorking: boolean })[]
  drafts: Draft[]
}
