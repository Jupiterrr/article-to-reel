import { createScene, type Scene } from '../reel/format'

/** The first scene format, still found in drafts saved before the scene types existed. */
type OldScene = {
  id: string
  text: string
  layout: 'text' | 'number' | 'quote' | 'on-camera'
  pictureId: string | null
  emphasis?: string
}

export function upgradeScene(scene: Scene | OldScene): Scene {
  if ('type' in scene) return { ...createScene(scene.type), ...scene } as Scene
  const { id, text, layout, pictureId, emphasis } = scene
  const look = {
    id,
    picture: pictureId
      ? { id: pictureId, frame: 'full' as const, effect: 'settle' as const, focus: null }
      : null,
    keyword: emphasis ? { text: emphasis, style: 'serif' as const, replaces: null } : null,
  }
  if (layout === 'quote') return createScene('quote', { ...look, quote: text })
  if (layout === 'on-camera') return createScene('on-camera', { ...look, script: text })
  return createScene('fact', { ...look, text })
}
