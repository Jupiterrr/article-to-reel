import { z } from 'zod'
import type { Cover } from './cover'

/**
 * The format of a Reel. The editor, the player, the AI and the saved drafts all use it.
 * A scene says what is shown and names its effects. Positions, sizes and timing are in the player.
 */

const options = <const T extends Record<string, string>>(labels: T) => ({
  labels,
  schema: z.enum(Object.keys(labels) as [keyof T & string, ...(keyof T & string)[]]),
})

export const textEffects = options({
  'word-build': 'Word by word',
  wipe: 'Wipe',
  rise: 'Rise',
  typed: 'Typed boxes',
  'line-boxes': 'Box per line',
  'line-and-box': 'Line, then box',
  spread: 'Wide, then close',
  card: 'White card',
})
export const keywordStyles = options({
  'serif-underline': 'Serif, underlined',
  serif: 'Serif',
  box: 'Box',
  marker: 'Marker',
  bold: 'Bold, rest light',
  colour: 'Coloured',
})
export const pictureEffects = options({
  settle: 'Fade and settle',
  still: 'Still',
  'slow-zoom': 'Slow zoom',
  'punch-in': 'Punch in',
  circle: 'Circle a detail',
  'slide-in': 'Slide in',
  handheld: 'Handheld camera',
})
export const pictureFrames = options({
  full: 'Full screen',
  half: 'Half screen',
  card: 'Card',
  'cut-out': 'Cut-out',
  round: 'Round portrait',
})
export const backgrounds = options({ gradient: 'Purple', lilac: 'Lilac', black: 'Black' })
export const textPositions = options({ top: 'Top', bottom: 'Bottom' })
export const transitions = options({
  cut: 'Cut',
  'colour-wipe': 'Colour wipe',
  blur: 'Blur',
  whip: 'Whip',
})

const base = z.object({
  picture: z
    .object({
      id: z.string().describe('ID of an available picture'),
      frame: pictureFrames.schema,
      effect: pictureEffects.schema,
      focus: z
        .object({ x: z.number(), y: z.number() })
        .nullable()
        .describe('The most important spot in percent from the top left, or null'),
    })
    .nullable(),
  background: backgrounds.schema.describe('Visible where no picture is'),
  textEffect: textEffects.schema,
  textPosition: textPositions.schema,
  keyword: z
    .object({
      text: z.string().describe('One short phrase copied exactly from the main text'),
      style: keywordStyles.schema,
      replaces: z
        .string()
        .nullable()
        .describe('A word shown first in its place, for a contrast. Usually null'),
    })
    .nullable(),
  transition: transitions.schema.describe('How this scene appears. Usually cut'),
  place: z
    .object({
      text: z.string().describe('Place or date, for example Berlin'),
      detail: z.string().nullable().describe('Second line, for example a date, or null'),
      pin: z.boolean().describe('Show a map pin'),
    })
    .nullable()
    .describe('Small tag at the top that says where or when the picture was taken'),
  stickers: z
    .array(z.string())
    .describe('IDs of up to three cut-out pictures that pop up above the text'),
  spoken: z.string().nullable().describe('Voice-over that runs along as subtitles, or null'),
  textLeaves: z.boolean().describe('The text disappears just before the scene ends'),
  seconds: z.number().nullable().describe('null = calculated from the reading time'),
  sources: z.array(z.string()).describe('IDs of the article blocks that support the scene'),
})

const note = z.string().nullable().describe('Source line shown on screen, or null')

