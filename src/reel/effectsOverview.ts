import {
  createScene,
  keywordStyles,
  pictureEffects,
  pictureFrames,
  textEffects,
  transitions,
  type Picture,
  type Scene,
} from './format'

/** One short clip per scene type and effect, to judge them one at a time. */
export type Clip = { id: string; title: string; hint: string; scenes: Scene[] }

// Invented stories and drawn pictures.
export const overviewPictures: Picture[] = [
  { id: 'night', name: 'City at night', url: '/example/night.svg', credit: 'Beispielbild' },
  { id: 'morning', name: 'City in the morning', url: '/example/morning.svg' },
  { id: 'ferry', name: 'Ferry on a river', url: '/example/ferry.svg' },
  { id: 'bakery', name: 'Bakery at dawn', url: '/example/bakery.svg' },
  { id: 'library', name: 'Library shelves', url: '/example/library.svg' },
  { id: 'person', name: 'Drawn person', url: '/example/person.svg' },
]

const picture = (
  id: string,
  frame: keyof typeof pictureFrames.labels = 'full',
  effect: keyof typeof pictureEffects.labels = 'settle',
  focus: { x: number; y: number } | null = null,
) => ({ id, frame, effect, focus })
const serif = (text: string) => ({ text, style: 'serif-underline' as const, replaces: null })

const clip = (id: string, title: string, hint: string, ...scenes: Scene[]): Clip => ({
  id,
  title,
  hint,
  scenes: scenes.map((scene, i) => ({ ...scene, id: `${id}-${i}` })),
})

