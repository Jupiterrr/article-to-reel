import { afterEach, beforeEach, expect, test } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Angle } from '../src/shared/angle'
import { isPicture, type Article } from '../src/shared/article'
import { openDatabase, type Database } from '../src/server/platform/database.server'
import { FakeS3Client } from '../src/server/platform/fakeS3.server'
import { Library } from '../src/server/platform/library.server'
import { articles, drafts, reels } from '../src/server/platform/schema'
import { fixture, readPdf } from './readPdf'

let folder: string
let s3: FakeS3Client
let db: Database
let library: Library

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'article-to-reel-'))
  s3 = new FakeS3Client(join(folder, 'files'))
  db = await openDatabase(join(folder, 'app.db'))
  library = new Library(async () => db, s3)
})
afterEach(async () => {
  db.$client.close()
  await rm(folder, { recursive: true, force: true })
})

/** Nothing is left, neither rows nor files. */
async function expectNothing() {
  for (const table of [articles, reels, drafts]) expect(await db.$count(table)).toBe(0)
  expect(await s3.listObjects('')).toEqual([])
}

const store = (article: Article, storyId = 'main') =>
  library.importArticle(
    new Uint8Array([1]),
    article,
    article.blocks.filter(isPicture).map(({ id, caption }) => ({
      id,
      name: caption,
      file: new File([id], `${id}.jpg`, { type: 'image/jpeg' }),
    })),
    storyId,
  )

const storyId = async (briefingId: string, title: string) =>
  (await library.readBriefing(briefingId))!.stories.find((story) => story.title === title)!.id

test('a single article is stored with its files', async () => {
  const stored = await store(await readPdf(fixture('article')))
  expect(stored.briefing).toBeUndefined()
  expect(await s3.listObjects('')).toEqual([
    stored.pictures[0].url.replace('/files/', ''),
    expect.stringMatching(/^articles\/[^/]+\/source\.pdf$/),
  ])
})

test('of a briefing, only the chosen story becomes the article', async () => {
  const main = await store(await readPdf(fixture('briefing')))
  expect(main.article.title).toBe('Musterhausen baut die längste Brücke des Landes')
  expect(main.pictures.map(({ name }) => name)).toEqual(['Entwurf der Brücke'])
  expect(main.briefing).toMatchObject({ storyId: 'main', storyCount: 3 })
  expect(JSON.stringify(main.article)).not.toContain('Buckelwal')
})

test('another story of a stored briefing can be used, but only once', async () => {
  const main = await store(await readPdf(fixture('briefing')))
  const briefingId = main.briefing!.id
  const whaleId = await storyId(briefingId, 'Ein Wal im Hafen')

  const whale = await library.chooseStory(briefingId, whaleId)
  expect(whale.pictures.map(({ name }) => name)).toEqual(['Der Wal am Kai'])
  expect((await library.chooseStory(briefingId, whaleId)).id).toBe(whale.id)

  const { stories } = (await library.readBriefing(briefingId))!
  expect(stories.map(({ articleId }) => articleId)).toEqual([main.id, whale.id, null])
  expect(await s3.listObjects('')).toHaveLength(5) // PDF and four pictures, once

  const { articles } = await library.readOverview()
  expect(articles).toHaveLength(2) // Without the story nobody has chosen
  expect(articles.find(({ id }) => id === main.id)?.briefingTitle).toBeNull()
  expect(articles.find(({ id }) => id === whale.id)?.briefingTitle).toBe(main.article.title)
})

test('the pictures of a story can be opened', async () => {
  const { pictures } = await store(await readPdf(fixture('briefing')))
  const file = await library.readMedia(pictures[0].url.replace('/files/', ''))
  expect(new TextDecoder().decode(file!.body)).toBe('img1')
})

test('a briefing goes with the last article made from it', async () => {
  const main = await store(await readPdf(fixture('briefing')))
  const briefingId = main.briefing!.id
  const whale = await library.chooseStory(briefingId, await storyId(briefingId, 'Ein Wal im Hafen'))

  await library.deleteArticle(main.id)
  expect(await library.readBriefing(briefingId)).not.toBeNull()
  expect(await library.readArticle(whale.id)).not.toBeNull()

  await library.deleteArticle(whale.id)
  await expectNothing()
})

test('drafts are deleted with their article and keep the title of the story', async () => {
  const main = await store(await readPdf(fixture('briefing')))
  const briefingId = main.briefing!.id
  const whale = await library.chooseStory(briefingId, await storyId(briefingId, 'Ein Wal im Hafen'))
  const angle = { story: 'Der Wal' } as Angle
  const [reel] = await library.savePlan(whale.id, [angle])
  await library.saveSuggestion(whale.id, { ...reel, createdAt: 0, scenes: [], caption: '', problems: [] })
  const draftId = await library.selectReel(whale.id, reel.id)
  expect((await library.readDraft(draftId))?.draft.title).toBe('Ein Wal im Hafen')

  await library.deleteArticle(whale.id)
  expect(await library.readDraft(draftId)).toBeNull()
  expect(await library.readArticle(main.id)).not.toBeNull()
})

test('an unknown story is refused', async () => {
  const main = await store(await readPdf(fixture('briefing')))
  expect(library.chooseStory(main.briefing!.id, 'p999')).rejects.toThrow('No story')
})