const sceneSchemas = [
  base.extend({
    type: z.literal('opener'),
    label: z.string().nullable().describe('Small topic label above the headline'),
    headline: z.string(),
  }),
  base.extend({ type: z.literal('fact'), text: z.string() }),
  base.extend({
    type: z.literal('steps'),
    leadIn: z.string(),
    statement: z.string(),
    explanation: z.string(),
  }),
  base.extend({
    type: z.literal('number'),
    value: z.string().describe('Only the figure, for example 18'),
    unit: z.string().nullable(),
    explanation: z.string(),
    note,
  }),
  base.extend({
    type: z.literal('quote'),
    label: z.string().nullable().describe('Small topic label above the quote, or null'),
    quote: z.string().describe("Someone's exact words, without quotation marks"),
    name: z.string(),
    role: z.string().nullable(),
  }),
  base.extend({
    type: z.literal('bar-chart'),
    title: z.string(),
    unit: z.string().nullable(),
    bars: z.array(z.object({ label: z.string(), value: z.number(), highlight: z.boolean() })),
    note,
  }),
  base.extend({
    type: z.literal('list-item'),
    number: z.string(),
    title: z.string(),
    text: z.string(),
  }),
  base.extend({
    type: z.literal('context'),
    label: z.string(),
    term: z.string(),
    explanation: z.string(),
    note,
  }),
  base.extend({
    type: z.literal('two-pictures'),
    text: z.string().describe('The line between the pictures'),
    secondPictureId: z.string().describe('ID of the lower picture'),
    grey: z.enum(['first', 'second']).nullable().describe('Picture that turns black and white'),
  }),
  base.extend({
    type: z.literal('document'),
    title: z.string(),
    passage: z.string().describe('Exact words of the document'),
    marked: z.string().describe('Part of the passage that gets marked'),
    note,
  }),
  base.extend({
    // With a picture, the person stands in the lower left corner in front of it.
    type: z.literal('on-camera'),
    script: z.string().describe('What the person says'),
    name: z.string().nullable(),
    role: z.string().nullable(),
  }),
  base.extend({
    type: z.literal('soundbite'),
    script: z.string().describe('The exact words the person says'),
    name: z.string().nullable(),
    role: z.string().nullable(),
  }),
  base.extend({
    type: z.literal('labels'),
    title: z.string(),
    labels: z
      .array(
        z.object({
          text: z.string(),
          detail: z.string().nullable(),
          x: z.number(),
          y: z.number(),
        }),
      )
      .describe('They appear one by one. x and y: the spot in percent of the picture'),
    note,
  }),
  base.extend({ type: z.literal('end'), question: z.string(), callToAction: z.string() }),
] as const

/** A scene without its ID, which the app adds. */
export const sceneContentSchema = z.discriminatedUnion('type', sceneSchemas)

/** A script read aloud, with the file and when each word starts, in seconds. */
export const speechSchema = z.object({
  /** What is said. If the script has changed since, the audio no longer fits. */
  text: z.string(),
  url: z.string(),
  seconds: z.number(),
  wordStarts: z.array(z.number()),
})
export type Speech = z.infer<typeof speechSchema>

export type SceneContent = z.infer<typeof sceneContentSchema>
export type Scene = SceneContent & {
  id: string
  /** The text was edited after the sources were set. */
  changed?: boolean
  /** What the QA agent still found wrong after the last correction. */
  review?: string
  /** A voice reads out the text on screen, for example while the speaker of a talking head is not seen. */
  readAloud?: boolean
  /** The audio of what is said. */
  speech?: Speech
  /** The animated person stands in for the people who speak, for example in a recreated Reel. */
  standIn?: boolean
}
export type SceneType = Scene['type']
export type SceneOf<T extends SceneType> = Extract<Scene, { type: T }>

export const sceneTypes: Record<SceneType, string> = {
  opener: 'Opener',
  fact: 'Fact',
  steps: 'Three steps',
  number: 'Big number',
  quote: 'Quote',
  'bar-chart': 'Bar chart',
  'list-item': 'List item',
  context: 'Context box',
  'two-pictures': 'Two pictures',
  document: 'Document',
  'on-camera': 'On camera',
  soundbite: 'Spoken quote',
  labels: 'Picture with labels',
  end: 'End card',
}

export type Picture = {
  id: string
  name: string
  url: string
  credit?: string
}

/** The look of a new scene. Also fills fields that scenes in older drafts do not have. */
export const defaultLook = {
  picture: null,
  background: 'gradient',
  textEffect: 'word-build',
  textPosition: 'bottom',
  keyword: null,
  transition: 'cut',
  place: null,
  stickers: [],
  spoken: null,
  textLeaves: false,
  seconds: null,
  sources: [],
} satisfies z.infer<typeof base>

