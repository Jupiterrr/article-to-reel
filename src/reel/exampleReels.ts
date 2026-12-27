import { createScene, type Brand, type Picture, type Scene } from './format'

export type ExampleReel = {
  id: string
  title: string
  scenes: Scene[]
  pictures: Picture[]
  music: string | null
  caption?: string
  /**
   * The published post that tells the same story, or null if there is none. Without a video, Instagram's
   * own player is shown. Invented stories leave it out.
   */
  original?: { outlet: string; url: string; video?: string } | null
  /** A published post on the same topic that tells a different story. */
  related?: { outlet: string; url: string }
  /** The Reel whose look and effects were used, if it tells a different story. */
  styleFrom?: { outlet: string; url: string }
  brand?: Brand
  shows?: string
}

const music = '/example/music.m4a'

const pictures: Picture[] = [
  { id: 'night', name: 'City at night', url: '/example/night.svg' },
  { id: 'morning', name: 'City in the morning', url: '/example/morning.svg' },
  { id: 'ferry', name: 'Ferry on a river', url: '/example/ferry.svg' },
  { id: 'bakery', name: 'Bakery at dawn', url: '/example/bakery.svg' },
  { id: 'library', name: 'Library shelves', url: '/example/library.svg' },
]

const full = (id: string, effect: 'settle' | 'still' | 'slow-zoom' = 'settle') => ({
  id,
  frame: 'full' as const,
  effect,
  focus: null,
})
const half = (id: string) => ({ ...full(id), frame: 'half' as const })
const keyword = (
  text: string,
  style: 'serif' | 'serif-underline' | 'box' | 'marker' = 'serif',
) => ({
  text,
  style,
  replaces: null,
})

/** Fixed IDs, so that the server and the browser render the same. */
const numbered = (id: string, scenes: Scene[]) =>
  scenes.map((scene, i): Scene => ({ ...scene, id: `${id}-${i + 1}` }))

// All stories, names, numbers and places are invented.
export const exampleReels: ExampleReel[] = [
  {
    id: 'traffic-lights',
    title: 'Eine Stadt ohne Ampeln',
    caption:
      'Seestadt hat vor einem Jahr alle Ampeln abgeschaltet. Seitdem gibt es weniger Stau. Würde das auch bei euch funktionieren?',
    pictures,
    music,
    scenes: numbered('traffic-lights', [
      createScene('opener', {
        label: 'Verkehr in Seestadt',
        headline: 'Was passiert ohne Ampeln?',
        keyword: keyword('ohne Ampeln', 'serif-underline'),
        picture: full('night'),
      }),
      createScene('number', {
        value: '18',
        unit: '%',
        explanation: 'weniger Stau nach einem Jahr',
        note: 'Stadt Seestadt',
        textEffect: 'rise',
      }),
      createScene('quote', {
        quote: 'Die Leute schauen sich wieder an.',
        name: 'Mira Holt',
        role: 'Verkehrsplanerin',
        keyword: keyword('wieder an'),
        picture: half('morning'),
      }),
      createScene('on-camera', {
        script: 'Würde das auch bei uns funktionieren? Schreibt es in die Kommentare.',
      }),
    ]),
  },
  {
    id: 'ferry',
    title: 'Die kürzeste Fähre',
    caption:
      '48 Sekunden dauert die Überfahrt in Lüttenbrook. Warum trotzdem niemand eine Brücke will.',
    pictures,
    music: null,
    scenes: numbered('ferry', [
      createScene('opener', {
        headline: 'Lüttenbrook hat keine Brücke',
        keyword: { text: 'keine Brücke', style: 'box', replaces: 'eine Fähre' },
        textEffect: 'wipe',
        picture: full('ferry', 'still'),
      }),
      createScene('steps', {
        leadIn: 'Die Überfahrt dauert 48 Sekunden.',
        statement: 'Trotzdem will niemand eine Brücke.',
        explanation: 'Denn auf der Fähre treffen sich morgens alle.',
        keyword: keyword('niemand eine Brücke'),
      }),
    ]),
  },
  {
    id: 'bakery',
    title: 'Die Bäckerei, die erst mittags öffnet',
    caption:
      'Jorinde Falkenrath backt erst, wenn andere schon arbeiten. Würdet ihr auf Brötchen am Morgen verzichten?',
    pictures,
    music,
    scenes: numbered('bakery', [
      createScene('opener', {
        headline: 'Morgens gibt es hier kein Brötchen',
        keyword: keyword('kein Brötchen', 'serif-underline'),
        picture: { ...half('bakery'), focus: { x: 50, y: 40 } },
        textPosition: 'top',
      }),
      createScene('list-item', {
        number: '1',
        title: 'Alle schlafen länger',
        text: 'In Oberwieslau beginnt die Schicht um acht statt um zwei Uhr.',
        keyword: keyword('länger'),
      }),
      createScene('list-item', {
        number: '2',
        title: 'Alle wollen hier arbeiten',
        text: '27 Menschen haben sich auf eine einzige Stelle beworben.',
        keyword: keyword('hier arbeiten'),
        background: 'lilac',
      }),
      createScene('quote', {
        quote: 'Früher habe ich meine Kinder nur schlafend gesehen.',
        name: 'Jorinde Falkenrath',
        role: 'Bäckerin',
        keyword: keyword('nur schlafend'),
        picture: half('bakery'),
      }),
      createScene('end', {
        question: 'Würdet ihr auf Brötchen am Morgen verzichten?',
        keyword: keyword('Brötchen am Morgen', 'serif-underline'),
        callToAction: 'Die ganze Geschichte lest ihr im Artikel.',
      }),
    ]),
  },
  {
    id: 'library',
    title: 'Die Bibliothek, in der man laut sein darf',
    caption: 'In Sankt Rauken darf man im Lesesaal reden. Laut oder leise: Was mögt ihr lieber?',
    pictures,
    music,
    scenes: numbered('library', [
      createScene('opener', {
        headline: 'Hier ist Flüstern abgeschafft',
        keyword: keyword('abgeschafft', 'serif-underline'),
        picture: full('library'),
      }),
      createScene('fact', {
        text: 'Früher blieb der Lesesaal in Sankt Rauken an manchen Tagen ganz leer.',
        keyword: keyword('ganz leer'),
        picture: full('night'),
        textEffect: 'wipe',
      }),
      createScene('bar-chart', {
        title: 'Besuche pro Tag',
        background: 'lilac',
        textEffect: 'rise',
        note: 'Bücherei Sankt Rauken',
        bars: [
          { label: 'Vor dem Umbau', value: 60, highlight: false },
          { label: 'Heute', value: 180, highlight: true },
        ],
      }),
      createScene('quote', {
        quote: 'Stille hatten wir genug. Uns fehlten die Leute.',
        name: 'Tilo Marwede',
        role: 'Leiter der Bücherei',
        keyword: keyword('die Leute'),
        picture: half('library'),
      }),
      createScene('fact', {
        text: 'Der Kompromiss: Jeden Dienstag bleibt es still.',
        keyword: keyword('Jeden Dienstag', 'marker'),
        picture: full('morning', 'slow-zoom'),
        textEffect: 'wipe',
      }),
      createScene('end', {
        question: 'Laut oder leise?',
        keyword: keyword('leise', 'serif-underline'),
        callToAction: 'Wie sollte eure Bibliothek sein? Schreibt es in die Kommentare.',
      }),
    ]),
  },
]
