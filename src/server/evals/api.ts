import { readdir, readFile, rename, writeFile } from 'node:fs/promises'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import type { Picture } from '../../reel/format'
import {
  ratingsSchema,
  scoreOf,
  type EvalArticle,
  type EvalReel,
  type Ratings,
  type Round,
} from '../../shared/evalRound'

// Reads and saves the human eval. Only the page /evals uses it, and that exists only in development.

const FOLDER = `${process.cwd()}/evals`
const ROUNDS = `${FOLDER}/rounds`

async function readJson<T>(path: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(path, 'utf8'))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw error
  }
}

async function writeJson(path: string, data: unknown) {
  await writeFile(`${path}.tmp`, `${JSON.stringify(data, null, 2)}\n`)
  await rename(`${path}.tmp`, path)
}

const readRound = (round: number) => readJson<Round>(`${ROUNDS}/${round}/round.json`)
const readRatings = async (round: number) =>
  (await readJson<Ratings>(`${ROUNDS}/${round}/ratings.json`)) ?? {}

async function readScores() {
  const names = await readdir(ROUNDS).catch(() => [])
  const numbers = names.map(Number).filter(Boolean)
  const scores = await Promise.all(
    numbers.map(async (number) => {
      const round = await readRound(number)
      return round ? [scoreOf(round, await readRatings(number))] : []
    }),
  )
  return scores.flat().sort((a, b) => b.round - a.round)
}

/** As a data: URL, so no address of the app is needed for it. */
async function loadMedia(round: number, name: string) {
  const type = name.endsWith('.mp3') ? 'audio/mpeg' : 'image/jpeg'
  return `data:${type};base64,${await readFile(`${ROUNDS}/${round}/media/${name}`, 'base64')}`
}

const loadPictures = (round: number, pictures: Picture[]) =>
  Promise.all(
    pictures.map(async (picture) => ({ ...picture, url: await loadMedia(round, picture.url) })),
  )

async function withMedia(round: number, reel: EvalReel): Promise<EvalReel> {
  return {
    ...reel,
    pictures: await loadPictures(round, reel.pictures),
    scenes: await Promise.all(
      reel.scenes.map(async (scene) =>
        scene.speech
          ? { ...scene, speech: { ...scene.speech, url: await loadMedia(round, scene.speech.url) } }
          : scene,
      ),
    ),
  }
}

/** The scores of all rounds, the newest first. */
export const askForScores = createServerFn().handler(readScores)

export const askForRound = createServerFn()
  .validator(z.object({ round: z.number().int().positive() }))
  .handler(async ({ data }) => {
    const round = await readRound(data.round)
    if (!round) return null
    const reels = await Promise.all(round.reels.map((reel) => withMedia(data.round, reel)))
    return { reels, ratings: await readRatings(data.round) }
  })

/** The whole article of a Reel. It is only loaded when someone wants to read it. */
export const askForArticle = createServerFn()
  .validator(z.object({ round: z.number().int().positive(), reel: z.string().regex(/^\d+$/) }))
  .handler(async ({ data: { round, reel } }) => {
    const stored = await readJson<EvalArticle>(`${ROUNDS}/${round}/articles/${reel}.json`)
    return stored && { ...stored, pictures: await loadPictures(round, stored.pictures) }
  })

/** Saves the ratings, and the scores of all rounds for the commit. Returns the scores. */
export const saveRatings = createServerFn({ method: 'POST' })
  .validator(z.object({ round: z.number().int().positive(), ratings: ratingsSchema }))
  .handler(async ({ data: { round, ratings } }) => {
    if (!(await readRound(round))) throw new Error(`No round ${round}`)
    await writeJson(`${ROUNDS}/${round}/ratings.json`, ratings)
    const scores = await readScores()
    // Only numbers. The comments may quote articles behind the paywall.
    await writeJson(
      `${FOLDER}/human-scores.json`,
      scores.filter(({ rated }) => rated > 0),
    )
    return scores
  })
