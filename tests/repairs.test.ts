import { expect, test } from 'bun:test'
import { buildScenes, textBelow } from '../src/server/reels/design/buildScenes'
import type { ReelDesign } from '../src/server/reels/design/designReel'
import { checkScene } from '../src/server/reels/review/checkRules'
import { titleOf } from '../src/server/reels/plan/findAngles'
import type { Outline, OutlineScene } from '../src/server/reels/outlineSchema'
import { tidyOutline } from '../src/server/reels/write/tidyOutline'
import type { Article } from '../src/shared/article'
import { createScene, spokenText } from '../src/reel/format'

// Slips of the models that the code repairs, because they would be seen in the Reel.

const scene: OutlineScene = {
  layout: 'text',
  text: 'Die Seebrücke kostet 4 Millionen Euro.',
  emphasis: null,
  speaker: null,
  sources: ['p1'],
  pictureId: null,
}
const outline = (change: Partial<OutlineScene>): Outline => ({
  story: 'Eine Brücke',
  caption: 'Eine Brücke für Seestadt.',
  scenes: [{ ...scene, ...change }],
})
const tidied = (change: Partial<OutlineScene>) => tidyOutline(outline(change)).scenes[0]

test('a highlight is part of the text or left out', () => {
  expect(tidied({ emphasis: '4 millionen Euro ' }).emphasis).toBe('4 Millionen Euro')
  expect(tidied({ emphasis: '5 Millionen' }).emphasis).toBeNull()
  expect(tidied({ emphasis: '' }).emphasis).toBeNull()
})

test('only a quote has a speaker', () => {
  expect(tidied({ speaker: 'Redaktion' }).speaker).toBeNull()
  expect(tidied({ layout: 'quote', speaker: 'Mira Holt' }).speaker).toBe('Mira Holt')
})

test('a code is not the title of a story', () => {
  const versions = [{ hook: 'Wer zahlt die Brücke?' }] as Parameters<typeof titleOf>[0]['versions']
  expect(titleOf({ story: 'number', versions })).toBe('Wer zahlt die Brücke?')
  expect(titleOf({ story: 'kiss-of-death', versions })).toBe('Wer zahlt die Brücke?')
  expect(titleOf({ story: 'Seebrücke', versions })).toBe('Seebrücke')
  expect(titleOf({ story: 'Streit um die Seebrücke', versions })).toBe('Streit um die Seebrücke')
})

test('notes of the model do not reach the Reel', () => {
  const build = (label: string, question: string) => {
    const design = { label, question, serious: false, scenes: [] } as unknown as ReelDesign
    return buildScenes(outline({}), design, { title: '', blocks: [] } as Article)
  }
  const [opener, end] = build('Seebrücke', 'Wer soll zahlen? Sorry, I need to provide final.')
  expect(opener).toMatchObject({ type: 'opener', label: 'Seebrücke' })
  expect(end).toMatchObject({ type: 'end', question: 'Wer soll zahlen?' })

  const notes = build(
    'Der Reel funktioniert auch ohne Bilder, die Logik bleibt.',
    'Need final clean.',
  )
  expect(notes).toHaveLength(1)
  expect(notes[0]).toMatchObject({ label: null })
})

test('a scene shows two figures at most, but years and dates do not count', () => {
  const article = {
    title: '',
    blocks: [{ id: 'p1', type: 'paragraph', text: '' }],
  } as unknown as Article
  const isCrowded = (text: string) =>
    checkScene({ ...scene, text }, article).some((problem) =>
      problem.startsWith('More than 2 figures'),
    )
  expect(isCrowded('Partei A 31,2 (+2,5), Partei B 28,5 (−3,1) Prozent')).toBe(true)
  expect(isCrowded('Die Fähre schafft 12,5 Knoten, das Boot 20,5 Knoten.')).toBe(false)
  expect(isCrowded('Am 12. Mai 2026 stieg der Preis von 30 auf 45 Euro.')).toBe(false)
})

test('a voice says whose words it reads', () => {
  const quote = createScene('quote', {
    quote: 'Es geht um Ideen.',
    name: 'Mira Holt',
  })
  expect(spokenText(quote)).toBeNull()
  expect(spokenText({ ...quote, readAloud: true })).toBe('Mira Holt sagt: Es geht um Ideen.')
})

test('a large figure is not repeated below, but a voice reads the whole sentence', () => {
  const text = '2,5 Millionen Euro kostet die Seebrücke.'
  const figure = { value: '2,5', unit: 'Millionen Euro' }
  expect(textBelow(figure, text)).toBe('kostet die Seebrücke.')
  expect(textBelow({ value: '60', unit: '%' }, '60 Prozent der Boote fahren elektrisch.')).toBe(
    'der Boote fahren elektrisch.',
  )
  // Words like "rund" stay, and so does a sentence that does not begin with the figure.
  expect(textBelow({ value: '90', unit: null }, 'Rund 90 Boote sind es.')).toBe('Rund 90 Boote sind es.')

  const scene = createScene('number', { ...figure, explanation: textBelow(figure, text), readAloud: true })
  expect(spokenText(scene)).toBe(text)
})
