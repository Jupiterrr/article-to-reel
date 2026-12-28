import { createHash } from 'node:crypto'
import { and, asc, desc, eq, isNotNull, isNull, notExists, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/sqlite-core'
import type { Angle } from '../../shared/angle'
import type { Article } from '../../shared/article'
import { isMainStory, splitStories, storyChoices } from '../../shared/stories'
import type { StoredWork } from '../../shared/work'
import type { Picture, Speech } from '../../reel/format'
import type { Voice } from '../speech/speak.server'
import { openDatabase, type Database } from './database.server'
import { FakeS3Client } from './fakeS3.server'
import { importName, shortId, slug } from '../../shared/names'
import type { S3Client } from './s3'
import { articles, drafts, reels, speech } from './schema'
import type {
  ArticleSummary,
  BriefingStories,
  Draft,
  PlannedReel,
  SaveAnswer,
  StoredArticle,
  Suggestion,
} from '../../shared/types'

// Runs on the server only. The data is in SQLite, see schema.ts. The files are in the storage:
//
//   articles/<title>_<date>_<time>_<ending>/  one folder per PDF, shared by all its stories
//     source.pdf, pictures/
//   drafts/<short id>/pictures/               pictures the editor added to a draft
//   speech/<hash of text and voice>.mp3       scripts read aloud
//
// Files are stored before the row that points to them and deleted after it, so no row ever points
// to a missing file.

const pictureTypes: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
}

/** What is stored about the work on an article. */
export type ArticleWork = {
  plan: StoredWork | null
  reels: { id: string; work: StoredWork | null; isReady: boolean }[]
}

export class Library {
  private readonly s3: S3Client
  private readonly open: () => Promise<Database>
  private opened: Promise<Database> | null = null

  /** The database is opened when it is needed for the first time. */
  constructor(open: () => Promise<Database>, s3: S3Client) {
    this.open = open
    this.s3 = s3
  }

  private db() {
    this.opened ??= this.open().catch((error) => {
      this.opened = null // Tried again with the next request.
      throw error
    })
    return this.opened
  }

  /**
   * Stores a PDF with all its stories. Only the chosen one is used, the others can be chosen later.
   * Each has the text and the pictures of its own story only, so nothing else reaches the AI.
   */
  async importArticle(
    pdf: Uint8Array,
    article: Article,
    pictures: (Omit<Picture, 'url'> & { file: File })[],
    storyId: string,
  ): Promise<StoredArticle> {
    const stories = splitStories(article).filter(({ isExtra }) => !isExtra)
    if (!stories.some(({ id }) => id === storyId)) throw new Error(`No story ${storyId}`)

    const now = new Date()
    const importId = importName(article.title, now)
    const folder = `articles/${importId}`
    const stored = await Promise.all(
      pictures.map(async ({ file, ...picture }) => ({
        ...picture,
        url: await this.savePicture(folder, picture.id, file),
      })),
    )
    await this.s3.putObject({ key: `${folder}/source.pdf`, body: pdf })

    const rows = stories.map((story, position) => {
      const blockIds = new Set(story.article.blocks.map(({ id }) => id))
      return {
        id: importName(story.article.title, now),
        title: story.article.title,
        importId,
        importTitle: article.title,
        storyId: story.id,
        position,
        startedAt: story.id === storyId ? now.getTime() : null,
        article: story.article,
        pictures: stored.filter(({ id }) => blockIds.has(id)),
      }
    })
    const db = await this.db()
    await db.insert(articles).values(rows)
    return this.mustRead(rows.find((row) => row.storyId === storyId)!.id)
  }

  /** The stories of a briefing, for choosing another one. */
  async readBriefing(importId: string): Promise<BriefingStories | null> {
    const db = await this.db()
    const rows = await db
      .select()
      .from(articles)
      .where(eq(articles.importId, importId))
      .orderBy(asc(articles.position))
    if (!rows.length) return null
    return {
      id: importId,
      title: rows[0].importTitle,
      stories: rows.map(({ id, storyId, startedAt, article, pictures }) => {
        const [choice] = storyChoices(article)
        return {
          ...choice,
          id: storyId,
          pictureUrl: pictures.find((picture) => picture.id === choice.pictureId)?.url ?? null,
          articleId: startedAt === null ? null : id,
        }
      }),
    }
  }

