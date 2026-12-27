import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { articleSchema } from '../ai/articleSchema'
import { jobs } from '../generation/jobs'
import { library } from './library'
import { draftSchema, idSchema, pictureSchema, type Overview } from './types'

// What the browser can ask the storage for. All of it runs on the server.

const formData = z.instanceof(FormData)

const importSchema = z.object({
  article: articleSchema,
  /** The story the editor chose. It only matters for a briefing. */
  storyId: idSchema,
  pictures: z.array(pictureSchema.omit({ url: true }).extend({ id: idSchema })),
})

/**
 * Stores the article and starts its Reels, so the page can be closed right after the upload.
 * Files: "pdf", and one per picture under its ID. "import" holds the rest as JSON.
 */
export const importArticle = createServerFn({ method: 'POST' })
  .validator(formData)
  .handler(async ({ data }) => {
    const { article, storyId, pictures } = importSchema.parse(JSON.parse(String(data.get('import'))))
    const pdf = data.get('pdf')
    if (!(pdf instanceof File)) throw new Error('No PDF')
    const withFiles = pictures.flatMap((picture) => {
      const file = data.get(picture.id)
      return file instanceof File ? [{ ...picture, file }] : []
    })
    const file = new Uint8Array(await pdf.arrayBuffer())
    const stored = await library.importArticle(file, article, withFiles, storyId)
    void jobs.start(stored.id)
    return stored
  })

export const readBriefing = createServerFn()
  .validator(z.object({ id: idSchema }))
  .handler(({ data }) => library.readBriefing(data.id))

/** Starts the Reels of another story, if it has none. Returns the article made from the story. */
export const chooseStory = createServerFn({ method: 'POST' })
  .validator(z.object({ briefingId: idSchema, storyId: idSchema }))
  .handler(async ({ data }) => {
    const stored = await library.chooseStory(data.briefingId, data.storyId)
    if (!stored.plan.length) void jobs.start(stored.id)
    return stored
  })

export const readOverview = createServerFn().handler(async (): Promise<Overview> => {
  const { articles, drafts } = await library.readOverview()
  return {
    articles: articles.map((article) => ({ ...article, isWorking: jobs.isWorkingOn(article.id) })),
    drafts,
  }
})

export const readArticle = createServerFn()
  .validator(z.object({ id: idSchema }))
  .handler(({ data }) => library.readArticle(data.id))

export const deleteArticle = createServerFn({ method: 'POST' })
  .validator(z.object({ id: idSchema }))
  .handler(({ data }) => {
    // Otherwise the work would go on, and cost, for something that is gone.
    if (jobs.isWorkingOn(data.id)) throw new Error('Its Reels are still being created')
    return library.deleteArticle(data.id)
  })

export const deleteDraft = createServerFn({ method: 'POST' })
  .validator(z.object({ id: idSchema }))
  .handler(({ data }) => library.deleteDraft(data.id))

/** Returns the ID of the draft. */
export const selectReel = createServerFn({ method: 'POST' })
  .validator(z.object({ articleId: idSchema, reelId: idSchema }))
  .handler(({ data }) => library.selectReel(data.articleId, data.reelId))

export const readDraft = createServerFn()
  .validator(z.object({ id: idSchema }))
  .handler(({ data }) => library.readDraft(data.id))

export const saveDraft = createServerFn({ method: 'POST' })
  .validator(z.object({ draft: draftSchema, basedOn: z.number().nullable() }))
  .handler(({ data }) => library.saveDraft(data.draft, data.basedOn))

/** Returns the address of the picture. */
export const addPicture = createServerFn({ method: 'POST' })
  .validator(formData)
  .handler(({ data }) => {
    const file = data.get('file')
    if (!(file instanceof File)) throw new Error('No picture')
    const id = (name: string) => idSchema.parse(data.get(name))
    return library.addPicture(id('draftId'), id('pictureId'), file)
  })
