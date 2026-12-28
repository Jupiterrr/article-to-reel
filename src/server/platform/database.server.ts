import { mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'
import { createClient } from '@libsql/client'
import { sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/libsql'
import { migrate } from 'drizzle-orm/libsql/migrator'
import * as schema from './schema'

const MIGRATIONS = `${process.cwd()}/drizzle`
const LONGEST_WAIT = 5000 // milliseconds, if another process is writing

/**
 * Opens the SQLite file and creates or updates its tables.
 * Do not use db.transaction(): it opens a second connection, and the ones that run at the same time
 * fail with "database is locked". db.batch() runs several statements together or not at all.
 */
export async function openDatabase(path: string) {
  await mkdir(dirname(path), { recursive: true })
  const client = createClient({ url: `file:${path}`, timeout: LONGEST_WAIT })
  const db = drizzle(client, { schema, casing: 'snake_case' })
  await db.run(sql`pragma journal_mode = wal`)
  await db.run(sql`pragma foreign_keys = on`)
  await migrate(db, { migrationsFolder: MIGRATIONS })
  return db
}

export type Database = Awaited<ReturnType<typeof openDatabase>>
