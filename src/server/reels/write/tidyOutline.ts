import type { Outline, OutlineScene } from '../outlineSchema'

/** Repairs small slips that need no AI: a highlight that is not in the text, or a speaker without a quote. */
export const tidyOutline = (outline: Outline): Outline => ({
  ...outline,
  scenes: outline.scenes.map((scene) => ({
    ...scene,
    emphasis: emphasisOf(scene),
    speaker: (scene.layout === 'quote' && scene.speaker?.trim()) || null,
  })),
})

/** Written as in the text, or null if it is not there. */
function emphasisOf({ text, emphasis }: OutlineScene) {
  const wanted = emphasis?.trim()
  if (!wanted) return null
  const index = text.toLowerCase().indexOf(wanted.toLowerCase())
  return index < 0 ? null : text.slice(index, index + wanted.length)
}