  /** Starts to use another story. If it is used already, nothing changes. */
  async chooseStory(importId: string, storyId: string): Promise<StoredArticle> {
    const db = await this.db()
    const isStory = and(eq(articles.importId, importId), eq(articles.storyId, storyId))
    await db
      .update(articles)
      .set({ startedAt: Date.now() })
      .where(and(isStory, isNull(articles.startedAt)))
    const [row] = await db.select({ id: articles.id }).from(articles).where(isStory)
    if (!row) throw new Error(`No story ${storyId} in ${importId}`)
    return this.mustRead(row.id)
  }

  private async mustRead(id: string) {
    const stored = await this.readArticle(id)
    if (!stored) throw new Error(`No article ${id}`)
    return stored
  }

  /** Null for a story that nobody has chosen. */
  async readArticle(id: string): Promise<StoredArticle | null> {
    const db = await this.db()
    const [row] = await db
      .select()
      .from(articles)
      .where(and(eq(articles.id, id), isNotNull(articles.startedAt)))
    if (!row) return null
    const [storyCount, planned, made] = await Promise.all([
      db.$count(articles, eq(articles.importId, row.importId)),
      db.select().from(reels).where(eq(reels.articleId, id)).orderBy(asc(reels.position)),
      db
        .select({ id: drafts.id, reelId: drafts.reelId })
        .from(drafts)
        .where(eq(drafts.articleId, id)),
    ])
    const { importId, importTitle, storyId, startedAt, article, pictures } = row
    return {
      id,
      importedAt: startedAt!,
      article,
      pictures,
      ...(storyCount > 1 && {
        briefing: { id: importId, title: importTitle, storyId, storyCount },
      }),
      plan: planned.map(({ id, angle }) => ({ id, angle })),
      suggestions: planned.flatMap(({ suggestion }) => suggestion ?? []),
      selectedReelId: lastSelected(planned)?.id ?? null,
      drafts: Object.fromEntries(made.flatMap(({ id, reelId }) => (reelId ? [[reelId, id]] : []))),
    }
  }

  async readOverview(): Promise<{ articles: ArticleSummary[]; drafts: Draft[] }> {
    const db = await this.db()
    const [used, planned, made, own] = await Promise.all([
      db
        .select({
          id: articles.id,
          title: articles.title,
          importTitle: articles.importTitle,
          storyId: articles.storyId,
          startedAt: articles.startedAt,
        })
        .from(articles)
        .where(isNotNull(articles.startedAt))
        .orderBy(desc(articles.startedAt)),
      db
        .select({
          articleId: reels.articleId,
          angle: reels.angle,
          selectedAt: reels.selectedAt,
        })
        .from(reels)
        .where(isNotNull(reels.suggestion)),
      db
        .select({ articleId: drafts.articleId })
        .from(drafts)
        .where(isNotNull(drafts.articleId)),
      db.select().from(drafts).where(isNull(drafts.articleId)).orderBy(desc(drafts.updatedAt)),
    ])
    return {
      articles: used.map(({ id, title, importTitle, storyId, startedAt }) => {
        const finished = planned.filter(({ articleId }) => articleId === id)
        return {
          id,
          title,
          briefingTitle: isMainStory(storyId) ? null : importTitle,
          importedAt: startedAt!,
          reelCount: finished.length,
          selected: lastSelected(finished)?.angle.story ?? null,
          draftCount: made.filter(({ articleId }) => articleId === id).length,
        }
      }),
      drafts: own.map(draftFrom),
    }
  }

  /**
   * Deletes the Reels of an article and the drafts made from them, which could not be opened from
   * anywhere else. The story can be chosen again, as long as another one of the same PDF is used.
   * After the last one, the whole import goes.
   */
  async deleteArticle(id: string) {
    const db = await this.db()
    const [row] = await db
      .select({ importId: articles.importId })
      .from(articles)
      .where(eq(articles.id, id))
    if (!row) return
    const isImport = eq(articles.importId, row.importId)
    const other = alias(articles, 'other')
    const inUse = db
      .select({ id: other.id })
      .from(other)
      .where(and(eq(other.importId, row.importId), isNotNull(other.startedAt)))

    const [gone] = await db.batch([
      db.delete(drafts).where(eq(drafts.articleId, id)).returning({ id: drafts.id }),
      db.delete(reels).where(eq(reels.articleId, id)),
      db.update(articles).set({ startedAt: null, work: null }).where(eq(articles.id, id)),
      db.delete(articles).where(and(isImport, notExists(inUse))),
    ])
    await Promise.all(gone.map((draft) => this.deleteFolder(`drafts/${draft.id}/`)))
    // Speech stays: other Reels with the same text use the same file.
    if (!(await db.$count(articles, isImport))) await this.deleteFolder(`articles/${row.importId}/`)
  }

