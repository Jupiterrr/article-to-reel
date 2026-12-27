import { makeAutoObservable } from 'mobx'
import { STILL_MOMENT } from '../reel/buildReel'
import type { RootStore } from './RootStore'

export class UiStore {
  readonly rootStore: RootStore
  /** Null is the overview of the whole Reel. */
  selectedSceneId: string | null = null
  view: 'reel' | 'article' = 'reel'

  constructor(rootStore: RootStore) {
    this.rootStore = rootStore
    makeAutoObservable(this, { rootStore: false })
  }

  get selectedIndex() {
    return this.rootStore.reelStore.scenes.findIndex((s) => s.id === this.selectedSceneId)
  }

  get selectedScene() {
    return this.rootStore.reelStore.scenes[this.selectedIndex] ?? null
  }

  /** Where the selected scene is in the Reel. Null in the overview. */
  get selectedTime() {
    return this.rootStore.reelStore.timedScenes[this.selectedIndex] ?? null
  }

  setView(view: 'reel' | 'article') {
    this.rootStore.playerStore.stop()
    this.view = view
  }

  /** The editor picked a scene, or null for the overview: stop playing and show it. */
  select(id: string | null) {
    this.selectedSceneId = id
    if (id) this.rootStore.playerStore.autoPlays = false
    this.showSelected()
  }

  /** Jumps to a moment where the scene's text has fully appeared. The overview shows the first. */
  showSelected() {
    const { playerStore, reelStore } = this.rootStore
    const timed = this.selectedTime ?? reelStore.timedScenes[0]
    if (timed) playerStore.showMoment(timed.start + timed.seconds * STILL_MOMENT)
    else playerStore.stop()
  }

  /** Playback moved on: a single scene stops at its end, the overview plays the whole Reel. */
  stayInScene(time: number) {
    const timed = this.selectedTime
    if (timed && time >= timed.start + timed.seconds - 0.1) this.showSelected()
  }
}
