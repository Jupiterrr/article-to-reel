import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { idSchema } from '../../shared/types'
import { jobs } from './jobs.server'

/** Makes one Reel, or all Reels of an article. The answer comes at once, the work goes on. */
export const startReels = createServerFn({ method: 'POST' })
  .validator(z.object({ articleId: idSchema, reelId: idSchema.optional() }))
  .handler(({ data }) => {
    void jobs.start(data.articleId, data.reelId)
  })
