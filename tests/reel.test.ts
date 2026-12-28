import { expect, test } from 'bun:test'
import { APICallError, RetryError } from 'ai'
import { explainError } from '../src/server/platform/explainError'
import { coverFrom } from '../src/reel/cover'
import { changeType, createScene, timeScenes, type Scene } from '../src/reel/format'
import { sceneHtml } from '../src/reel/sceneHtml'

const pictures = [
  { id: 'a', name: 'A', url: '/a.jpg', credit: 'Imago' },
  { id: 'b', name: 'B', url: '/b.jpg', credit: 'dpa' },
]
const picture = { id: 'a', frame: 'full', effect: 'still', focus: null } as const
const render = (scene: Scene) => sceneHtml(timeScenes([scene])[0], 0, 0, pictures).html

test.each([
  ['Deutschland zahlt 4,4 Mrd. Euro mehr für Rente', 'Deutschland zahlt 4,4 Mrd. Euro mehr für Rente'],
  ['Die Bahn streikt ab dem 3. Oktober wieder', 'Die Bahn streikt ab dem 3. Oktober wieder'],
  ['Viele Städte, z. B. Berlin, sparen. Andere nicht.', 'Viele Städte, z. B. Berlin, sparen.'],
  ['Die Brücke kommt nicht. Warum?', 'Die Brücke kommt nicht.'],
  ['Kommt die Brücke doch? Vielleicht.', 'Kommt die Brücke doch?'],
])('the cover of "%s"', (headline, cover) => {
  expect(coverFrom([createScene('opener', { headline })]).headline).toBe(cover)
})

test.each([
  ['Die „Reform“ kommt nicht', 'Reform'],
  ['Die Energie-Krise ist da', 'Energie'],
  ['Den Mietern hilft es', 'Miete'],
  ['Niemand will eine Brücke', 'eine Brücke'],
  ['Alles neu', 'Alles'],
])('the keyword in "%s" leaves the spaces as they are', (text, keyword) => {
  const html = render(
    createScene('fact', { text, keyword: { text: keyword, style: 'serif', replaces: null } }),
  )
  expect(html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ')).toContain(text)
})

test('another scene type keeps the warnings and drops a voice-over it cannot show', () => {
  const scene: Scene = {
    ...createScene('fact', { text: 'Es sind 5.', spoken: 'Alte Stimme.' }),
    review: 'Es sind 4.',
    changed: true,
  }
  expect(changeType(scene, 'context')).toMatchObject({
    review: 'Es sind 4.',
    changed: true,
    spoken: 'Alte Stimme.',
  })
  expect(changeType(scene, 'on-camera').spoken).toBeNull()
  // Drafts from before may still have both.
  const old = render(createScene('on-camera', { script: 'Neue Worte.', spoken: 'Alte Stimme.' }))
  expect(old).toContain('Neue')
  expect(old).not.toContain('Alte')
})

test('every picture has its credit', () => {
  const labels = createScene('labels', { title: 'Hier', picture })
  expect(render(labels)).toContain('© Imago')
  const two = createScene('two-pictures', { text: 'Zwei', picture, secondPictureId: 'b' })
  expect(render(two).match(/©[^<]+/g)).toEqual(['© Imago', '© dpa'])
})

test('negative bars go to the other side of zero', () => {
  const bars = [-5, 5].map((value) => ({ label: `${value}`, value, highlight: false }))
  const html = render(createScene('bar-chart', { title: 'Plus und minus', bars }))
  const styles = [...html.matchAll(/class="bar" style="([^"]+)"/g)].map(([, style]) => style)
  expect(styles).toEqual([
    'margin-left: 0%; width: 50%; transform-origin: right',
    'margin-left: 50%; width: 50%; transform-origin: left',
  ])
})

test('a rate limit is explained, also after several tries', () => {
  const limit = new APICallError({
    message: 'Slow down',
    url: '',
    requestBodyValues: {},
    statusCode: 429,
  })
  const error = new RetryError({ message: '', reason: 'maxRetriesExceeded', errors: [limit] })
  expect(explainError(error)).toContain('Too many requests')
})