  async deleteDraft(id: string) {
    const db = await this.db()
    await db.delete(drafts).where(eq(drafts.id, id))
    await this.deleteFolder(`drafts/${id}/`)
  }

  private async deleteFolder(prefix: `${'articles' | 'drafts'}/${string}/`) {
    const keys = await this.s3.listObjects(prefix)
    await Promise.all(keys.map((key) => this.s3.deleteObject(key)))
  }

  /**
   * Gives every planned Reel a name, for example "2-tarifstreit-bei-vw". A plan is never replaced:
   * if there is one already, that is returned.
   */
  async savePlan(articleId: string, angles: Angle[]): Promise<PlannedReel[]> {
    const db = await this.db()
    const plan = angles.map((angle, i) => ({ id: `${i + 1}-${slug(angle.story)}`, angle }))
    const rows = plan.map((reel, position) => ({ ...reel, articleId, position }))
    try {
      // No second Reel can have the first place, so this stores all of them or none.
      await db.batch([
        db.insert(reels).values(rows),
        db.update(articles).set({ work: null }).where(eq(articles.id, articleId)),
      ])
      return plan
    } catch (error) {
      const earlier = await db
        .select({ id: reels.id, angle: reels.angle })
        .from(reels)
        .where(eq(reels.articleId, articleId))
        .orderBy(asc(reels.position))
      if (earlier.length) return earlier
      throw error
    }
  }

  /** A Reel is stored once. If it is there already, it stays. Its work is done then. */
  async saveSuggestion(articleId: string, suggestion: Suggestion) {
    const db = await this.db()
    await db
      .update(reels)
      .set({ suggestion: sql`coalesce(${reels.suggestion}, ${JSON.stringify(suggestion)})`, work: null })
      .where(isReel(articleId, suggestion.id))
  }

  /** Null if there is no such article. */
  async readWork(articleId: string): Promise<ArticleWork | null> {
    const db = await this.db()
    const [[row], planned] = await db.batch([
      db
        .select({ work: articles.work })
        .from(articles)
        .where(and(eq(articles.id, articleId), isNotNull(articles.startedAt))),
      db
        .select({
          id: reels.id,
          work: reels.work,
          isReady: sql<number>`${reels.suggestion} is not null`,
        })
        .from(reels)
        .where(eq(reels.articleId, articleId))
        .orderBy(asc(reels.position)),
    ])
    if (!row) return null
    return {
      plan: row.work,
      reels: planned.map((reel) => ({ ...reel, isReady: !!reel.isReady })),
    }
  }

  /** Without a Reel, it is the planning. */
  async saveWork(articleId: string, reelId: string | null, work: StoredWork) {
    const db = await this.db()
    if (reelId === null) {
      await db.update(articles).set({ work }).where(eq(articles.id, articleId))
    } else {
      await db
        .update(reels)
        .set({ work })
        .where(and(isReel(articleId, reelId), isNull(reels.suggestion)))
    }
  }

  /**
   * Remembers the editor's choice and starts a draft from it. Picking the same Reel again, also in
   * another window, leads to the draft that is already there. Returns the ID of the draft.
   */
  async selectReel(articleId: string, reelId: string): Promise<string> {
    const db = await this.db()
    const [found] = await db
      .select({ title: articles.title, suggestion: reels.suggestion })
      .from(reels)
      .innerJoin(articles, eq(articles.id, reels.articleId))
      .where(isReel(articleId, reelId))
    if (!found?.suggestion) throw new Error(`No Reel ${reelId} in ${articleId}`)
    const { scenes, cover, caption, problems } = found.suggestion
    const [, , [draft]] = await db.batch([
      db.update(reels).set({ selectedAt: Date.now() }).where(isReel(articleId, reelId)),
      db
        .insert(drafts)
        .values({
          id: shortId(),
          title: found.title,
          articleId,
          reelId,
          updatedAt: Date.now(),
          content: { scenes, pictures: [], music: null, cover, caption, problems, messages: [] },
        })
        .onConflictDoNothing(),
      db
        .select({ id: drafts.id })
        .from(drafts)
        .where(and(eq(drafts.articleId, articleId), eq(drafts.reelId, reelId))),
    ])
    return draft.id
  }

  /** A draft with the article it was made from. */
  async readDraft(id: string) {
    const db = await this.db()
    const [found] = await db
      .select({ draft: drafts, article: articles.article, pictures: articles.pictures })
      .from(drafts)
      .leftJoin(articles, eq(articles.id, drafts.articleId))
      .where(eq(drafts.id, id))
    if (!found) return null
    return {
      draft: draftFrom(found.draft),
      article: found.article,
      articlePictures: found.pictures ?? [],
    }
  }

