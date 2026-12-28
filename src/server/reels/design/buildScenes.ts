import { isPicture, type Article } from '../../../shared/article'
import { canReadAloud, createScene, type defaultLook, type Scene } from '../../../reel/format'
import type { ReelForm } from '../../../shared/angle'
import type { ReelDesign } from './designReel'
import type { Outline, OutlineScene } from '../outlineSchema'

type SceneDesign = ReelDesign['scenes'][number]
type Look = Partial<Pick<Scene, keyof typeof defaultLook>>

const MOST_USES = 2 // of the same picture in one Reel
const LONGEST_LABEL = 30 // characters
const LONGEST_QUESTION = 120
const MOST_HIGHLIGHTS = 2 // see styleGuide.ts
const CALL_TO_ACTION = 'Die ganze Geschichte: thepioneer.de'

/**
 * Joins the texts of the outline with the design. The texts are taken over word for word,
 * so the design step cannot change a fact. All scenes are plain except the opener and the
 * highlights, however many effects the AI would like.
 */
export function buildScenes(
  outline: Outline,
  design: ReelDesign,
  article: Article,
  form: ReelForm = 'slides',
): Scene[] {
  const usedPictures: (string | null)[] = [] // one entry per scene
  const highlights = highlightsOf(outline, design, form)
  const background = design.serious ? 'black' : 'gradient'
  let hasFigure = false // A key fact shows one figure large

  const scenes = outline.scenes.map((scene, i): Scene => {
    const sceneDesign = design.scenes.find(({ number }) => number === i + 1)
    const picture = pictureOf(sceneDesign, article, usedPictures)
    usedPictures.push(picture?.id ?? null)
    const { sources } = scene
    const plain: Look = { sources, picture, background, textEffect: 'rise' }

    if (form === 'talking-head' && scene.layout === 'text') {
      // Photos are wide. Filling the tall screen would cut off faces.
      const above = picture && { ...picture, frame: 'half' as const }
      return createScene('on-camera', {
        sources,
        picture: above,
        background,
        script: scene.text,
      })
    }
    if (form === 'key-fact' && !hasFigure) {
      const figure = figureOf(scene, sceneDesign)
      hasFigure = !!figure
      if (figure)
        return createScene('number', {
          ...plain,
          ...figure,
          explanation: textBelow(figure, scene.text),
        })
    }
    if (i === 0) {
      return createScene('opener', {
        ...plain,
        label: labelOf(design),
        headline: scene.text,
        textEffect: 'word-build',
        keyword: keywordOf(scene, form === 'key-fact' ? 'box' : 'serif'),
      })
    }
    if (form === 'list') {
      const [title, ...text] = scene.text.split(': ')
      return createScene('list-item', { ...plain, number: String(i), title, text: text.join(': ') })
    }
    const highlight = highlights.get(i)
    const look: Look = {
      ...plain,
      background: highlight && !picture && !design.serious ? 'lilac' : background,
      keyword: highlight === 'phrase' ? keywordOf(scene, 'marker') : null,
    }
    if (scene.layout === 'quote' && scene.speaker) {
      // "Mira Holt, Verkehrsplanerin" is a name and a role.
      const [name, ...role] = scene.speaker.split(', ')
      return createScene('quote', {
        ...look,
        quote: withoutQuotationMarks(scene.text),
        name,
        role: role.join(', ') || null,
      })
    }
    if (highlight === 'figure') {
      const figure = figureOf(scene, sceneDesign)!
      return createScene('number', { ...look, ...figure, explanation: textBelow(figure, scene.text) })
    }
    return createScene('fact', { ...look, text: scene.text })
  })

  const question = questionOf(design)
  if (question)
    scenes.push(
      createScene('end', {
        background,
        question,
        callToAction: CALL_TO_ACTION,
      }),
    )
  // The speaker goes on while a figure or a quote is shown, and asks the question at the end.
  if (form !== 'talking-head') return scenes
  return scenes.map((scene) => (canReadAloud(scene) ? { ...scene, readAloud: true } : scene))
}

/** No label is better than a long one. */
function labelOf({ label }: ReelDesign) {
  const text = label.trim()
  return text && text.length <= LONGEST_LABEL ? text : null
}

/** Only the question itself. Models sometimes add notes after it. */
function questionOf({ question }: ReelDesign) {
  const [text] = question.trim().match(/^[^?]+\?/) ?? ['']
  return text.length <= LONGEST_QUESTION ? text : ''
}

/** The highlighted scenes and what stands out in them: one big figure at most, or a phrase. */
function highlightsOf({ scenes }: Outline, design: ReelDesign, form: ReelForm) {
  const highlights = new Map<number, 'figure' | 'phrase'>()
  // A key fact has only its figure, and the points of a list weigh the same.
  if (form === 'key-fact' || form === 'list') return highlights
  scenes.forEach((scene, i) => {
    const sceneDesign = design.scenes.find(({ number }) => number === i + 1)
    if (i === 0 || !sceneDesign?.highlight) return
    if (highlights.size >= MOST_HIGHLIGHTS || highlights.has(i - 1)) return
    if (figureOf(scene, sceneDesign) && ![...highlights.values()].includes('figure')) highlights.set(i, 'figure')
    else if (keywordOf(scene, 'marker')) highlights.set(i, 'phrase')
  })
  return highlights
}

/** The figure that fills the screen, if it is really in the text. */
function figureOf({ layout, text }: OutlineScene, design: SceneDesign | undefined) {
  const figure = design?.figure
  return layout === 'number' && figure && containsFigure(text, figure.value) ? figure : null
}

/** The sentence goes on below the large figure, so the figure at its start is not shown twice. */
export function textBelow({ value, unit }: { value: string; unit: string | null }, text: string) {
  const names = unit === '%' ? ['%', 'Prozent'] : [unit ?? '']
  for (const name of names) {
    for (const start of [`${value} ${name}`.trim(), `${value}${name}`]) {
      if (text.startsWith(`${start} `)) return text.slice(start.length).trim()
    }
  }
  return text
}

function keywordOf({ emphasis, text }: OutlineScene, style: 'serif' | 'marker' | 'box') {
  return emphasis && text.includes(emphasis) ? { text: emphasis, style, replaces: null } : null
}

function pictureOf(
  design: SceneDesign | undefined,
  { blocks }: Article,
  used: (string | null)[],
): Scene['picture'] {
  if (!design?.picture) return null
  const { id, frame, focusX, focusY } = design.picture
  const block = blocks.filter(isPicture).find((picture) => picture.id === id)
  const uses = used.filter((usedId) => usedId === id).length
  if (!block || uses >= MOST_USES || used.at(-1) === id) return null
  if (block.type === 'chart') return { id, frame: 'card', effect: 'still', focus: null }
  return { id, frame, effect: 'still', focus: { x: inPercent(focusX), y: inPercent(focusY) } }
}

const inPercent = (value: number) => Math.round(Math.min(100, Math.max(0, value)))

/** "4" is not a figure of a text that says "14" or "4,4". */
function containsFigure(text: string, value: string) {
  if (!/\d/.test(value)) return false
  const index = text.indexOf(value)
  if (index < 0) return false
  const before = text.slice(0, index)
  const after = text.slice(index + value.length)
  return !/\d[.,]?$/.test(before) && !/^[.,]?\d/.test(after)
}

const withoutQuotationMarks = (text: string) => text.replace(/^[„“”"»«]+|[„“”"»«]+$/g, '')