const sceneTypeClips = [
  clip(
    'opener',
    'Opener',
    'Scene 1: picture and headline',
    createScene('opener', {
      label: 'Verkehr in Seestadt',
      headline: 'Was passiert ohne Ampeln?',
      keyword: serif('ohne Ampeln'),
      picture: picture('night'),
    }),
  ),
  clip(
    'opener-half',
    'Opener, half picture',
    'The layout of most Pioneer slides',
    createScene('opener', {
      label: 'Verkehr in Seestadt',
      headline: 'Was passiert ohne Ampeln?',
      keyword: serif('ohne Ampeln'),
      picture: picture('night', 'half'),
      textPosition: 'top',
    }),
  ),
  clip(
    'fact',
    'Fact',
    'One sentence on a picture',
    createScene('fact', {
      text: 'Seit einem Jahr regeln sich die Kreuzungen in Seestadt selbst.',
      keyword: { text: 'selbst', style: 'serif', replaces: null },
      picture: picture('morning'),
      textEffect: 'wipe',
    }),
  ),
  clip(
    'steps',
    'Three steps',
    'Context without a picture',
    createScene('steps', {
      leadIn: 'Die Stadt wollte eigentlich nur Strom sparen.',
      statement: 'Dann blieben die Unfälle aus.',
      explanation: 'Heute fahren hier alle langsamer, auch ohne Verbot.',
      keyword: { text: 'die Unfälle aus', style: 'serif', replaces: null },
    }),
  ),
  clip(
    'number',
    'Big number',
    'When the figure is the news',
    createScene('number', {
      value: '18',
      unit: '%',
      explanation: 'weniger Stau nach einem Jahr ohne Ampeln',
      note: 'Stadt Seestadt (erfunden)',
      textEffect: 'rise',
    }),
  ),
  clip(
    'quote',
    'Quote',
    'Exact words, name and role',
    createScene('quote', {
      quote: 'Die Leute schauen sich wieder an.',
      name: 'Mira Holt',
      role: 'Verkehrsplanerin',
      keyword: { text: 'wieder an', style: 'serif', replaces: null },
      picture: picture('morning', 'half'),
    }),
  ),
  clip(
    'quote-full',
    'Quote on a dark picture',
    'For a strong full-screen photo',
    createScene('quote', {
      quote: 'Die Leute schauen sich wieder an.',
      name: 'Mira Holt',
      role: 'Verkehrsplanerin',
      picture: picture('night', 'full', 'still'),
      textEffect: 'wipe',
    }),
  ),
  clip(
    'bar-chart',
    'Bar chart',
    'Comparisons, up to six bars',
    createScene('bar-chart', {
      title: 'So viele Minuten stehen Pendler im Stau',
      unit: 'Min.',
      background: 'lilac',
      textEffect: 'rise',
      note: 'Beispielwerte',
      bars: [
        { label: 'Altstetten', value: 34, highlight: false },
        { label: 'Lüttenbrook', value: 29, highlight: false },
        { label: 'Oberwieslau', value: 22, highlight: false },
        { label: 'Seestadt', value: 9, highlight: true },
      ],
    }),
  ),
  clip(
    'list-item',
    'List item',
    'For "3 reasons" Reels',
    createScene('list-item', {
      number: '1',
      title: 'Alle fahren langsamer',
      text: 'Ohne grünes Licht verlässt sich niemand auf seine Vorfahrt.',
      keyword: { text: 'langsamer', style: 'serif', replaces: null },
    }),
  ),
  clip(
    'context',
    'Context box',
    'Explains a term',
    createScene('context', {
      term: 'Shared Space',
      explanation: 'Eine Straße ohne Schilder und Ampeln. Alle nehmen Rücksicht aufeinander.',
      note: 'Beispieltext',
      picture: picture('night', 'full', 'still'),
      textEffect: 'wipe',
    }),
  ),
  clip(
    'two-pictures',
    'Two pictures',
    'Two sides, or before and after',
    createScene('two-pictures', {
      text: 'Vorher Stau, heute Ruhe',
      keyword: { text: 'heute Ruhe', style: 'box', replaces: null },
      picture: picture('night', 'half', 'still'),
      secondPictureId: 'morning',
      grey: 'first',
    }),
  ),
  clip(
    'document',
    'Document',
    'Proof, with one line marked',
    createScene('document', {
      title: 'Beschluss des Stadtrats',
      passage:
        'Die Lichtsignalanlagen werden für die Dauer von zwölf Monaten abgeschaltet. Danach entscheidet der Rat erneut.',
      marked: 'für die Dauer von zwölf Monaten abgeschaltet',
      note: 'erfundenes Dokument',
      picture: picture('library', 'full', 'still'),
    }),
  ),
  clip(
    'on-camera',
    'On camera',
    'A part the team records later',
    createScene('on-camera', {
      script:
        'Ich stehe hier an einer Kreuzung ohne eine einzige Ampel. Und es ist erstaunlich ruhig.',
      name: 'Mira Holt',
      role: 'Verkehrsplanerin',
    }),
  ),
  clip(
    'soundbite',
    'Spoken quote',
    'Exact words as subtitles over a portrait',
    createScene('soundbite', {
      script: 'Die Leute schauen sich wieder an. Das hatte ich hier noch nie erlebt.',
      name: 'Mira Holt',
      role: 'Verkehrsplanerin',
      picture: picture('person', 'full', 'still'),
    }),
  ),
  clip(
    'soundbite-round',
    'Spoken quote, round portrait',
    'For a voice without video',
    createScene('soundbite', {
      script: 'Die Leute schauen sich wieder an. Das hatte ich hier noch nie erlebt.',
      name: 'Mira Holt',
      role: 'Verkehrsplanerin',
      picture: picture('person', 'round', 'still'),
    }),
  ),
  clip(
    'labels',
    'Picture with labels',
    'Labels lead to spots on a map or photo, one by one',
    createScene('labels', {
      title: 'Hier wird es nachts ruhig',
      picture: picture('night', 'full', 'still'),
      note: 'Beispielwerte',
      labels: [
        { text: '3. Hafen', detail: '31 dB', x: 25, y: 35 },
        { text: '2. Altstadt', detail: '28 dB', x: 45, y: 55 },
        { text: '1. Stadtpark', detail: '22 dB', x: 30, y: 78 },
      ],
    }),
  ),
  clip(
    'format-ident',
    'Series name',
    'The same short opening for every part of a series',
    createScene('opener', {
      label: 'Jede Woche',
      headline: 'Stadt, Land, Stau',
      keyword: { text: 'Stau', style: 'serif', replaces: null },
      textEffect: 'rise',
      seconds: 2,
    }),
    createScene('fact', {
      text: 'Heute: eine Stadt ohne Ampeln.',
      transition: 'colour-wipe',
      picture: picture('night'),
    }),
  ),
  clip(
    'on-camera-corner',
    'On camera, in the corner',
    'The person talks in front of a moving picture',
    createScene('on-camera', {
      script:
        'Hier in Seestadt gibt es keine einzige Ampel mehr. Und trotzdem kommen alle schneller an.',
      name: 'Mira Holt',
      role: 'Verkehrsplanerin',
      picture: picture('morning', 'full', 'handheld'),
    }),
  ),
  clip(
    'end',
    'End card',
    'A question, then where to read more',
    createScene('end', {
      question: 'Würde das auch bei euch klappen?',
      keyword: serif('bei euch'),
      callToAction: 'Die ganze Geschichte lest ihr im Artikel. Link in Bio.',
    }),
  ),
]

const textClips = Object.entries(textEffects.labels).map(([effect, title]) =>
  clip(
    `text-${effect}`,
    title,
    'Text effect',
    createScene('fact', {
      text: 'Diese Bäckerei öffnet erst um zwölf Uhr mittags.',
      textEffect: effect as keyof typeof textEffects.labels,
      picture: picture('bakery', 'full', 'still'),
      seconds: 4,
    }),
  ),
)

