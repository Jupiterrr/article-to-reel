import { createFileRoute } from '@tanstack/react-router'
import { jobs } from '../server/reels/jobs.server'
import { progressStream } from '../server/reels/progressStream'

/** How far the Reels of an article are. GenerationStore listens to it. */
export const Route = createFileRoute('/progress/$articleId')({
  server: {
    handlers: {
      GET: async ({ params, request }) =>
        (await jobs.status(params.articleId))
          ? progressStream(jobs, params.articleId, request.signal)
          : new Response('Not found', { status: 404 }),
    },
  },
})
