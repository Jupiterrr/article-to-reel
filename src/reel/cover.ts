import { z } from 'zod'
import { mainText, type Scene } from './format'

/** The still picture on the profile page. It is not part of the video, so it has a text of its own. */
export const coverSchema = z.object({
  headline: z.string(),
  /** Words of the headline that stand out. */
  keyword: z.string().nullable(),
  picture: z
    .object({
      id: z.string(),
      /** The most important spot in percent from the top left. */
      focus: z.object({ x: z.number(), y: z.number() }).nullable(),
    })
    .nullable(),
  /** The headline was edited after the fact check. */
  changed: z.boolean().optional(),
})
export type Cover = z.infer<typeof coverSchema>

/** A cover made from the opening, whose text has been checked. For Reels that have no cover of their own. */
export function coverFrom(scenes: Scene[]): Cover {
  const opening = scenes[0]
  if (!opening) return { headline: '', keyword: null, picture: null }
  const headline = firstSentence(mainText(opening))
  const picture = scenes.find((scene) => scene.picture)?.picture
  const marked = opening.keyword?.text
  return {
    headline,
    keyword: marked && headline.includes(marked) ? marked : longestWord(headline),
    picture: picture ? { id: picture.id, focus: picture.focus } : null,
  }
}

const SHORTEST_SENTENCE = 12

/** Written with a period, often before a noun. */
const abbreviations = new Set(
  `abs art bzw ca dr etc evtl ggf inkl jh jhd max min mind mio mrd nr prof rd sog st str tel tsd usw vgl
  jan feb apr jun jul aug sep sept okt nov dez`.split(/\s+/),
)

/**
 * The first sentence, or all of the text if its end is not clear. German nouns start with a capital
 * letter, so "4 Mrd. Euro", "am 3. Oktober" and "z. B. Berlin" look like the end of a sentence.
 */
function firstSentence(text: string) {
  for (const { index } of text.matchAll(/[.?!](?=\s+\p{Lu}|$)/gu)) {
    if (index < SHORTEST_SENTENCE) continue
    const word = text.slice(0, index).match(/[\p{L}\d]+$/u)?.[0] ?? ''
    const isUnclear =
      text[index] === '.' &&
      (/\d$/.test(word) || word.length === 1 || abbreviations.has(word.toLowerCase()))
    if (!isUnclear) return text.slice(0, index + 1)
  }
  return text
}

const longestWord = (text: string) =>
  text.match(/[\p{L}\d-]+/gu)?.reduce((longest, word) => (word.length > longest.length ? word : longest)) ??
  null