const keywordClips = [
  ...Object.entries(keywordStyles.labels).map(([style, title]) =>
    clip(
      `keyword-${style}`,
      title,
      'Keyword',
      createScene('fact', {
        text: 'In Lüttenbrook will niemand eine Brücke.',
        keyword: {
          text: 'niemand',
          style: style as keyof typeof keywordStyles.labels,
          replaces: null,
        },
        picture: picture('ferry', 'full', 'still'),
        seconds: 4,
      }),
    ),
  ),
  clip(
    'keyword-swap',
    'Swap one word',
    'Keyword, for a contrast',
    createScene('opener', {
      headline: 'Lüttenbrook hat keine Brücke',
      keyword: { text: 'keine Brücke', style: 'box', replaces: 'eine Fähre' },
      textEffect: 'wipe',
      picture: picture('ferry', 'full', 'still'),
      seconds: 5,
    }),
  ),
]

const extraClips = [
  clip(
    'extra-place',
    'Place and date',
    'Says where and when a picture was taken',
    createScene('fact', {
      text: 'Hier fährt seit einem Jahr alles ohne Ampel.',
      textEffect: 'line-boxes',
      place: { text: 'Hafenkreuzung', detail: 'Seestadt', pin: true },
      picture: picture('morning'),
    }),
  ),
  clip(
    'extra-spoken',
    'Voice-over with subtitles',
    'The story starts at once, the headline leaves',
    createScene('opener', {
      headline: 'Eine Stadt ohne Ampeln',
      textEffect: 'spread',
      textLeaves: true,
      spoken: 'Seit einem Jahr regeln sich die Kreuzungen in Seestadt selbst.',
      picture: picture('night'),
    }),
  ),
  clip(
    'extra-stickers',
    'Stickers',
    'Cut-out pictures pop up above the text',
    createScene('fact', {
      text: 'Jorinde Falkenrath backt erst am Mittag.',
      textEffect: 'line-boxes',
      background: 'black',
      stickers: ['person'],
    }),
  ),
  clip(
    'extra-text-leaves',
    'Text leaves',
    'The text wipes out before the next scene',
    createScene('fact', {
      text: 'Nachts steht alles still.',
      textEffect: 'wipe',
      textLeaves: true,
      picture: picture('night'),
      seconds: 4,
    }),
  ),
]

const pictureText = 'Hier wird gekocht, geprobt und gestritten.'
const pictureClips = [
  ...(['settle', 'still', 'slow-zoom', 'handheld', 'punch-in', 'circle'] as const).map((effect) =>
    clip(
      `picture-${effect}`,
      pictureEffects.labels[effect],
      'Picture effect',
      createScene('fact', {
        text: pictureText,
        textEffect: 'wipe',
        picture: picture('library', 'full', effect, { x: 60, y: 28 }),
        seconds: 4,
      }),
    ),
  ),
  clip(
    'picture-card',
    'Card',
    'Picture frame, for landscape photos',
    createScene('fact', {
      text: pictureText,
      textEffect: 'wipe',
      picture: picture('library', 'card'),
      seconds: 4,
    }),
  ),
  clip(
    'picture-round',
    'Round portrait',
    'Picture frame, for one person',
    createScene('fact', {
      text: 'Jorinde Falkenrath backt seit zwanzig Jahren.',
      picture: picture('person', 'round', 'still'),
      seconds: 4,
    }),
  ),
  clip(
    'picture-black',
    'Card on black',
    'For old photos and film stills',
    createScene('fact', {
      text: pictureText,
      textEffect: 'typed',
      background: 'black',
      picture: picture('library', 'card', 'still'),
      seconds: 4,
    }),
  ),
  clip(
    'picture-cut-out',
    'Cut-out, slides in',
    'Needs a picture without background',
    createScene('fact', {
      text: 'Das ist Jorinde Falkenrath.',
      keyword: { text: 'Jorinde Falkenrath', style: 'serif', replaces: null },
      textPosition: 'top',
      picture: picture('person', 'cut-out', 'slide-in'),
      seconds: 4,
    }),
  ),
]

const transitionClips = Object.entries(transitions.labels).map(([transition, title]) =>
  clip(
    `transition-${transition}`,
    title,
    'Transition',
    createScene('fact', {
      text: 'Nachts steht alles still.',
      picture: picture('night', 'full', 'still'),
      seconds: 2.5,
    }),
    createScene('fact', {
      text: 'Am Morgen fährt die Stadt los.',
      picture: picture('morning', 'full', 'still'),
      transition: transition as keyof typeof transitions.labels,
      seconds: 2.5,
    }),
  ),
)

export const overview = [
  { title: 'Scene types', clips: sceneTypeClips },
  { title: 'Text effects', clips: textClips },
  { title: 'Keywords', clips: keywordClips },
  { title: 'Pictures', clips: pictureClips },
  { title: 'Extras for any scene', clips: extraClips },
  { title: 'Transitions', clips: transitionClips },
]
