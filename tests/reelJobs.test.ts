import { afterEach, beforeEach, expect, test } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Angle } from '../src/shared/angle'
import type { Outline } from '../src/server/reels/outlineSchema'
import type { Problem } from '../src/server/reels/review/reviewOutline'
import { ReelJobs, Running } from '../src/server/reels/ReelJobs'
import type { Steps } from '../src/server/reels/steps.server'
import { StepFailed, type Status } from '../src/shared/work'
import { createScene } from '../src/reel/format'
import { openDatabase, type Database } from '../src/server/platform/database.server'
import { FakeS3Client } from '../src/server/platform/fakeS3.server'
import { Library } from '../src/server/platform/library.server'

let folder: string
let db: Database
let library: Library
let articleId: string
/** The steps that were asked for, such as "write Eins". */
let calls: string[]

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'reel-jobs-'))
  db = await openDatabase(join(folder, 'app.db'))
  library = new Library(async () => db, new FakeS3Client(join(folder, 'files')))
  const blocks = [{ id: 'p1', type: 'paragraph' as const, text: 'Ein Text.' }]
  articleId = (await library.importArticle(new Uint8Array([1]), { title: 'Titel', blocks }, [], 'main')).id
  calls = []
})
afterEach(async () => {
  db.$client.close()
  await rm(folder, { recursive: true, force: true })
})

const angle = (story: string) => ({ story, hook: story, brief: story, idea: story, sources: ['p1'] }) as Angle
const outline = (caption: string): Outline => ({ story: '', scenes: [], caption })
const problem = (text: string): Problem => ({ scene: null, about: 'reel', text })

/** Steps that need no AI. Each test replaces the ones it is about. */
function fakeSteps(changes: Partial<Steps> = {}): Steps {
  const all: Steps = {
    plan: async () => [angle('Eins'), angle('Zwei')],
    write: async (_, { story }) => outline(story),
    review: async () => [],
    fix: async (_, { outline }) => ({ ...outline, caption: `${outline.caption}+` }),
    design: async (_, { outline }) => ({
      scenes: [createScene('fact', { text: outline.caption })],
      cover: { headline: outline.caption, keyword: null, picture: null },
    }),
    readAloud: async () => ({ ok: false, message: 'No voice' }),
    ...changes,
  }
  return {
    plan: (article) => (calls.push('plan'), all.plan(article)),
    write: (article, angle) => (calls.push(`write ${angle.story}`), all.write(article, angle)),
    review: (article, work) => (calls.push(`review ${work.angle.story}`), all.review(article, work)),
    fix: (article, work) => (calls.push(`fix ${work.angle.story}`), all.fix(article, work)),
    design: (article, work) => (calls.push(`design ${work.outline.caption}`), all.design(article, work)),
    readAloud: (text) => (calls.push(`readAloud ${text}`), all.readAloud(text)),
  }
}

const captions = async () =>
  (await library.readArticle(articleId))!.suggestions.map(({ caption }) => caption)

/** A step that waits until the test lets it go on. */
function gate() {
  let open = () => {}
  const opened = new Promise<void>((resolve) => (open = resolve))
  return { open, opened }
}

test('a complete run stores every Reel and leaves no work', async () => {
  const jobs = new ReelJobs(library, fakeSteps())
  await jobs.start(articleId)
  expect(await captions()).toEqual(['Eins', 'Zwei'])
  expect(jobs.isWorkingOn(articleId)).toBe(false)
  expect(await jobs.status(articleId)).toEqual({
    isCreating: false,
    plan: null,
    reels: {},
    planned: 2,
    ready: 2,
  })
  expect((await library.readWork(articleId))!.reels.map(({ work }) => work)).toEqual([null, null])
})

test('one failed Reel does not stop the others, and trying again keeps what is done', async () => {
  let fails = true
  const steps = fakeSteps({
    design: async (_, { outline }) => {
      if (outline.caption === 'Eins' && fails) throw new StepFailed('Zu viele Anfragen')
      return { scenes: [], cover: { headline: '', keyword: null, picture: null } }
    },
  })
  const jobs = new ReelJobs(library, steps)
  await jobs.start(articleId)
  expect(await captions()).toEqual(['Zwei'])
  expect((await jobs.status(articleId))!.reels).toEqual({
    '1-eins': { step: 'design', problems: 0, failure: 'Zu viele Anfragen' },
  })

  fails = false
  calls = []
  await jobs.start(articleId, '1-eins')
  expect(calls).toEqual(['design Eins'])
  expect(await captions()).toEqual(['Eins', 'Zwei'])
})

test('a plan that failed can be tried again', async () => {
  const failing = new ReelJobs(library, fakeSteps({ plan: async () => [] }))
  await failing.start(articleId)
  expect((await failing.status(articleId))!.plan?.failure).toStartWith('No story')
  const jobs = new ReelJobs(library, fakeSteps())
  await jobs.start(articleId)
  expect((await jobs.status(articleId))!.plan).toBeNull()
  expect(await captions()).toEqual(['Eins', 'Zwei'])
})

