import { makeAutoObservable, observableRef, reaction, runInAction, toJS } from 'mobx'
import { upgradeScene } from '../drafts/upgradeScene'
import type { Article } from '../article/article'
import type { Picture } from '../reel/format'
import { addPicture, readDraft, saveDraft } from '../storage/api'
import { shortId } from '../storage/names'
import type { Draft, SaveAnswer } from '../storage/types'
import type { RootStore } from './RootStore'

const SAVE_DELAY = 500
const RETRY_DELAY = 5000
/** Browsers allow 64 KiB for all requests together that go on when the page closes. */
const MOST_KEPT_ALIVE = 60_000

const emptyDraft = (id: string): Draft => ({
  id,
  title: 'Untitled Reel',
  articleId: null,
  reelId: null,
  updatedAt: 0,
  scenes: [],
  pictures: [],
  music: null,
  caption: '',
  problems: [],
  messages: [],
})

/** Saves the open draft and connects it to the editor's stores. */
export class DraftsStore {
  readonly rootStore: RootStore
  saveFailed = false
  /** A picture or a new draft could not be stored. The editor can try it again. */
  requestFailed = false
  /** Why the last changes of a draft cannot be saved at all. */
  private refused: { draftId: string; reason: Exclude<SaveAnswer, 'saved'> } | null = null

  openId: string | null = null
  openStatus: 'loading' | 'ready' | 'missing' | 'failed' = 'loading'
  /** Where the open draft comes from. The editor does not change this. */
  origin: Pick<Draft, 'title' | 'articleId' | 'reelId'> = emptyDraft('')

  private articlePictures = new Set<string>()
  private isStored = false
  /** Tells this page from other windows with the same draft. */
  private readonly pageId = shortId()
  /** What is not stored yet, by draft. It stays here until it is, also after leaving the editor. */
  private unsaved = new Map<string, Draft>()
  /** The version of each draft that this page has opened or saved last. */
  private knownVersions = new Map<string, number>()
  private sending: Promise<void> | null = null
  private keptAlive = 0
  private lastSave = 0
  private retryTimer: ReturnType<typeof setTimeout> | undefined
  private hasUnsavedChanges = false
  private saveTimer: ReturnType<typeof setTimeout> | undefined
  private stopWatching: (() => void) | null = null

  constructor(rootStore: RootStore) {
    this.rootStore = rootStore
    makeAutoObservable<
      this,
      'pageId' | 'unsaved' | 'knownVersions' | 'sending' | 'keptAlive' | 'retryTimer'
    >(this, {
      rootStore: false,
      origin: observableRef,
      pageId: false,
      unsaved: false,
      knownVersions: false,
      sending: false,
      keptAlive: false,
      retryTimer: false,
    })
  }

  /** Not shown over another draft that is open by now. */
  get conflict() {
    if (!this.refused || (this.openId && this.openId !== this.refused.draftId)) return null
    return this.refused.reason
  }

  /** The open draft has nothing in it that would be worth keeping. */
  private get isEmpty() {
    const { reelStore, chatStore } = this.rootStore
    return (
      reelStore.isEmpty &&
      !reelStore.pictures.length &&
      !reelStore.caption &&
      !chatStore.messages.length
    )
  }

  /** Shows a draft in the editor. A new draft has an ID but is not stored yet. */
  async open(id: string, isNew: boolean) {
    this.openId = id
    this.openStatus = 'loading'
    this.refused = null
    let stored: Awaited<ReturnType<typeof readDraft>> = null
    let failed = false
    try {
      // The last change may still be on its way.
      await this.sending
      stored = await readDraft({ data: { id } })
    } catch (error) {
      console.error(error)
      failed = true
    }
    runInAction(() => {
      // The editor may have moved on to another draft while this one was loading.
      if (this.openId !== id || this.openStatus !== 'loading') return
      if (failed || (!stored && !isNew)) {
        this.openStatus = failed ? 'failed' : 'missing'
        return
      }
      const unsaved = this.unsaved.get(id)
      this.isStored = !!stored || !!unsaved
      if (stored && !unsaved) this.knownVersions.set(id, stored.draft.updatedAt)
      this.show(unsaved ?? stored?.draft ?? emptyDraft(id), stored?.article, stored?.articlePictures)
      this.openStatus = 'ready'
      this.stopWatching = reaction(
        () => this.contents(),
        () => this.saveSoon(),
      )
    })
  }

  /** Saves the last change and empties the editor. */
  close() {
    const { chatStore } = this.rootStore
    if (chatStore.isWaiting) {
      chatStore.giveUp()
      this.hasUnsavedChanges = true
    }
    this.saveNow()
    this.stopWatching?.()
    this.stopWatching = null
    this.hasUnsavedChanges = false
    this.openId = null
    this.show(emptyDraft(''))
  }

