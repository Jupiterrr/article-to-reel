import type { ReelJobs } from './ReelJobs'

const KEEP_OPEN = 15_000 // milliseconds. Silent connections can be closed on the way.

/**
 * The status of an article as server-sent events: now and after every change. Every event has the
 * whole status, so a browser that was away for a while needs nothing else.
 */
export function progressStream(jobs: Pick<ReelJobs, 'watch'>, articleId: string, left: AbortSignal) {
  const encoder = new TextEncoder()
  let stop = () => {}
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (text: string) => controller.enqueue(encoder.encode(text))
      const leave = jobs.watch(articleId, (status) => send(`data: ${JSON.stringify(status)}\n\n`))
      const timer = setInterval(() => send(': still here\n\n'), KEEP_OPEN)
      stop = () => {
        leave()
        clearInterval(timer)
        left.removeEventListener('abort', end)
      }
      const end = () => {
        stop()
        controller.close()
      }
      left.addEventListener('abort', end)
      if (left.aborted) end()
    },
    cancel: () => stop(),
  })
  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no', // Otherwise nginx collects the events
    },
  })
}
