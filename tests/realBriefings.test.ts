import { describe, expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { storyChoices } from '../src/article/stories'
import { readPdf } from './readPdf'

// Real articles are not ours to publish, so they and the expected stories stay on our computer.
// Without them, this test is skipped.
const list = join(import.meta.dir, '../local/briefings.json')
const expected: Record<string, string[]> = existsSync(list)
  ? JSON.parse(readFileSync(list, 'utf8'))
  : {}

describe.skipIf(!existsSync(list))('real PDFs', () => {
  for (const [file, stories] of Object.entries(expected)) {
    test(file, async () => {
      const article = await readPdf(join(import.meta.dir, '../..', file))
      expect(storyChoices(article).map(({ title }) => title)).toEqual(stories)
    }, 30_000)
  }
})