const angle = { story: 'Der Wal', hook: 'Ein Wal!' } as Angle

/** An article with one finished Reel. */
async function withReel() {
  const { id } = await store(await readPdf(fixture('article')))
  const [reel] = await library.savePlan(id, [angle])
  const suggestion = { ...reel, createdAt: 1, scenes: [], caption: 'Eins', problems: [] }
  await library.saveSuggestion(id, suggestion)
  return { id, suggestion }
}

test('saving a plan or a Reel again keeps the first one', async () => {
  const { id, suggestion } = await withReel()
  const again = await library.savePlan(id, [{ ...angle, story: 'Etwas anderes' }])
  expect(again[0].angle.story).toBe('Der Wal')
  await library.saveSuggestion(id, { ...suggestion, caption: 'Zwei' })
  expect((await library.readArticle(id))!.suggestions.map(({ caption }) => caption)).toEqual(['Eins'])
})

test('two windows that pick the same Reel get the same draft', async () => {
  const { id, suggestion } = await withReel()
  const picks = await Promise.all([1, 2, 3].map(() => library.selectReel(id, suggestion.id)))
  expect(new Set(picks).size).toBe(1)
  expect(await db.$count(drafts)).toBe(1)
})

test('two windows that choose the same story get the same article', async () => {
  const main = await store(await readPdf(fixture('briefing')))
  const briefingId = main.briefing!.id
  const whaleId = await storyId(briefingId, 'Ein Wal im Hafen')
  const chosen = await Promise.all([1, 2, 3].map(() => library.chooseStory(briefingId, whaleId)))
  expect(new Set(chosen.map(({ id }) => id)).size).toBe(1)
  expect((await library.readOverview()).articles).toHaveLength(2)

  // Once deleted, the story can be used again, without its old Reels.
  await library.savePlan(chosen[0].id, [angle])
  await library.deleteArticle(chosen[0].id)
  expect(await library.readArticle(chosen[0].id)).toBeNull()
  expect((await library.readOverview()).articles).toHaveLength(1)
  expect((await library.chooseStory(briefingId, whaleId)).plan).toEqual([])
})

test('a draft is saved whatever the clocks say, but never over the work of another window', async () => {
  const { id, suggestion } = await withReel()
  const { draft } = (await library.readDraft(await library.selectReel(id, suggestion.id)))!
  const opened = draft.updatedAt
  const edit = (savedBy: string, updatedAt: number, caption: string) =>
    library.saveDraft({ ...draft, savedBy, updatedAt, caption }, opened)
  const caption = async () => (await library.readDraft(draft.id))!.draft.caption

  // The clock of this browser is far behind.
  expect(await edit('a', 1000, 'Erste')).toBe('saved')
  expect(await edit('a', 2000, 'Zweite')).toBe('saved')
  // An older save that arrives late changes nothing.
  expect(await edit('a', 1500, 'Zu spät')).toBe('saved')
  expect(await caption()).toBe('Zweite')
  // Another window that opened the draft before these changes.
  expect(await edit('b', opened + 9999, 'Fremd')).toBe('changed')
  expect(await caption()).toBe('Zweite')
})

test('a deleted draft does not come back', async () => {
  const { id, suggestion } = await withReel()
  const { draft } = (await library.readDraft(await library.selectReel(id, suggestion.id)))!
  await library.deleteArticle(id)
  expect(await library.saveDraft({ ...draft, savedBy: 'a' }, draft.updatedAt)).toBe('deleted')
  await expectNothing()
  // A new draft is not stored yet and can be saved.
  expect(await library.saveDraft({ ...draft, id: 'new', articleId: null }, null)).toBe('saved')
})

test('two saves at once: one page wins and the other one is told', async () => {
  const { id, suggestion } = await withReel()
  const { draft } = (await library.readDraft(await library.selectReel(id, suggestion.id)))!
  const save = (savedBy: string) =>
    library.saveDraft({ ...draft, savedBy, updatedAt: draft.updatedAt + 1 }, draft.updatedAt)
  expect((await Promise.all([save('a'), save('b')])).toSorted()).toEqual(['changed', 'saved'])
})

test('two plans at once: all get the first one', async () => {
  const { id } = await store(await readPdf(fixture('article')))
  const plans = await Promise.all(
    ['Eins', 'Zwei', 'Drei'].map((story) =>
      library.savePlan(id, [{ ...angle, story }, { ...angle, story: `${story} B` }]),
    ),
  )
  expect(plans[1]).toEqual(plans[0])
  expect(plans[2]).toEqual(plans[0])
  expect((await library.readArticle(id))!.plan).toEqual(plans[0])
})

test('an unknown story is not imported at all', async () => {
  const article = await readPdf(fixture('briefing'))
  await expect(store(article, 'p999')).rejects.toThrow('No story')
  await expectNothing()
})

test('speech is stored once for each text and voice', async () => {
  const voice = { model: 'm', voice: 'v' }
  const audio = new Uint8Array([1])
  const saved = await library.saveSpeech('Hallo', voice, { audio, seconds: 1.5, wordStarts: [0, 0.4] })
  expect(await library.readSpeech('Hallo', voice)).toEqual(saved)
  expect(await library.readSpeech('Hallo', { ...voice, voice: 'w' })).toBeNull()
  expect((await library.readMedia(saved.url.replace('/files/', '')))?.type).toBe('audio/mpeg')
})
