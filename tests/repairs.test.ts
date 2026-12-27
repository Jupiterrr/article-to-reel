import { expect, test } from 'bun:test'
import { buildScenes } from '../src/ai/buildScenes'
import type { ReelDesign } from '../src/ai/designReel'
import { titleOf } from '../src/ai/findAngles'
import type { Outline, OutlineScene } from '../src/ai/outlineSchema'
import { tidyOutline } from '../src/ai/tidyOutline'
import type { Article } from '../src/article/article'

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
