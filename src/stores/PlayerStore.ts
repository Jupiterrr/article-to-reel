import type { HyperframesPlayer } from '@hyperframes/player'
import { makeAutoObservable } from 'mobx'

type Listeners = {
  /** The Reel is loaded and can be played or moved to a moment. */
  onReady: () => void
  /** Playback moved on. */
  onProgress?: (time: number) => void
}

/** Controls one player. Knows nothing about the editor, so examples can use it too. */
export class PlayerStore {
  isPlaying = false
  currentTime = 0
  /** Starts by itself the next time a Reel has loaded. */
  autoPlays = false
  /** Plays from this moment the next time a Reel has loaded. */
  playsFrom: number | null = null

  private readonly listeners: Listeners
  private player: HyperframesPlayer | null = null
  /** Paused by the viewer, so play continues instead of starting over. */
  private canResume = false

  constructor(listeners: Listeners) {
    this.listeners = listeners
    makeAutoObservable<this, 'player' | 'listeners'>(this, { player: false, listeners: false })
  }

  /** Connects the player on the page. Returns a function that disconnects it. */
  connect(player: HyperframesPlayer) {
    this.player = player
    const events = {
      ready: () => this.ready(),
      play: () => this.setPlaying(true),
      pause: () => this.setPlaying(false),
      ended: () => this.finish(),
      timeupdate: () => this.setTime(player.currentTime),
    }
    for (const [name, handler] of Object.entries(events)) player.addEventListener(name, handler)
    return () => {
      for (const [name, handler] of Object.entries(events))
        player.removeEventListener(name, handler)
      this.player = null
      this.isPlaying = false
    }
  }

  /** The player has loaded: start a freshly opened Reel, otherwise only show the current moment. */
  private ready() {
    if (this.playsFrom !== null) {
      this.playFrom(this.playsFrom)
      this.playsFrom = null
      return
    }
    if (!this.autoPlays) return this.listeners.onReady()
    this.autoPlays = false
    this.toggle()
  }

  /** Plays or pauses. A Reel that was not paused starts at the given moment. */
  toggle(from = 0) {
    if (!this.player?.ready) return
    if (this.isPlaying) {
      this.canResume = true
      this.player.pause()
      return
    }
    if (!this.canResume) this.player.seek(from)
    this.canResume = false
    this.player.play()
  }

  /** Stops playback, for example when the editor starts typing. */
  stop() {
    if (this.isPlaying) this.player?.pause()
    this.isPlaying = false
    this.canResume = false
  }

  /** Stops at a moment. */
  showMoment(time: number) {
    this.stop()
    if (!this.player?.ready) return
    this.player.seek(time)
    this.currentTime = time
  }

  playFrom(time: number) {
    this.showMoment(time)
    this.canResume = true
    this.toggle()
  }

  private setPlaying(isPlaying: boolean) {
    this.isPlaying = isPlaying
  }

  private finish() {
    this.isPlaying = false
    this.canResume = false
  }

  private setTime(time: number) {
    this.currentTime = time
    if (this.isPlaying) this.listeners.onProgress?.(time)
  }
}
