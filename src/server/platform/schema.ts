import { integer, primaryKey, real, sqliteTable, text, unique } from 'drizzle-orm/sqlite-core'
import type { Angle } from '../../shared/angle'
import type { Article } from '../../shared/article'
import type { StoredWork } from '../../shared/work'
import type { Picture } from '../../reel/format'
import type { Draft, Suggestion } from '../../shared/types'

// The tables. After a change: npm run db:generate, and commit the new file in drizzle/.

/** Every story of an imported PDF. A single article is one story. */
export const articles = sqliteTable(
  'articles',
  {
    id: text().primaryKey(),
    title: text().notNull(),
    /** The same for all stories of one PDF, and the name of the folder with its files. */
    importId: text().notNull(),
    importTitle: text().notNull(),
    storyId: text().notNull(),
    /** Its place in the PDF. */
    position: integer().notNull(),
    /** When the editor chose the story, in milliseconds. Null until then. */
    startedAt: integer(),
    article: text({ mode: 'json' }).$type<Article>().notNull(),
    pictures: text({ mode: 'json' }).$type<Picture[]>().notNull(),
    /** The planning, while it runs or after it failed. */
    work: text({ mode: 'json' }).$type<StoredWork>(),
  },
  (table) => [unique().on(table.importId, table.storyId)],
)

const articleId = () => text().references(() => articles.id, { onDelete: 'cascade' })

/** Every planned Reel, from the plan to the choice of the editor. */
export const reels = sqliteTable(
  'reels',
  {
    articleId: articleId().notNull(),
    id: text().notNull(),
    /** Its place in the plan. */
    position: integer().notNull(),
    angle: text({ mode: 'json' }).$type<Angle>().notNull(),
    /** Null before the work starts and when the Reel is finished. */
    work: text({ mode: 'json' }).$type<StoredWork>(),
    /** The finished Reel as the AI made it. It is never changed. */
    suggestion: text({ mode: 'json' }).$type<Suggestion>(),
    /** When the editor picked it last, in milliseconds. */
    selectedAt: integer(),
  },
  (table) => [
    primaryKey({ columns: [table.articleId, table.id] }),
    // So an article cannot get a second plan.
    unique().on(table.articleId, table.position),
  ],
)

export type DraftContent = Omit<
  Draft,
  'id' | 'title' | 'articleId' | 'reelId' | 'updatedAt' | 'savedBy'
>

/** The editor's version of a Reel, or a Reel made from nothing. */
export const drafts = sqliteTable(
  'drafts',
  {
    id: text().primaryKey(),
    title: text().notNull(),
    articleId: articleId(),
    reelId: text(),
    updatedAt: integer().notNull(),
    savedBy: text(),
    content: text({ mode: 'json' }).$type<DraftContent>().notNull(),
  },
  (table) => [
    // One draft per Reel. Drafts without an article do not count, because null is never equal.
    unique().on(table.articleId, table.reelId),
  ],
)

/** Scripts read aloud, each created only once. */
export const speech = sqliteTable('speech', {
  /** Made from the text and the voice. Also the name of the file. */
  id: text().primaryKey(),
  text: text().notNull(),
  url: text().notNull(),
  seconds: real().notNull(),
  wordStarts: text({ mode: 'json' }).$type<number[]>().notNull(),
})