const emptyContent: { [T in SceneType]: Omit<SceneOf<T>, 'id' | keyof typeof defaultLook> } = {
  opener: { type: 'opener', label: null, headline: '' },
  fact: { type: 'fact', text: '' },
  steps: { type: 'steps', leadIn: '', statement: '', explanation: '' },
  number: { type: 'number', value: '', unit: null, explanation: '', note: null },
  quote: { type: 'quote', label: null, quote: '', name: '', role: null },
  'bar-chart': { type: 'bar-chart', title: '', unit: null, bars: [], note: null },
  'list-item': { type: 'list-item', number: '1', title: '', text: '' },
  context: { type: 'context', label: 'Kontext', term: '', explanation: '', note: null },
  'two-pictures': { type: 'two-pictures', text: '', secondPictureId: '', grey: null },
  document: { type: 'document', title: '', passage: '', marked: '', note: null },
  'on-camera': { type: 'on-camera', script: '', name: null, role: null },
  soundbite: { type: 'soundbite', script: '', name: null, role: null },
  labels: { type: 'labels', title: '', labels: [], note: null },
  end: { type: 'end', question: '', callToAction: '' },
}

/** A scene with our default look. Only what differs has to be given. */
export function createScene<T extends SceneType>(
  type: T,
  values: Partial<Omit<SceneOf<T>, 'type'>> = {},
): SceneOf<T> {
  return {
    id: crypto.randomUUID(),
    ...structuredClone(defaultLook),
    ...structuredClone(emptyContent[type]),
    ...values,
  } as unknown as SceneOf<T>
}

/** The text that carries the scene. The keyword is part of it. */
export function mainText(scene: Scene): string {
  switch (scene.type) {
    case 'opener':
      return scene.headline
    case 'fact':
    case 'two-pictures':
      return scene.text
    case 'steps':
      return scene.statement
    case 'number':
      return scene.explanation
    case 'quote':
      return scene.quote
    case 'bar-chart':
    case 'list-item':
    case 'document':
    case 'labels':
      return scene.title
    case 'context':
      return scene.term
    case 'on-camera':
    case 'soundbite':
      return scene.script
    case 'end':
      return scene.question
  }
}

/**
 * The same scene as another type. The main text moves along, the look stays, and so do the
 * warnings: another type does not make a wrong text right.
 */
export function changeType(scene: Scene, type: SceneType): Scene {
  if (scene.type === type) return scene
  const next = createScene(type)
  for (const key of Object.keys(defaultLook) as (keyof typeof defaultLook)[]) {
    Object.assign(next, { [key]: scene[key] })
  }
  next.id = scene.id
  if (scene.readAloud) next.readAloud = true
  if (scene.review) next.review = scene.review
  if (scene.changed) next.changed = true
  // These show their script as subtitles, so there is no room for a voice-over.
  if (isSpeechScene(next)) next.spoken = null
  return withMainText(next, mainText(scene))
}

/** Someone speaks, and the words run along as subtitles. */
export const isSpeechScene = ({ type }: Scene) => type === 'on-camera' || type === 'soundbite'

function withMainText(scene: Scene, text: string): Scene {
  const field = {
    opener: 'headline',
    fact: 'text',
    'two-pictures': 'text',
    steps: 'statement',
    number: 'explanation',
    quote: 'quote',
    'bar-chart': 'title',
    'list-item': 'title',
    document: 'title',
    context: 'term',
    'on-camera': 'script',
    soundbite: 'script',
    labels: 'title',
    end: 'question',
  }[scene.type]
  return { ...scene, [field]: text } as Scene
}

/** Everything the viewer has to read. */
function readingText(scene: Scene): string {
  switch (scene.type) {
    case 'steps':
      return `${scene.leadIn} ${scene.statement} ${scene.explanation}`
    case 'number':
      return `${scene.value} ${scene.unit ?? ''} ${scene.explanation}`
    case 'quote':
      return `${scene.quote} ${scene.name} ${scene.role ?? ''}`
    case 'list-item':
      return `${scene.title} ${scene.text}`
    case 'context':
      return `${scene.term} ${scene.explanation}`
    case 'document':
      return `${scene.title} ${scene.marked}`
    case 'end':
      return `${scene.question} ${scene.callToAction}`
    default:
      return mainText(scene)
  }
}

