import { makeAutoObservable, runInAction, toJS } from 'mobx'
import { applyChanges } from './applyChanges'
import { askChat } from '../server/chat/api'
import type { ChatAnswer } from '../shared/chatSchema'
import type { RootStore } from './RootStore'

export type ChatMessage = {
  id: number
  role: 'user' | 'assistant'
  text: string
  /** What changed in the Reel, written by the app and not by the AI. */
  changes?: string[]
  failed?: boolean
}

const MESSAGES_SENT = 7

export class ChatStore {
  readonly rootStore: RootStore
  messages: ChatMessage[] = []
  isWaiting = false
  /** Goes up with each question and each draft change, so late answers can be recognised. */
  private round = 0

  constructor(rootStore: RootStore) {
    this.rootStore = rootStore
    makeAutoObservable(this, { rootStore: false })
  }

  async send(text: string) {
    if (this.isWaiting || !text.trim()) return
    this.add({ role: 'user', text: text.trim() })
    this.isWaiting = true
    const round = ++this.round
    const { reelStore, uiStore } = this.rootStore
    const reelBefore = JSON.stringify(reelStore.scenes)

    try {
      const result = await askChat({
        data: {
          messages: this.messages
            .filter(({ failed }) => !failed)
            .slice(-MESSAGES_SENT)
            .map(({ role, text }) => ({ role, text })),
          selectedSceneId: uiStore.selectedSceneId,
          scenes: toJS(reelStore.scenes),
          pictures: reelStore.pictures.map(({ id, name }) => ({ id, name: name.slice(0, 200) })),
        },
      })
      if (round !== this.round) return
      if (!result.ok) return this.fail(result.message)
      if (result.answer.changes.length && JSON.stringify(reelStore.scenes) !== reelBefore) {
        return this.fail('You edited the Reel in the meantime, so I kept your version. Ask again.')
      }
      this.apply(result.answer)
    } catch (error) {
      console.error(error)
      if (round !== this.round) return
      this.fail('That did not work. Nothing was changed.')
    } finally {
      runInAction(() => {
        if (round === this.round) this.isWaiting = false
      })
    }
  }

  /** Shows another draft's chat. */
  load(messages: ChatMessage[]) {
    this.messages = messages
    this.isWaiting = false
    this.round++
  }

  /** The editor leaves the draft before the answer is there. */
  giveUp() {
    this.fail('You left before the answer arrived. Nothing was changed. Ask again.')
  }

  private apply({ reply, changes }: ChatAnswer) {
    const { reelStore, uiStore } = this.rootStore
    const result = applyChanges(toJS(reelStore.scenes), reelStore.pictures, changes)
    if (changes.length) {
      uiStore.setView('reel')
      reelStore.replaceScenes(result.scenes)
      uiStore.select(result.firstTouchedId ?? uiStore.selectedScene?.id ?? null)
    }
    this.add({ role: 'assistant', text: reply, changes: result.summary })
  }

  private fail(text: string) {
    this.add({ role: 'assistant', text, failed: true })
  }

  private add(message: Omit<ChatMessage, 'id'>) {
    this.messages.push({ id: this.messages.length, ...message })
  }
}
