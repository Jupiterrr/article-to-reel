import { isPicture, type Article, type Block } from './article'

/** One contribution of a briefing. */
export type Story = {
  /** "main", or the ID of the heading it starts with. */
  id: string
  article: Article
  /** Dates, gift adverts and the table of contents are no material for a Reel. */
  isExtra: boolean
}

/** What the editor needs to choose a story. */
export type StoryChoice = {
  id: string
  title: string
  teaser: string
  words: number
  pictureId: string | null
}

const MAIN = 'main'
const SHORT_STORY = 150 // words

/**
 * Splits a briefing into its main article and the contributions after it. A single article comes
 * back as one story, because its headings are all on a lower level.
 */
export function splitStories(article: Article): Story[] {
  const stories = [{ id: MAIN, title: article.title, blocks: [] as Block[] }]
  for (const block of article.blocks) {
    if (block.type === 'heading' && block.level === 2) {
      stories.push({ id: block.id, title: block.text, blocks: [] })
    } else stories.at(-1)!.blocks.push(block)
  }
  return stories
    .filter(({ blocks }) => blocks.length > 0)
    .map(({ id, ...story }) => ({ id, article: story, isExtra: id !== MAIN && isExtra(story) }))
}

/** The stories an editor can choose from, the main article first. */
export function storyChoices(article: Article): StoryChoice[] {
  return splitStories(article)
    .filter(({ isExtra }) => !isExtra)
    .map(({ id, article: { title, blocks } }) => ({
      id,
      title,
      teaser: teaserOf(blocks),
      words: countWords(blocks),
      pictureId: blocks.find(isPicture)?.id ?? null,
    }))
}

export const isMainStory = (id: string) => id === MAIN

/** A short story has no material for four Reels. */
export const mostReels = ({ blocks }: Article) => (countWords(blocks) < SHORT_STORY ? 2 : 4)

function isExtra({ title, blocks }: Article) {
  if (/^(Unsere Highlights|Termine der Woche)/.test(title)) return true
  // Both must fit, so a story about presents is not taken for an advert.
  return /schenk/i.test(title) && textsOf(blocks).some((text) => text.includes('Pioneer'))
}

/** The first sentence that says something. "Guten Morgen," does not. */
function teaserOf(blocks: Block[]) {
  const text = textsOf(blocks).find((text) => text.length > 40) ?? textsOf(blocks)[0] ?? ''
  const sentences = new Intl.Segmenter('de', { granularity: 'sentence' }).segment(text)
  return [...sentences][0]?.segment.trim() ?? ''
}

const textsOf = (blocks: Block[]) => blocks.flatMap((block) => (isPicture(block) ? [] : [block.text]))

const countWords = (blocks: Block[]) =>
  textsOf(blocks).reduce((sum, text) => sum + text.split(/\s+/).filter(Boolean).length, 0)
