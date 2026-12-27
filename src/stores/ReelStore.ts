import { makeAutoObservable, runInAction, toJS } from 'mobx'
import { exampleReels } from '../reel/exampleReels'
import { coverFrom, type Cover } from '../reel/cover'
import { addSpeech } from '../speech/addSpeech'
import { askForSpeech } from '../speech/createSpeech'
import { createScene, needsSpeech, timeScenes, type Picture, type Scene } from '../reel/format'
import type { RootStore } from './RootStore'

export class ReelStore {
  readonly rootStore: RootStore
  scenes: Scene[] = []
  pictures: Picture[] = []
  music: string | null = null
  /** The text under the Reel on Instagram. */
  caption = ''
  /** The cover as it was made or edited. */
  savedCover: Cover | undefined
  /** What the QA agent still found wrong with the caption or the Reel as a whole. */
  problems: string[] = []

  isCreatingVoice = false
  voiceFailure: string | null = null

  private history: Pick<ReelStore, 'scenes' | 'music' | 'caption' | 'savedCover'>[] = []
  private lastEdit: string | null = null

  constructor(rootStore: RootStore) {
    this.rootStore = rootStore
    makeAutoObservable(this, { rootStore: false })
  }

  get isEmpty() {
    return this.scenes.length === 0
  }

  get canUndo() {
    return this.history.length > 0
  }

  get timedScenes() {
    return timeScenes(this.scenes)
  }

  get totalSeconds() {
    return this.timedScenes.reduce((sum, { seconds }) => sum + seconds, 0)
  }

  loadExample() {
    const { scenes, pictures, music, caption = '' } = exampleReels[0]
    this.remember()
    this.scenes = structuredClone(scenes)
    this.pictures = [
      ...pictures,
      ...this.pictures.filter(({ id }) => !pictures.some((p) => p.id === id)),
    ]
    this.music = music
    this.caption = caption
    this.savedCover = undefined
    this.rootStore.uiStore.select(null)
  }

  /** Adds a scene after the selected one, or in the overview at the end, but before the end card. */
  addScene() {
    this.remember()
    const scene = createScene(this.isEmpty ? 'opener' : 'fact')
    const selected = this.rootStore.uiStore.selectedIndex
    const end = this.scenes.at(-1)?.type === 'end' ? this.scenes.length - 1 : this.scenes.length
    this.scenes.splice(selected < 0 ? end : selected + 1, 0, scene)
    this.rootStore.uiStore.select(scene.id)
  }

  /** Replaces a scene. Edits in a row with the same key, such as typing, are one step for undo. */
  updateScene(scene: Scene, key?: string) {
    const index = this.scenes.findIndex((s) => s.id === scene.id)
    if (index < 0) return
    this.remember(key && `${scene.id}:${key}`)
    this.scenes[index] = scene
  }

  get missesVoice() {
    return this.scenes.some(needsSpeech)
  }

  /** Reads the scripts aloud that have no audio yet, or have changed since. */
  async createVoice() {
    this.isCreatingVoice = true
    this.voiceFailure = null
    const { scenes, failure } = await addSpeech(toJS(this.scenes), (text) =>
      askForSpeech({ data: { text } }),
    )
    runInAction(() => {
      this.isCreatingVoice = false
      this.voiceFailure = failure
      // The editor may have gone on working, so only the audio is taken over.
      const voices = new Map(scenes.map(({ id, speech }) => [id, speech]))
      this.scenes = this.scenes.map((scene) =>
        needsSpeech(scene) && voices.get(scene.id)
          ? { ...scene, speech: voices.get(scene.id) }
          : scene,
      )
    })
  }

  /** A Reel without a cover of its own shows its opening. */
  get cover() {
    return this.savedCover ?? coverFrom(this.scenes)
  }

  updateCover(change: Partial<Cover>, key?: string) {
    this.remember(key && `cover:${key}`)
    this.savedCover = { ...toJS(this.cover), ...change }
  }

  setCaption(caption: string) {
    this.remember('caption')
    this.caption = caption
  }

  /** The editor has checked what the QA agent found. */
  clearProblems() {
    this.problems = []
  }

  moveScene(id: string, offset: -1 | 1) {
    const from = this.scenes.findIndex((s) => s.id === id)
    const to = from + offset
    if (from < 0 || to < 0 || to >= this.scenes.length) return
    this.remember()
    const [scene] = this.scenes.splice(from, 1)
    this.scenes.splice(to, 0, scene)
  }

  removeScene(id: string) {
    const index = this.scenes.findIndex((s) => s.id === id)
    if (index < 0) return
    this.remember()
    this.scenes.splice(index, 1)
    const next = this.scenes[Math.min(index, this.scenes.length - 1)]
    this.rootStore.uiStore.select(next?.id ?? null)
  }

  /** Takes over a whole new list of scenes as a single step for undo. */
  replaceScenes(scenes: Scene[]) {
    this.remember()
    this.scenes = scenes
  }

  /** Shows another draft's Reel. Undo must not reach back into the previous draft. */
  load(
    scenes: Scene[],
    pictures: Picture[],
    music: string | null,
    caption: string,
    problems: string[],
    cover?: Cover,
  ) {
    this.scenes = scenes
    this.pictures = pictures
    this.music = music
    this.caption = caption
    this.problems = problems
    this.savedCover = cover
    this.voiceFailure = null
    this.history = []
    this.lastEdit = null
  }

  /** Returns the ID of the new picture, or null if it could not be stored or the draft was left. */
  async addPicture(file: File) {
    const { draftsStore } = this.rootStore
    const draftId = draftsStore.openId
    const picture = await draftsStore.storePicture(file)
    // Another draft may be open by now. The picture does not belong there.
    if (!picture || draftsStore.openId !== draftId || draftsStore.openStatus !== 'ready') return null
    runInAction(() => this.pictures.push(picture))
    return picture.id
  }

  undo() {
    const previous = this.history.pop()
    if (!previous) return
    this.scenes = previous.scenes
    this.music = previous.music
    this.caption = previous.caption
    this.savedCover = previous.savedCover
    this.lastEdit = null
    const { uiStore } = this.rootStore
    if (uiStore.selectedIndex < 0) uiStore.select(null)
  }

  /** Saves the current Reel for undo. Repeated edits with the same key are saved once. */
  private remember(key: string | null = null) {
    if (key && key === this.lastEdit) return
    this.history.push({
      scenes: toJS(this.scenes),
      music: this.music,
      caption: this.caption,
      savedCover: toJS(this.savedCover),
    })
    this.lastEdit = key
  }
}
