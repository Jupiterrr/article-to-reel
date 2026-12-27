import { randomUUID } from 'node:crypto'
import { mkdir, readdir, readFile, rename, rm, rmdir, writeFile } from 'node:fs/promises'
import { dirname, join, relative, sep } from 'node:path'
import type { S3Client } from './s3'

const isMissing = (error: unknown) => (error as NodeJS.ErrnoException).code === 'ENOENT'

/** Behaves like an S3 bucket, but keeps every object as a file in a folder. */
export class FakeS3Client implements S3Client {
  private readonly folder: string

  constructor(folder: string) {
    this.folder = folder
  }

  async putObject({ key, body }: Parameters<S3Client['putObject']>[0]) {
    const path = this.pathOf(key)
    await mkdir(dirname(path), { recursive: true })
    // Written under another name first, so nobody ever reads half a file.
    const temporary = `${path}.${randomUUID()}.tmp`
    try {
      await writeFile(temporary, body)
      await rename(temporary, path)
    } finally {
      await rm(temporary, { force: true })
    }
  }

  async getObject(key: string) {
    try {
      return new Uint8Array(await readFile(this.pathOf(key)))
    } catch (error) {
      if (isMissing(error)) return null
      throw error
    }
  }

  async deleteObject(key: string) {
    await rm(this.pathOf(key), { force: true })
    // S3 has no folders, so empty ones go too, but never the first level, such as "drafts".
    const folders = key.split('/').slice(0, -1)
    for (let depth = folders.length; depth > 1; depth--) {
      const folder = join(this.folder, ...folders.slice(0, depth))
      const isGone = await rmdir(folder).then(
        () => true,
        () => false, // Not empty
      )
      if (!isGone) return
    }
  }

  async listObjects(prefix: string) {
    // Only the folder part of the prefix is a folder on the disk.
    const folder = join(this.folder, prefix.slice(0, prefix.lastIndexOf('/') + 1))
    const entries = await readdir(folder, { recursive: true, withFileTypes: true }).catch(
      (error) => {
        if (isMissing(error)) return []
        throw error
      },
    )
    return entries
      .filter((entry) => entry.isFile() && !entry.name.endsWith('.tmp'))
      .map((entry) =>
        relative(this.folder, join(entry.parentPath, entry.name)).split(sep).join('/'),
      )
      .filter((key) => key.startsWith(prefix))
      .sort()
  }

  /** Keys come from requests, so they must not lead out of the folder. */
  private pathOf(key: string) {
    const isSafe = key.split('/').every((part) => /^[\w-][\w.-]*$/.test(part))
    if (!isSafe) throw new Error(`Invalid key: ${key}`)
    return join(this.folder, key)
  }
}