  /**
   * `basedOn` is the `updatedAt` of the version that the editor opened or saved last, or null for a
   * new draft. It is only compared for equality, because clocks of two computers can differ.
   */
  async saveDraft(draft: Draft, basedOn: number | null): Promise<SaveAnswer> {
    const db = await this.db()
    const { id, title, articleId, reelId, updatedAt, savedBy = null, ...content } = draft
    const row = { title, articleId, reelId, updatedAt, savedBy, content }
    while (true) {
      const [stored] = await db
        .select({ updatedAt: drafts.updatedAt, savedBy: drafts.savedBy })
        .from(drafts)
        .where(eq(drafts.id, id))
      if (!stored) {
        if (basedOn !== null) return 'deleted'
        const { rowsAffected } = await db
          .insert(drafts)
          .values({ id, ...row })
          .onConflictDoNothing({ target: drafts.id })
        if (rowsAffected) return 'saved'
        continue
      }
      if (savedBy && stored.savedBy === savedBy) {
        // Two saves of one page can overtake each other, for example when it closes.
        if (stored.updatedAt > updatedAt) return 'saved'
      } else if (stored.updatedAt !== basedOn) return 'changed'
      // Only if nobody has saved since it was read. Otherwise it is compared again.
      const { rowsAffected } = await db
        .update(drafts)
        .set(row)
        .where(
          and(
            eq(drafts.id, id),
            eq(drafts.updatedAt, stored.updatedAt),
            sql`${drafts.savedBy} is ${stored.savedBy}`,
          ),
        )
      if (rowsAffected) return 'saved'
    }
  }

  addPicture(draftId: string, pictureId: string, file: File) {
    return this.savePicture(`drafts/${draftId}`, pictureId, file)
  }

  /** Returns the address of the picture. */
  private async savePicture(folder: string, id: string, file: File) {
    const ending = pictureTypes[file.type]
    if (!ending) throw new Error(`Pictures of type ${file.type} are not supported`)
    const key = `${folder}/pictures/${id}.${ending}`
    await this.s3.putObject({ key, body: new Uint8Array(await file.arrayBuffer()) })
    return `/files/${key}`
  }

  async readSpeech(text: string, voice: Voice): Promise<Speech | null> {
    const db = await this.db()
    const [row] = await db.select().from(speech).where(eq(speech.id, speechId(text, voice)))
    if (!row) return null
    const { id, ...stored } = row
    return stored
  }

  async saveSpeech(
    text: string,
    voice: Voice,
    { audio, seconds, wordStarts }: { audio: Uint8Array } & Pick<Speech, 'seconds' | 'wordStarts'>,
  ): Promise<Speech> {
    const id = speechId(text, voice)
    const key = `speech/${id}.mp3`
    await this.s3.putObject({ key, body: audio })
    const stored = { text, url: `/files/${key}`, seconds, wordStarts }
    const db = await this.db()
    await db
      .insert(speech)
      .values({ id, ...stored })
      .onConflictDoUpdate({ target: speech.id, set: stored })
    return stored
  }

  /** Only pictures and speech can be opened by their address. */
  async readMedia(key: string) {
    if (/^speech\/[^/]+\.mp3$/.test(key)) {
      const body = await this.s3.getObject(key)
      return body && { type: 'audio/mpeg', body }
    }
    const [type] =
      Object.entries(pictureTypes).find(([, ending]) => key.endsWith(`.${ending}`)) ?? []
    if (!type || !/\/pictures\/[^/]+$/.test(key)) return null
    const body = await this.s3.getObject(key)
    return body && { type, body }
  }
}

const isReel = (articleId: string, reelId: string) =>
  and(eq(reels.articleId, articleId), eq(reels.id, reelId))

function draftFrom({ content, savedBy, ...row }: typeof drafts.$inferSelect): Draft {
  return { ...row, ...(savedBy !== null && { savedBy }), ...content }
}

/** The one the editor picked last. */
const lastSelected = <T extends { selectedAt: number | null }>(all: T[]) =>
  all
    .filter(({ selectedAt }) => selectedAt !== null)
    .toSorted((a, b) => b.selectedAt! - a.selectedAt!)[0] ?? null

const speechId = (text: string, { model, voice }: Voice) =>
  createHash('sha256').update(JSON.stringify([model, voice, text])).digest('hex').slice(0, 24)

const DATA = `${process.cwd()}/__data__`

export const library = new Library(() => openDatabase(`${DATA}/app.db`), new FakeS3Client(DATA))
