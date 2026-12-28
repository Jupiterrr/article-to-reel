import { isPicture, type Article } from '../../../shared/article'
import type { Outline, OutlineScene } from '../outlineSchema'

/** For picture stories. The prompt asks for 15 words, but a little more is still readable. */
const defaultLimits = { scenes: [5, 7], words: 18 }

const MOST_FIGURES = 2 // per scene
const MOST_WITH_FIGURES = 3 // scenes per Reel

/** Everything that code can decide reliably. The AI check only looks at the meaning. */
export function checkScene(
  scene: OutlineScene,
  { title, blocks }: Article,
  maxWords = defaultLimits.words,
): string[] {
  const problems: string[] = []
  const cited = blocks.filter(({ id }) => scene.sources.includes(id))
  const citedText = cited.map((block) => (isPicture(block) ? block.caption : block.text)).join(' ')

  if (!scene.text.trim()) problems.push('Scene has no text')
  if (scene.text.split(/\s+/).length > maxWords && scene.layout !== 'quote') {
    problems.push(`More than ${maxWords} words`)
  }
  if (scene.layout !== 'quote' && figuresIn(scene.text).length > MOST_FIGURES) {
    problems.push(`More than ${MOST_FIGURES} figures in one scene`)
  }
  if (/#\w|\p{Extended_Pictographic}/u.test(scene.text)) problems.push('Emoji or hashtag')
  if (scene.emphasis && !scene.text.includes(scene.emphasis)) {
    problems.push('Highlight is not part of the text')
  }
  if (!scene.sources.length) problems.push('No source')
  for (const id of scene.sources) {
    if (!blocks.some((block) => block.id === id)) problems.push(`Unknown source ${id}`)
  }
  if (scene.pictureId && !blocks.some((b) => isPicture(b) && b.id === scene.pictureId)) {
    problems.push(`Unknown picture ${scene.pictureId}`)
  }

  if (scene.layout === 'quote') {
    if (!scene.speaker) problems.push('Quote without a speaker')
    if (!plain(citedText).includes(plain(scene.text))) {
      problems.push('Quote is not word for word in the source')
    }
  }

  const known = numbersIn(`${title} ${citedText}`)
  for (const number of numbersIn(scene.text)) {
    if (!known.has(number)) problems.push(`Number ${number} is not in the source`)
  }
  return problems
}

export function checkOutline(outline: Outline, article: Article, limits = defaultLimits) {
  const general: string[] = []
  const { scenes, caption } = outline
  const [least, most] = limits.scenes
  if (scenes.length < least || scenes.length > most) {
    general.push(`${scenes.length} scenes, not ${least} to ${most}`)
  }
  if (!caption.trim()) general.push('No caption')
  if (scenes.filter(({ text }) => figuresIn(text).length).length > MOST_WITH_FIGURES) {
    general.push(`More than ${MOST_WITH_FIGURES} scenes with figures`)
  }
  const pictures = scenes.flatMap(({ pictureId }) => pictureId ?? [])
  if (new Set(pictures).size < pictures.length) general.push('Same picture used twice')
  return { general, scenes: scenes.map((scene) => checkScene(scene, article, limits.words)) }
}

/** Compares wording only: ignores quotation marks, dashes, spacing and the final full stop. */
const plain = (text: string) =>
  text
    .replace(/[„“”"»«‚‘’']/g, '')
    .replace(/[–—‑]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.…]+$/, '')

/** Figures a viewer has to take in. Years and dates are easy to read. */
const figuresIn = (text: string) =>
  text
    .replace(/\b\d{1,2}\. ?(?=\p{Lu})/gu, '')
    .replace(/\b(?:19|20)\d{2}\b(?![.,]\d)/g, '')
    .match(/\d+(?:[.,]\d+)*/g) ?? []

const numberWords = 'null eins zwei drei vier fünf sechs sieben acht neun zehn elf zwölf'.split(' ')

/** Numbers as digits, so "elf Prozent" and "11 Prozent" count as the same. */
function numbersIn(text: string) {
  const digits = text.match(/\d+(?:[.,]\d+)*/g) ?? []
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? []
  return new Set([
    ...(/halbier|hälfte/i.test(text) ? ['50'] : []),
    ...digits.map((number) => number.replace(/\.(?=\d{3}\b)/g, '')),
    ...words
      .map((word) => numberWords.indexOf(word))
      .filter((i) => i >= 0)
      .map(String),
  ])
}
