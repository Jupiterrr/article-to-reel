import {
  changeType,
  createScene,
  mainText,
  sceneContentSchema,
  sceneTypes,
  type Picture,
  type Scene,
  type SceneType,
} from '../reel/format'
import type { Change } from '../shared/chatSchema'

export class InvalidChange extends Error {}

type SetChange = Extract<Change, { action: 'set' }>

/**
 * Applies the AI's changes to a copy of the scenes and describes each one.
 * Throws if any change does not fit the Reel, so a half-applied answer is impossible.
 */
export function applyChanges(current: Scene[], pictures: Picture[], changes: Change[]) {
  const scenes = structuredClone(current)
  const summary = new Set<string>()
  const touched = new Set<string>()
  const newIds = new Map<string, string>() // IDs made up by the AI and the ones we use

  const indexOf = (id: string) => {
    const index = scenes.findIndex((scene) => scene.id === (newIds.get(id) ?? id))
    if (index < 0) throw new InvalidChange(`Unknown scene ${id}`)
    return index
  }
  const indexAfter = (id: string | null) => (id === null ? 0 : indexOf(id) + 1)

  for (const change of changes) {
    if (change.action === 'add') {
      const scene = createScene(change.type)
      const index = indexAfter(change.afterSceneId)
      scenes.splice(index, 0, scene)
      newIds.set(change.newSceneId, scene.id)
      touched.add(scene.id)
      summary.add(`Added scene ${index + 1}: ${sceneTypes[change.type]}`)
      continue
    }

    const index = indexOf(change.sceneId)
    const scene = scenes[index]
    // The number the editor saw when asking, even if scenes moved since.
    const originalIndex = current.findIndex(({ id }) => id === scene.id)
    const describe = (what: string) => {
      if (originalIndex >= 0) summary.add(`Scene ${originalIndex + 1}: ${what}`)
    }

    switch (change.action) {
      case 'set':
        scenes[index] = setField(scene, change, pictures)
        describe(fieldNames[change.field] ?? 'new text')
        break
      case 'set-bars':
        if (scene.type !== 'bar-chart') throw new InvalidChange('Bars need a bar chart')
        scenes[index] = { ...scene, bars: change.bars, changed: true }
        describe('new values')
        break
      case 'move': {
        if (change.afterSceneId === change.sceneId) throw new InvalidChange('Moved after itself')
        scenes.splice(index, 1)
        const target = indexAfter(change.afterSceneId)
        scenes.splice(target, 0, scene)
        describe(`moved to position ${target + 1}`)
        break
      }
      case 'remove':
        scenes.splice(index, 1)
        touched.delete(scene.id)
        describe('deleted')
        continue
    }
    touched.add(scene.id)
  }

  for (const scene of scenes) {
    if (!touched.has(scene.id)) continue
    // A keyword that is not in the text would show nothing, so it is dropped.
    if (scene.keyword && !mainText(scene).includes(scene.keyword.text)) scene.keyword = null
    if (!mainText(scene).trim() && !scene.spoken) throw new InvalidChange('Empty text')
    const result = sceneContentSchema.safeParse(scene)
    if (!result.success) throw new InvalidChange(result.error.message)
  }
  return { scenes, summary: [...summary], firstTouchedId: [...touched][0] ?? null }
}

/** How the summary names a changed field. All others are texts. */
const fieldNames: Partial<Record<SetChange['field'], string>> = {
  type: 'new scene type',
  keyword: 'new keyword',
  keywordStyle: 'new keyword',
  keywordReplaces: 'new keyword',
  picture: 'new picture',
  pictureFrame: 'new picture frame',
  pictureEffect: 'new picture effect',
  secondPicture: 'new picture',
  background: 'new background',
  textEffect: 'new text effect',
  textPosition: 'new text position',
  transition: 'new transition',
  place: 'new place',
  placeDetail: 'new place',
}

/** Values that are not allowed are found by the schema check at the end. */
function setField(scene: Scene, { field, value }: SetChange, pictures: Picture[]): Scene {
  const checkPicture = () => {
    if (!pictures.some(({ id }) => id === value))
      throw new InvalidChange(`Unknown picture ${value}`)
  }
  const { keyword, picture } = scene
  switch (field) {
    case 'type':
      if (!(value in sceneTypes)) throw new InvalidChange(`Unknown type ${value}`)
      return changeType(scene, value as SceneType)
    case 'keyword':
      if (!value) return { ...scene, keyword: null }
      return {
        ...scene,
        keyword: { text: value, style: keyword?.style ?? 'serif-underline', replaces: null },
      }
    case 'keywordStyle':
    case 'keywordReplaces': {
      if (!keyword) throw new InvalidChange('No keyword')
      const change = field === 'keywordStyle' ? { style: value } : { replaces: value || null }
      return { ...scene, keyword: { ...keyword, ...change } } as Scene
    }
    case 'picture':
      if (!value) return { ...scene, picture: null }
      checkPicture()
      return {
        ...scene,
        picture: {
          id: value,
          frame: picture?.frame ?? 'full',
          effect: picture?.effect ?? 'settle',
          focus: null,
        },
      }
    case 'pictureFrame':
    case 'pictureEffect': {
      if (!picture) throw new InvalidChange('No picture')
      const key = field === 'pictureFrame' ? 'frame' : 'effect'
      return { ...scene, picture: { ...picture, [key]: value } } as Scene
    }
    case 'secondPicture':
      if (scene.type !== 'two-pictures') throw new InvalidChange('Only one picture')
      checkPicture()
      return { ...scene, secondPictureId: value }
    case 'place':
      if (!value) return { ...scene, place: null }
      return {
        ...scene,
        place: { detail: null, pin: false, ...scene.place, text: value },
        changed: true,
      }
    case 'placeDetail':
      if (!scene.place) throw new InvalidChange('No place')
      return { ...scene, place: { ...scene.place, detail: value || null }, changed: true }
    case 'background':
    case 'textEffect':
    case 'textPosition':
    case 'transition':
      return { ...scene, [field]: value } as Scene
    default:
      if (!(field in scene)) throw new InvalidChange(`${scene.type} has no ${field}`)
      return { ...scene, [field]: value.trim() || null, changed: true } as Scene
  }
}
