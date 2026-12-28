import { makeAutoObservable, observableRef, runInAction } from 'mobx'
import type { ImportedPicture } from '../pdf-import/importPdf'
import type { Article } from '../shared/article'
import {
  chooseStory,
  deleteArticle,
  importArticle,
  readArticle,
  readBriefing,
  readOverview,
} from '../server/articles/api'
import { deleteDraft, selectReel } from '../server/drafts/api'
import type { Overview, StoredArticle } from '../shared/types'
import type { RootStore } from './RootStore'

/** What is stored: the lists on the start page and the article that is open. */
export class LibraryStore {
  readonly rootStore: RootStore
  /** Null until it is loaded. */
  overview: Overview | null = null
  article: StoredArticle | null = null
  articleStatus: 'loading' | 'ready' | 'missing' | 'failed' = 'loading'
  loadFailed = false
  private openId: string | null = null
  private requests = 0
  /** The request whose answer is shown. */
  private shownRequest = 0

  constructor(rootStore: RootStore) {
    this.rootStore = rootStore
    makeAutoObservable(this, {
      rootStore: false,
      overview: observableRef,
      article: observableRef,
    })
  }

  async loadOverview() {
    try {
      const overview = await readOverview()
      runInAction(() => {
        this.overview = overview
        this.loadFailed = false
      })
    } catch (error) {
      console.error(error)
      runInAction(() => (this.loadFailed = true))
    }
  }

  /** Returns false if that failed. */
  deleteArticle(id: string) {
    return this.remove(() => deleteArticle({ data: { id } }))
  }

  /** Returns false if that failed. */
  deleteDraft(id: string) {
    return this.remove(() => deleteDraft({ data: { id } }))
  }

  private async remove(request: () => Promise<void>) {
    try {
      await request()
    } catch (error) {
      console.error(error)
      return false
    }
    await this.loadOverview()
    return true
  }

  async openArticle(id: string) {
    this.openId = id
    this.articleStatus = 'loading'
    const request = ++this.requests
    let article: StoredArticle | null = null
    let failed = false
    try {
      article = await readArticle({ data: { id } })
    } catch (error) {
      console.error(error)
      failed = true
    }
    runInAction(() => {
      if (this.openId !== id) return
      this.showArticle(article, request)
      this.articleStatus = failed ? 'failed' : article ? 'ready' : 'missing'
    })
  }

  closeArticle() {
    this.openId = null
    this.article = null
  }

  /** Something new was stored for this article. Reads it again if it is open. */
  async refresh(id: string) {
    if (this.openId !== id) return
    const request = ++this.requests
    try {
      const article = await readArticle({ data: { id } })
      runInAction(() => {
        if (this.openId === id && article) this.showArticle(article, request)
      })
    } catch (error) {
      console.error(error) // It is stored and appears when the page is opened again.
    }
  }

  /** Reels finish at the same time. An older answer that arrives late lacks the newest one. */
  private showArticle(article: StoredArticle | null, request: number) {
    if (request < this.shownRequest) return
    this.shownRequest = request
    this.article = article
  }

  async importArticle(pdf: File, article: Article, pictures: ImportedPicture[], storyId: string) {
    const data = new FormData()
    data.set('pdf', pdf)
    const texts = pictures.map(({ id, name, credit }) => ({ id, name, credit }))
    data.set('import', JSON.stringify({ article, storyId, pictures: texts }))
    pictures.forEach(({ id, file }) => data.set(id, file))
    return importArticle({ data })
  }

  /** Returns null if that failed. */
  async readBriefing(id: string) {
    try {
      return await readBriefing({ data: { id } })
    } catch (error) {
      console.error(error)
      return null
    }
  }

  /** Starts the Reels of another story. Returns the ID of its article, or null if that failed. */
  async createFromStory(briefingId: string, storyId: string) {
    try {
      const stored = await chooseStory({ data: { briefingId, storyId } })
      // Someone may have chosen it in another window.
      if (!stored.plan.length) this.rootStore.generationStore.hasStarted(stored.id)
      return stored.id
    } catch (error) {
      console.error(error)
      return null
    }
  }

  /** Returns the ID of the draft, or null if that failed. */
  async select(articleId: string, reelId: string) {
    this.rootStore.draftsStore.requestFailed = false
    try {
      return await selectReel({ data: { articleId, reelId } })
    } catch (error) {
      console.error(error)
      runInAction(() => (this.rootStore.draftsStore.requestFailed = true))
      return null
    }
  }
}
