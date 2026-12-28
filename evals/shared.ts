import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { parseArgs } from 'node:util'
import { models } from '../src/server/platform/model.server'
import type { Article } from '../src/shared/article'

process.loadEnvFile('.env')

export function options() {
  const { values } = parseArgs({
    options: {
      articles: { type: 'string', default: 'evals/articles' },
      cases: { type: 'string', default: 'evals/cases/seestadt.json' },
      only: { type: 'string', default: '' },
      runs: { type: 'string', default: '1' },
      out: { type: 'string', default: `evals/output/${basename(process.argv[1], '.ts')}.json` },
      prompt: { type: 'string' },
      reels: { type: 'string', default: '2' }, // Per article
      // Results of an earlier run: its plans are used again, to compare writers
      plans: { type: 'string' },
      // The same models as in the app
      model: { type: 'string', default: models().writer },
      checker: { type: 'string', default: models().checker },
    },
  })
  return {
    ...values,
    runs: Number(values.runs),
    reels: Number(values.reels),
    instructions: values.prompt && readFileSync(values.prompt, 'utf8'),
  }
}

export const readJson = <T>(path: string) => JSON.parse(readFileSync(path, 'utf8')) as T

export function save(path: string, data: unknown) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, typeof data === 'string' ? data : JSON.stringify(data, null, 2))
}

/** `only` is a list of name parts, separated by commas. */
export function loadArticles(folder: string, only = '') {
  const parts = only.split(',')
  return readdirSync(folder)
    .filter((file) => file.endsWith('.json') && parts.some((part) => file.includes(part)))
    .map((file) => ({ name: file.slice(0, -5), article: readJson<Article>(join(folder, file)) }))
}

export const share = (part: number, all: number) =>
  `${part} of ${all} (${all ? Math.round((100 * part) / all) : 0} %)`

/**
 * Runs a few requests at a time and tries a failed one once more.
 * What fails twice is reported and left out, so one error does not waste a whole run.
 */
export async function inParallel<T, R>(items: T[], work: (item: T) => Promise<R>, limit = 3) {
  const results: R[] = []
  const errors: string[] = []
  const queue = items.values()
  await Promise.all(
    Array.from({ length: limit }, async () => {
      for (const item of queue) {
        try {
          results.push(await work(item).catch(() => work(item)))
        } catch (error) {
          errors.push(error instanceof Error ? error.message : String(error))
        }
      }
    }),
  )
  if (errors.length) {
    console.log(`NOT TESTED   ${share(errors.length, items.length)}: ${errors[0]}`)
    process.exitCode = 1
  }
  return results
}
