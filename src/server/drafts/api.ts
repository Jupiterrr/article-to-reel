import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { draftSchema, idSchema } from '../../shared/types'
import { library } from '../platform/library.server'

// What the browser can ask for drafts. All of it runs on the server.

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

export const deleteDraft = createServerFn({ method: 'POST' })
  .validator(z.object({ id: idSchema }))
  .handler(({ data }) => library.deleteDraft(data.id))

/** Returns the address of the picture. */
export const addPicture = createServerFn({ method: 'POST' })
  .validator(z.instanceof(FormData))
  .handler(({ data }) => {
    const file = data.get('file')
    if (!(file instanceof File)) throw new Error('No picture')
    const id = (name: string) => idSchema.parse(data.get(name))
    return library.addPicture(id('draftId'), id('pictureId'), file)
  })