test('after a restart, the work is shown as interrupted and goes on from the last step', async () => {
  // The checks never end, as if the server was stopped in the middle.
  const reached = gate()
  let checks = 0
  const stopped = new ReelJobs(
    library,
    fakeSteps({
      review: () => {
        if (++checks === 2) reached.open()
        return new Promise(() => {})
      },
    }),
  )
  void stopped.start(articleId)
  await reached.opened
  expect((await stopped.status(articleId))!.reels['1-eins'].failure).toBeNull()

  const jobs = new ReelJobs(library, fakeSteps())
  const status = (await jobs.status(articleId))!
  expect(status.isCreating).toBe(false)
  expect(status.reels['1-eins']).toMatchObject({ step: 'review', failure: expect.stringContaining('restarted') })

  calls = []
  await jobs.start(articleId, '1-eins')
  expect(calls).toEqual(['review Eins', 'design Eins'])
  expect(await captions()).toEqual(['Eins'])
})

test('starting twice makes each Reel only once', async () => {
  const running = new Running()
  // As after a change in the code during development: another object, the same process.
  const [one, two] = [1, 2].map(() => new ReelJobs(library, fakeSteps(), running))
  await Promise.all([one.start(articleId), two.start(articleId)])
  await Promise.all([one.start(articleId, '1-eins'), two.start(articleId)])
  expect(calls.toSorted()).toEqual(
    ['design Eins', 'design Zwei', 'plan', 'review Eins', 'review Zwei', 'write Eins', 'write Zwei'],
  )
})

test('after three checks, the version with the fewest problems wins', async () => {
  const found: Record<string, Problem[]> = {
    Eins: [problem('a'), problem('b')],
    'Eins+': [problem('c')],
    'Eins++': [problem('d'), problem('e')],
  }
  const jobs = new ReelJobs(
    library,
    fakeSteps({ plan: async () => [angle('Eins')], review: async (_, { outline }) => found[outline.caption] }),
  )
  await jobs.start(articleId)
  const [suggestion] = (await library.readArticle(articleId))!.suggestions
  expect(suggestion).toMatchObject({ caption: 'Eins+', problems: ['c'] })
  expect(calls.filter((call) => call.startsWith('review'))).toHaveLength(3)
})

test('without a voice the Reel is still made', async () => {
  const design = async () => ({
    scenes: [createScene('on-camera', { script: 'Hallo' })],
    cover: { headline: '', keyword: null, picture: null },
  })
  await new ReelJobs(library, fakeSteps({ design })).start(articleId)
  expect(calls).toContain('readAloud Hallo')
  expect(await captions()).toEqual(['Eins', 'Zwei'])
})

test('whoever watches gets the status now and after changes, until they leave', async () => {
  const { open, opened } = gate()
  const running = new Running()
  const jobs = new ReelJobs(library, fakeSteps({ write: async (_, { story }) => (await opened, outline(story)) }), running)
  const work = jobs.start(articleId)

  const seen: Status[] = []
  const isWriting = gate()
  const leave = jobs.watch(articleId, (status) => {
    seen.push(status)
    if (status.planned === 2) isWriting.open()
  })
  const first = gate()
  const leaveEarly = jobs.watch(articleId, () => first.open())
  await first.opened
  leaveEarly()
  await isWriting.opened
  expect(seen.at(-1)).toMatchObject({ isCreating: true, planned: 2, ready: 0 })
  expect(Object.keys(seen.at(-1)!.reels)).toEqual(['1-eins', '2-zwei'])

  // Leaving does not stop the work.
  leave()
  expect(running.listeners.size).toBe(0)
  const count = seen.length
  open()
  await work
  expect(await captions()).toEqual(['Eins', 'Zwei'])
  expect(seen).toHaveLength(count)
})

test('for a second correction, the writer also gets its earlier version', async () => {
  const seen: string[][] = []
  const steps = fakeSteps({
    plan: async () => [angle('Eins')],
    review: async (_, { outline }) => [problem(`falsch: ${outline.caption}`)],
    fix: async (_, { outline, earlier }) => {
      seen.push(earlier.map(({ outline, problems }) => `${outline.caption}, ${problems[0].text}`))
      return { ...outline, caption: `${outline.caption}+` }
    },
  })
  await new ReelJobs(library, steps).start(articleId)
  expect(seen).toEqual([[], ['Eins, falsch: Eins']])
})

test('the test viewer is only asked about the first version', async () => {
  const seen: boolean[] = []
  const steps = fakeSteps({
    plan: async () => [angle('Eins')],
    review: async (_, { isFirst }) => (seen.push(isFirst), [problem('falsch')]),
  })
  await new ReelJobs(library, steps).start(articleId)
  expect(seen).toEqual([true, false, false])
})
