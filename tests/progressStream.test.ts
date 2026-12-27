import { expect, test } from 'bun:test'
import { progressStream } from '../src/generation/progressStream'
import type { Status } from '../src/generation/work'

const status = (ready: number): Status => ({ isCreating: true, plan: null, reels: {}, planned: 2, ready })

/** Jobs that change when the test says so. */
function fakeJobs() {
  const watching = new Set<(status: Status) => void>()
  return {
    watching,
    change: (next: Status) => watching.forEach((send) => send(next)),
    watch(_: string, send: (status: Status) => void) {
      watching.add(send)
      send(status(0))
      return () => void watching.delete(send)
    },
  }
}

const read = async (reader: ReadableStreamDefaultReader<Uint8Array>) =>
  new TextDecoder().decode((await reader.read()).value)

test('sends the status now and after every change', async () => {
  const jobs = fakeJobs()
  const response = progressStream(jobs, 'a', new AbortController().signal)
  expect(response.headers.get('Content-Type')).toBe('text/event-stream')
  const reader = response.body!.getReader() as ReadableStreamDefaultReader<Uint8Array>
  expect(await read(reader)).toBe(`data: ${JSON.stringify(status(0))}\n\n`)
  jobs.change(status(1))
  expect(await read(reader)).toBe(`data: ${JSON.stringify(status(1))}\n\n`)
  await reader.cancel()
  expect(jobs.watching.size).toBe(0)
})

test('stops watching when the browser leaves', async () => {
  const jobs = fakeJobs()
  const page = new AbortController()
  const response = progressStream(jobs, 'a', page.signal)
  expect(jobs.watching.size).toBe(1)
  page.abort()
  expect(jobs.watching.size).toBe(0)
  expect(await response.text()).toContain('"planned":2')
})
