import { makeAutoObservable, observableRef, runInAction } from 'mobx'
import type { Article } from '../shared/article'
import { importPdf, type ImportedPicture } from '../pdf-import/importPdf'
import { ImportError, type PdfProblem } from '../pdf-import/pdfProblems'
import { storyChoices, type StoryChoice } from '../shared/stories'
import type { RootStore } from './RootStore'

/** A briefing that was read, but is not stored until the editor has chosen a story. */
export type WaitingImport = {
  file: File
  article: Article
  pictures: ImportedPicture[]
  stories: (StoryChoice & { pictureUrl: string | null })[]
}

export class ArticleStore {
  readonly rootStore: RootStore
  article: Article | null = null
  isImporting = false
  waiting: WaitingImport | null = null
  error: string | null = null
  /** Why the last PDF could not be read. */
  problem: PdfProblem | null = null

  constructor(rootStore: RootStore) {
    this.rootStore = rootStore
    makeAutoObservable(this, { rootStore: false, article: observableRef, waiting: observableRef })
  }

  /**
   * Reads the PDF. Of a single article, the Reels are started and its ID is returned. A briefing
   * waits for the editor to choose a story. Returns null then, and if the import failed.
   */
  import(file: File) {
    return this.run(async () => {
      const { article, pictures } = await importPdf(file)
      const choices = storyChoices(article)
      if (choices.length <= 1) return this.create(file, article, pictures, choices[0]?.id ?? 'main')
      const stories = choices.map((story) => {
        const picture = pictures.find(({ id }) => id === story.pictureId)
        return { ...story, pictureUrl: picture ? URL.createObjectURL(picture.file) : null }
      })
      runInAction(() => (this.waiting = { file, article, pictures, stories }))
      return null
    })
  }

  /** Stores the briefing and starts the Reels of one story. Returns the ID of its article. */
  async choose(storyId: string) {
    const { waiting } = this
    if (!waiting) return null
    const { file, article, pictures } = waiting
    const id = await this.run(() => this.create(file, article, pictures, storyId))
    // After an error the choice stays open, so nobody has to import again.
    if (id) this.cancel()
    return id
  }

  cancel() {
    this.waiting?.stories.forEach(({ pictureUrl }) => pictureUrl && URL.revokeObjectURL(pictureUrl))
    this.waiting = null
    this.error = null
  }

  private async create(file: File, article: Article, pictures: ImportedPicture[], storyId: string) {
    const { libraryStore, generationStore } = this.rootStore
    const stored = await libraryStore.importArticle(file, article, pictures, storyId)
    generationStore.hasStarted(stored.id)
    return stored.id
  }

  /** Keeps the reason if it fails. */
  private async run(work: () => Promise<string | null>) {
    if (this.isImporting) return null
    this.isImporting = true
    this.error = null
    this.problem = null
    try {
      return await work()
    } catch (error) {
      runInAction(() => {
        if (error instanceof ImportError) this.problem = error.problem
        else this.error = 'The article could not be imported.'
      })
      if (error instanceof ImportError) console.warn(error.message, error.cause ?? '')
      else console.error(error)
      return null
    } finally {
      runInAction(() => (this.isImporting = false))
    }
  }

  dismissProblem() {
    this.problem = null
  }

  show(article: Article | null) {
    this.article = article
    this.error = null
  }
}
