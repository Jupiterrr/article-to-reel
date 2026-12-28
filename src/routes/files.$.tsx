import { createFileRoute } from '@tanstack/react-router'
import { library } from '../server/platform/library.server'

/** The pictures and the speech in the storage. */
export const Route = createFileRoute('/files/$')({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const file = await library.readMedia(params._splat ?? '').catch(() => null)
        if (!file) return new Response('Not found', { status: 404 })
        const { body, type } = file
        const headers = {
          'Content-Type': type,
          'X-Content-Type-Options': 'nosniff',
          // A stored file never changes.
          'Cache-Control': 'private, max-age=31536000, immutable',
          'Accept-Ranges': 'bytes',
        }
        // Browsers can only jump inside audio if they can ask for a part of it.
        const range = request.headers.get('Range')?.match(/^bytes=(\d+)-(\d*)$/)
        if (!range) return new Response(body, { headers })
        const first = Number(range[1])
        const last = Math.min(range[2] ? Number(range[2]) : Infinity, body.length - 1)
        if (first > last) {
          return new Response(null, {
            status: 416,
            headers: { 'Content-Range': `bytes */${body.length}` },
          })
        }
        return new Response(body.slice(first, last + 1), {
          status: 206,
          headers: { ...headers, 'Content-Range': `bytes ${first}-${last}/${body.length}` },
        })
      },
    },
  },
})
