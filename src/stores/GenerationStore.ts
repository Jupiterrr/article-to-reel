import { makeAutoObservable, observableRef, reaction, runInAction } from 'mobx'
import { startReels } from '../generation/api'
import type { Status, Work } from '../generation/work'
import type { RootStore } from './RootStore'

const SHOW_LAST = 1500
const CONNECT_AGAIN = 3000

/** What is being done, for the editor. */
export function describeStep({ step, problems }: Work) {
  if (step === 'fix') return `Correcting ${problems} ${problems === 1 ? 'problem' : 'problems'}…`
  return {
    plan: 'Waiting…',
    write: 'Writing…',
    review: 'Checking facts…',
    design: 'Choosing pictures…',
    speak: 'Creating the voice…',
  }[step]
}

const isRunning = (work: Work | null) => !!work && !work.failure

/**
 * Shows how far the Reels of the open article are. The work itself runs on the server, see ReelJobs.
 * It goes on when the page is closed.
 */
export class GenerationStore {
  readonly rootStore: RootStore
  /** The article whose page is open. */
  private articleId: string | null = null
  private status: Status | null = null
  /** An article whose Reels were just started, until the server says how far they are. */
  private startedId: string | null = null
  /** All Reels are being made, or the last one was finished a moment ago. */
  private isMakingAll = false
  /** What could not be started: a Reel, or null for the whole article. */
  private notStarted: { reelId: string | null } | null = null

  private source: EventSource | null = null
  private timer: ReturnType<typeof setTimeout> | undefined
  private stopRefreshing: (() => void) | null = null

  constructor(rootStore: RootStore) {
    this.rootStore = rootStore
    makeAutoObservable<this, 'status' | 'source' | 'timer' | 'stopRefreshing'>(this, {
      rootStore: false,
      status: observableRef,
      source: false,
      timer: false,
      stopRefreshing: false,
    })
  }

  /** The work on a Reel, or the planning. */
  workOn(articleId: string, reelId: string | null = null): Work | null {
    if (articleId !== this.articleId) return null
    if (this.notStarted?.reelId === reelId) {
      return { step: 'plan', problems: 0, failure: 'That did not work.' }
    }
    return (reelId ? this.status?.reels[reelId] : this.status?.plan) ?? null
  }

  /** From the plan until the last Reel is done. */
  isCreating(articleId: string) {
    return articleId === this.startedId || (articleId === this.articleId && this.isMakingAll)
  }

  /** The server has started the Reels of a new article. Its page opens next. */
  hasStarted(articleId: string) {
    this.startedId = articleId
  }

  /** Makes all Reels of the open article, or one of them. Goes on where it stopped. */
  async start(reelId: string | null = null) {
    const { articleId } = this
    if (!articleId) return
    this.notStarted = null
    try {
      await startReels({ data: { articleId, reelId: reelId ?? undefined } })
      // A new connection, because the old one may be about to close.
      if (this.articleId === articleId) this.connect()
    } catch (error) {
      console.error(error)
      runInAction(() => {
        if (this.articleId === articleId) this.notStarted = { reelId }
      })
    }
  }

  /** The page of an article opens. */
  open(articleId: string) {
    this.close()
    this.articleId = articleId
    const { libraryStore } = this.rootStore
    // Something new was stored if the server has more than the page shows.
    this.stopRefreshing = reaction(
      () => {
        const { article } = libraryStore
        if (!this.status || article?.id !== articleId) return null
        const { planned, ready } = this.status
        const isShown = article.plan.length === planned && article.suggestions.length === ready
        return isShown ? null : `${planned} ${ready}`
      },
      (news) => news && void libraryStore.refresh(articleId),
    )
    this.connect()
  }

  /** The page closes. The work goes on. */
  close() {
    this.disconnect()
    clearTimeout(this.timer)
    this.stopRefreshing?.()
    this.stopRefreshing = null
    this.articleId = null
    this.status = null
    this.isMakingAll = false
    this.notStarted = null
  }

  private connect() {
    this.disconnect()
    const source = new EventSource(`/progress/${this.articleId}`)
    this.source = source
    source.onmessage = ({ data }) => this.show(JSON.parse(data) as Status)
    // After a lost connection, the browser connects again by itself, but not after an error page.
    source.onerror = () => {
      if (source.readyState !== EventSource.CLOSED) return
      setTimeout(() => {
        const isMissing = this.rootStore.libraryStore.articleStatus === 'missing'
        if (this.source === source && !isMissing) this.connect()
      }, CONNECT_AGAIN)
    }
  }

  private disconnect() {
    this.source?.close()
    this.source = null
  }

  private show(status: Status) {
    this.status = status
    this.startedId = null
    clearTimeout(this.timer)
    if (status.isCreating) this.isMakingAll = true
    else if (this.isMakingAll) {
      // So the last cover can be seen before the page changes.
      const pause = status.planned ? SHOW_LAST : 0
      this.timer = setTimeout(() => runInAction(() => (this.isMakingAll = false)), pause)
    }
    // Browsers allow only a few connections at the same time.
    const isBusy = status.isCreating || [status.plan, ...Object.values(status.reels)].some(isRunning)
    if (!isBusy) this.disconnect()
  }
}
