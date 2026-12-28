import { beforeAll, describe, expect, test } from 'bun:test'
import { describeArticle } from '../src/server/reels/describeArticle'
import { articleSchema } from '../src/server/articles/articleSchema'
import type { Article, Block } from '../src/shared/article'
import { mostReels, splitStories, storyChoices } from '../src/shared/stories'
import { fixture, readPdf } from './readPdf'

const heading = (id: string, text: string, level?: number): Block => ({ id, type: 'heading', text, level })
const paragraph = (id: string, text: string): Block => ({ id, type: 'paragraph', text })
const words = (count: number) => Array(count).fill('Wort').join(' ')

describe('a briefing', () => {
  let briefing: Article
  const story = (title: string) =>
    splitStories(briefing).find(({ article }) => article.title === title)!

  beforeAll(async () => {
    briefing = await readPdf(fixture('briefing'))
  })

  test('is split at the headings of the second level', () => {
    expect(splitStories(briefing).map(({ article }) => article.title)).toEqual([
      'Musterhausen baut die längste Brücke des Landes',
      'Unsere Highlights heute',
      'Ein Wal im Hafen',
      'Bäcker verschenken ihr Brot',
      'Termine der Woche',
      'Wissen zu verschenken',
    ])
  })

  test('loses no text and no picture', () => {
    const parts = splitStories(briefing).flatMap(({ article }) => article.blocks)
    const titles = briefing.blocks.filter((block) => block.type === 'heading' && block.level === 2)
    expect(parts.length + titles.length).toBe(briefing.blocks.length)
    expect(new Set(parts).size).toBe(parts.length)
  })

  test('keeps the headings inside the main article', () => {
    const headings = story(briefing.title).article.blocks.filter(({ type }) => type === 'heading')
    expect(headings).toMatchObject([{ text: 'Warum sie nötig ist' }, { text: 'Was sie kostet' }])
  })

  test('offers neither dates, highlights nor adverts, but a story about presents', () => {
    expect(storyChoices(briefing).map(({ title }) => title)).toEqual([
      'Musterhausen baut die längste Brücke des Landes',
      'Ein Wal im Hafen',
      'Bäcker verschenken ihr Brot',
    ])
  })

  test('gives every story its own picture', () => {
    const captions = storyChoices(briefing).map(({ pictureId }) =>
      briefing.blocks.find(({ id }) => id === pictureId),
    )
    expect(captions).toMatchObject([
      { caption: 'Entwurf der Brücke' },
      { caption: 'Der Wal am Kai' },
      { caption: 'Brot vom Vortag' },
    ])
  })

  test('shows the first real sentence instead of the greeting', () => {
    expect(storyChoices(briefing)[0].teaser).toBe(
      'in Musterhausen entsteht eine Brücke, die es so noch nicht gibt.',
    )
  })

  test('gives the AI only the chosen story', () => {
    const text = describeArticle(story('Ein Wal im Hafen').article)
    expect(text).toContain('Buckelwal')
    expect(text).toContain('Der Wal am Kai')
    for (const other of ['Brücke', 'Brot', 'Stadtrat', 'Pioneer', 'Highlights']) {
      expect(text).not.toContain(other)
    }
  })

  test('keeps its levels on the way to the server', () => {
    const sent = articleSchema.parse(JSON.parse(JSON.stringify(briefing)))
    expect(splitStories(sent)).toEqual(splitStories(briefing))
  })
})

describe('a single article', () => {
  test('stays whole, also with headings', async () => {
    const article = await readPdf(fixture('article'))
    expect(splitStories(article)).toEqual([{ id: 'main', article, isExtra: false }])
  })

  test('stays whole if the PDF has no levels', () => {
    const article = {
      title: 'Titel',
      blocks: [paragraph('p1', 'Text.'), heading('p2', 'Unklar'), paragraph('p3', 'Mehr Text.')],
    }
    expect(storyChoices(article)).toHaveLength(1)
    expect(splitStories(article)[0].article).toEqual(article)
  })
})

test('a heading without text is no story', () => {
  const blocks = [paragraph('p1', 'Text.'), heading('p2', 'Leer', 2), heading('p3', 'Voll', 2), paragraph('p4', 'Text.')]
  expect(storyChoices({ title: 'Titel', blocks }).map(({ title }) => title)).toEqual(['Titel', 'Voll'])
})

test('a short story gets at most two Reels', () => {
  const article = (count: number) => ({ title: 'Titel', blocks: [paragraph('p1', words(count))] })
  expect(mostReels(article(149))).toBe(2)
  expect(mostReels(article(150))).toBe(4)
})