  /** Saves the open draft if it has changes that are not stored yet. */
  saveNow() {
    clearTimeout(this.saveTimer)
    if (!this.openId || !this.hasUnsavedChanges) return
    this.hasUnsavedChanges = false
    if (this.conflict || (this.isEmpty && !this.isStored)) return
    this.isStored = true
    // Always later than the save before, also if the clock was set back.
    this.lastSave = Math.max(Date.now(), this.lastSave + 1)
    this.unsaved.set(this.openId, {
      id: this.openId,
      updatedAt: this.lastSave,
      savedBy: this.pageId,
      ...this.contents(),
    })
    void this.sendAll()
  }

  /** Starts saving. Returns true if closing the page now could lose something. */
  isSaving() {
    this.saveNow()
    return this.unsaved.size > 0
  }

  /** The page closes, so there is no time to wait for a save that is running. */
  leavePage() {
    const running = new Set(this.unsaved.values())
    this.saveNow()
    for (const draft of this.unsaved.values()) if (!running.has(draft)) void this.send(draft)
  }

  /** Stores a picture the editor added. Returns null if that failed. */
  async storePicture(file: File): Promise<Picture | null> {
    if (!this.openId) return null
    this.requestFailed = false
    const id = shortId()
    const data = new FormData()
    data.set('draftId', this.openId)
    data.set('pictureId', id)
    data.set('file', file)
    try {
      return { id, name: file.name, url: await addPicture({ data }) }
    } catch (error) {
      console.error(error)
      runInAction(() => (this.requestFailed = true))
      return null
    }
  }

  /** Sends what is not stored yet, one save after the other. What fails is tried again later. */
  private async sendAll() {
    if (this.sending) return
    clearTimeout(this.retryTimer)
    this.sending = this.sendUntilStored()
    await this.sending
    this.sending = null
    if (this.unsaved.size) {
      this.retryTimer = setTimeout(() => void this.sendAll(), RETRY_DELAY)
    }
  }

  private async sendUntilStored() {
    const failed = new Set<string>()
    while (true) {
      const next = [...this.unsaved.values()].find(({ id }) => !failed.has(id))
      if (!next) break
      if (!(await this.send(next))) failed.add(next.id)
    }
    runInAction(() => (this.saveFailed = failed.size > 0))
  }

  /** Returns false if the storage could not be reached. */
  private async send(draft: Draft) {
    const { id, updatedAt } = draft
    try {
      const basedOn = this.knownVersions.get(id) ?? null
      const answer = await saveDraft({ data: { draft, basedOn }, fetch: this.fetchKeptAlive })
      if (answer === 'saved') {
        this.knownVersions.set(id, updatedAt)
        // It may have changed again while it was sent.
        if (this.unsaved.get(id) === draft) this.unsaved.delete(id)
      } else {
        this.unsaved.delete(id)
        runInAction(() => (this.refused = { draftId: id, reason: answer }))
      }
      return true
    } catch (error) {
      console.error(error)
      return false
    }
  }

  /** The request goes on when the page closes, if it is small enough. */
  private fetchKeptAlive = async (...[url, options]: Parameters<typeof fetch>) => {
    const { size } = new Blob([String(options?.body ?? '')])
    const keepalive = this.keptAlive + size <= MOST_KEPT_ALIVE
    if (!keepalive) return fetch(url, options)
    this.keptAlive += size
    try {
      return await fetch(url, { ...options, keepalive })
    } finally {
      this.keptAlive -= size
    }
  }

  private saveSoon() {
    this.hasUnsavedChanges = true
    clearTimeout(this.saveTimer)
    this.saveTimer = setTimeout(() => this.saveNow(), SAVE_DELAY)
  }

  /** What gets stored, as plain data. */
  private contents() {
    const { reelStore, chatStore } = this.rootStore
    const { title, articleId, reelId } = this.origin
    return {
      title,
      articleId,
      reelId,
      scenes: toJS(reelStore.scenes),
      pictures: toJS(reelStore.pictures).filter(({ id }) => !this.articlePictures.has(id)),
      music: reelStore.music,
      cover: toJS(reelStore.savedCover),
      caption: reelStore.caption,
      problems: toJS(reelStore.problems),
      messages: toJS(chatStore.messages),
    }
  }

  private show(draft: Draft, article: Article | null = null, articlePictures: Picture[] = []) {
    const { pictures, music, cover, caption, problems, messages } = draft
    const { reelStore, articleStore, chatStore, uiStore, playerStore } = this.rootStore
    const scenes = draft.scenes.map(upgradeScene)
    this.origin = draft
    this.articlePictures = new Set(articlePictures.map(({ id }) => id))
    playerStore.autoPlays = scenes.length > 0
    reelStore.load(scenes, [...articlePictures, ...pictures], music, caption, problems, cover)
    articleStore.show(article)
    chatStore.load(messages)
    uiStore.setView('reel')
    uiStore.select(null)
  }
}