const CHARACTERS_PER_SECOND = 14 // German subtitle standard: 13 to 15
const WORDS_SPOKEN_PER_SECOND = 2.4
/** Seconds between two labels on a picture. */
export const LABEL_STEP = 1.2

const speakingTime = (text: string) =>
  text.split(/\s+/).filter(Boolean).length / WORDS_SPOKEN_PER_SECOND

const readAloudTypes: SceneType[] = ['opener', 'fact', 'two-pictures', 'number', 'quote', 'end']

/** Scenes whose text on screen makes sense when it is read out. */
export const canReadAloud = ({ type }: Scene) => readAloudTypes.includes(type)

/** Scenes that read out what is on screen need no subtitles. */
export const isReadAloud = (scene: Scene) => !!scene.readAloud && canReadAloud(scene)

/**
 * What a voice says in this scene. A soundbite needs the real voice of the person. A quote may be read
 * out, but then the voice first says whose words these are.
 */
export function spokenText(scene: Scene): string | null {
  if (scene.type === 'soundbite') return null
  if (scene.type === 'quote' && isReadAloud(scene)) {
    return scene.name && scene.quote ? `${scene.name} sagt: ${scene.quote}` : null
  }
  if (scene.type === 'number' && isReadAloud(scene) && !scene.explanation.includes(scene.value)) {
    const unit = scene.unit === '%' ? 'Prozent' : scene.unit
    return [scene.value, unit, scene.explanation].filter(Boolean).join(' ')
  }
  const text =
    scene.type === 'on-camera' || isReadAloud(scene) ? mainText(scene) : (scene.spoken ?? '')
  return text.trim() || null
}

/** The audio of a scene, if it still fits what is said. */
export const speechOf = (scene: Scene) =>
  scene.speech && scene.speech.text === spokenText(scene) ? scene.speech : null

export const needsSpeech = (scene: Scene) => !!spokenText(scene) && !speechOf(scene)

const PAUSE = 0.2 // seconds after someone has spoken

export function secondsFor(scene: Scene) {
  const speech = speechOf(scene)
  // The voice is never cut off.
  const voice = speech ? Math.ceil((speech.seconds + PAUSE) * 2) / 2 : 0
  if (scene.seconds) return Math.max(scene.seconds, voice)
  if (speech && scene.type === 'on-camera') return voice
  let seconds: number
  if (scene.type === 'on-camera') {
    seconds = speakingTime(scene.script)
  } else if (scene.type === 'bar-chart') {
    seconds = 4 + scene.bars.length * 0.5
  } else if (scene.type === 'labels') {
    seconds = 2.5 + scene.labels.length * LABEL_STEP
  } else {
    seconds = 0.8 + readingText(scene).length / CHARACTERS_PER_SECOND
    if (scene.keyword?.replaces) seconds += 2
  }
  // Spoken words may take longer than text that is read.
  const spoken = scene.type === 'soundbite' ? scene.script : spokenText(scene)
  const longest = speech ? voice : spoken ? Math.min(20, speakingTime(spoken)) : 0
  return Math.round(Math.max(3, longest, Math.min(12, seconds)) * 2) / 2
}

export type TimedScene = { scene: Scene; start: number; seconds: number }

/** Replaces our own look, for example to show a Reel in the colours of another publisher. */
export type Brand = {
  account: string
  /** Values for the CSS variables in player.css. */
  look: Record<`--${string}`, string>
}

/** Everything needed to play a Reel. */
export type PlayableReel = {
  timedScenes: TimedScene[]
  pictures: Picture[]
  music: string | null
  /** The text under the Reel on Instagram. */
  caption?: string
  /** The still picture on the profile page. Without one, it is the first scene. */
  cover?: Cover
  brand?: Brand
}

export function timeScenes(scenes: Scene[]): TimedScene[] {
  let start = 0
  return scenes.map((scene) => {
    const seconds = secondsFor(scene)
    const timed = { scene, start, seconds }
    start += seconds
    return timed
  })
}

export const pictureOf = (scene: Scene, pictures: Picture[]) =>
  pictures.find(({ id }) => id === scene.picture?.id)
