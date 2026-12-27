import { ArticleStore } from './ArticleStore'
import { ChatStore } from './ChatStore'
import { DraftsStore } from './DraftsStore'
import { GenerationStore } from './GenerationStore'
import { LibraryStore } from './LibraryStore'
import { PlayerStore } from './PlayerStore'
import { ReelStore } from './ReelStore'
import { UiStore } from './UiStore'

export class RootStore {
  readonly reelStore: ReelStore
  readonly uiStore: UiStore
  readonly playerStore: PlayerStore
  readonly chatStore: ChatStore
  readonly articleStore: ArticleStore
  readonly generationStore: GenerationStore
  readonly draftsStore: DraftsStore
  readonly libraryStore: LibraryStore

  constructor() {
    this.reelStore = new ReelStore(this)
    this.uiStore = new UiStore(this)
    this.playerStore = new PlayerStore({
      onReady: () => this.uiStore.showSelected(),
      onProgress: (time) => this.uiStore.stayInScene(time),
    })
    this.chatStore = new ChatStore(this)
    this.articleStore = new ArticleStore(this)
    this.generationStore = new GenerationStore(this)
    this.draftsStore = new DraftsStore(this)
    this.libraryStore = new LibraryStore(this)
  }
}
