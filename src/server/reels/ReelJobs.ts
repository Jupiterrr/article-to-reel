import { betterOf, MOST_REVIEWS } from './review/bestVersion'
import type { Problem } from './review/reviewOutline'
import { needsSpeech, type Scene } from '../../reel/format'
import { addSpeech } from '../../shared/addSpeech'
import type { Library } from '../platform/library.server'
import type { PlannedReel, StoredArticle, Suggestion } from '../../shared/types'
import type { Steps } from './steps.server'
import { StepFailed, type Progress, type Status, type Step, type StoredWork, type Work } from '../../shared/work'

const INTERRUPTED = 'The app was restarted. Try again goes on from there.'

/** What is running in this process. Everything else is stored. */
export class Running {
  /** Articles whose Reels are all being made. Not for a single Reel that is tried again. */
  readonly creating = new Set<string>()
  /** Articles that are being planned. */
  readonly planning = new Set<string>()
  /** Reels that are being made, as "article/Reel". */
  readonly reels = new Set<string>()
  /** Who wants to know about changes, by article. */
  readonly listeners = new Map<string, Set<() => void>>()
}

const jobId = (articleId: string, reelId: string) => `${articleId}/${reelId}`

/**
 * Runs the agents: the lead agent plans the Reels, then one writer per Reel works on it, all at the
 * same time. The QA agent sends mistakes back to the writer until nothing is wrong, but not forever.
 *
 * The work goes on when the browser is closed, but not when the server stops. What is done is
 * stored after each step, so it can go on from there.
 */
export class ReelJobs {
  private readonly library: Library
  private readonly steps: Steps
  private readonly running: Running

  constructor(library: Library, steps: Steps, running = new Running()) {
    this.library = library
    this.steps = steps
    this.running = running
  }

  /**
   * Makes one planned Reel, or plans an article and makes all its Reels. Goes on where it stopped.
   * Does nothing if that is running already. The promise is for tests: it never fails, and a request
   * must not wait for it.
   */
  start(articleId: string, reelId?: string): Promise<void> {
    return reelId ? this.makeReel(articleId, reelId) : this.createReels(articleId)
  }

  /** Something is being made for this article. */
  isWorkingOn(articleId: string) {
    const { creating, reels } = this.running
    return creating.has(articleId) || [...reels].some((id) => id.startsWith(jobId(articleId, '')))
  }

  /** Null if there is no such article. */
  async status(articleId: string): Promise<Status | null> {
    const stored = await this.library.readWork(articleId)
    if (!stored) return null
    const { creating, planning, reels } = this.running
    const isCreating = creating.has(articleId)
    const works = stored.reels.flatMap(({ id, work, isReady }) => {
      if (isReady) return []
      // Shown as being written from the start, so none looks forgotten.
      const isRunning = reels.has(jobId(articleId, id)) || (isCreating && !work)
      const shown = describe(work, isRunning, 'write')
      return shown ? [[id, shown] as const] : []
    })
    return {
      isCreating,
      plan: describe(stored.plan, planning.has(articleId), 'plan'),
      reels: Object.fromEntries(works),
      planned: stored.reels.length,
      ready: stored.reels.filter(({ isReady }) => isReady).length,
    }
  }

  /**
   * Calls `send` with the status now and after every change. Changes that come while a status is
   * being read are sent together, so an old status never arrives after a new one.
   */
  watch(articleId: string, send: (status: Status) => void) {
    let isStopped = false
    let isReading = false
    let hasChanged = false
    const update = async () => {
      hasChanged = true
      if (isReading) return
      isReading = true
      while (hasChanged && !isStopped) {
        hasChanged = false
        try {
          const status = await this.status(articleId)
          if (status && !isStopped) send(status)
        } catch (error) {
          console.error('Status failed:', error)
        }
      }
      isReading = false
    }
    const { listeners } = this.running
    const all = listeners.get(articleId) ?? new Set()
    listeners.set(articleId, all.add(update))
    void update()

    return () => {
      isStopped = true
      all.delete(update)
      if (!all.size && listeners.get(articleId) === all) listeners.delete(articleId)
    }
  }

  private announce(articleId: string) {
    this.running.listeners.get(articleId)?.forEach((update) => update())
  }

  private async createReels(articleId: string) {
    if (this.isWorkingOn(articleId)) return
    const { creating } = this.running
    creating.add(articleId)
    try {
      const stored = await this.library.readArticle(articleId)
      if (!stored) return
      const plan = stored.plan.length ? stored.plan : await this.planReels(stored)
      this.announce(articleId)
      await Promise.all(plan.map(({ id }) => this.makeReel(articleId, id)))
    } catch (error) {
      console.error(error)
    } finally {
      creating.delete(articleId)
      this.announce(articleId)
    }
  }

  /** Returns no Reels if that failed. */
  private async planReels({ id, article }: StoredArticle): Promise<PlannedReel[]> {
    const { planning } = this.running
    planning.add(id)
    try {
      await this.show(id, null, { step: 'plan', problems: 0, failure: null })
      const angles = await this.steps.plan(article)
      if (!angles.length) throw new StepFailed('No story for a Reel was found in this article.')
      return await this.library.savePlan(id, angles)
    } catch (error) {
      await this.fail(id, null, { step: 'plan', problems: 0, failure: null }, error)
      return []
    } finally {
      planning.delete(id)
    }
  }

  private async makeReel(articleId: string, reelId: string) {
    const { reels } = this.running
    const id = jobId(articleId, reelId)
    if (reels.has(id)) return
    reels.add(id)
    let work: StoredWork = { step: 'write', problems: 0, failure: null }
    try {
      const [stored, works] = await Promise.all([
        this.library.readArticle(articleId),
        this.library.readWork(articleId),
      ])
      const planned = stored?.plan.find((reel) => reel.id === reelId)
      const earlier = works?.reels.find((reel) => reel.id === reelId)
      if (!stored || !planned || !earlier || earlier.isReady) return

      const progress = earlier.work?.progress ?? { reviews: 0 }
      work = { ...work, progress }
      const show = (step: Step, problems = 0) => {
        work = { step, problems, failure: null, progress }
        return this.show(articleId, reelId, work)
      }
      const suggestion = await this.finishReel(stored, planned, progress, show)
      await this.library.saveSuggestion(articleId, suggestion)
    } catch (error) {
      await this.fail(articleId, reelId, work, error)
    } finally {
      reels.delete(id)
      this.announce(articleId)
    }
  }

  /** Everything the agents do for one Reel. Keeps in `done` what is finished. */
  private async finishReel(
    { article, pictures }: StoredArticle,
    { id, angle }: PlannedReel,
    done: Progress,
    show: (step: Step, problems?: number) => Promise<void>,
  ): Promise<Suggestion> {
    if (!done.outline) {
      await show('write')
      done.outline = await this.steps.write(article, angle)
    }

    while (!done.isReviewed) {
      const { outline } = done
      if (!done.problems) {
        await show('review')
        done.problems = await this.steps.review(article, {
          outline,
          angle,
          isFirst: done.reviews === 0,
        })
      }
      const { problems } = done
      done.best = betterOf(done.best, { outline, problems })
      if (!problems.length || done.reviews + 1 >= MOST_REVIEWS) {
        done.isReviewed = true
        break
      }
      await show('fix', problems.length)
      const earlier = done.earlier ?? []
      done.outline = await this.steps.fix(article, { outline, problems, earlier, angle })
      done.earlier = [...earlier, { outline, problems }]
      done.problems = undefined
      done.reviews++
    }

    const { outline, problems } = done.best!
    if (!done.design) {
      await show('design')
      // Plans made before there were forms have none.
      const form = angle.form ?? 'slides'
      done.design = await this.steps.design(article, {
        outline,
        form,
        question: angle.question,
        story: angle.story,
        pictures,
      })
    }
    const { scenes, cover } = done.design
    if (scenes.some(needsSpeech)) await show('speak')
    // Without a voice the Reel is still good, and the editor can add it later.
    const { scenes: spokenScenes } = await addSpeech(scenes, this.steps.readAloud)
    return {
      id,
      angle,
      createdAt: Date.now(),
      scenes: spokenScenes.map((scene, i) => withReview(scene, problems, i)),
      cover,
      caption: outline.caption,
      problems: problems.filter(({ scene }) => scene === null).map(({ text }) => text),
    }
  }

  private async show(articleId: string, reelId: string | null, work: StoredWork) {
    await this.library.saveWork(articleId, reelId, work)
    this.announce(articleId)
  }

  /** Stores the reason, together with what was finished before. */
  private async fail(
    articleId: string,
    reelId: string | null,
    work: StoredWork,
    error: unknown,
  ) {
    if (!(error instanceof StepFailed)) console.error(error)
    const failure = error instanceof StepFailed ? error.message : 'That did not work.'
    await this.library.saveWork(articleId, reelId, { ...work, failure }).catch(console.error)
  }
}

/** Work as the browser sees it. If it is neither running nor failed, the server was stopped. */
function describe(stored: StoredWork | null, isRunning: boolean, first: Step): Work | null {
  if (!stored) return isRunning ? { step: first, problems: 0, failure: null } : null
  const { step, problems, failure } = stored
  return { step, problems, failure: isRunning ? null : (failure ?? INTERRUPTED) }
}

function withReview(scene: Scene, problems: Problem[], index: number): Scene {
  const texts = problems.filter((problem) => problem.scene === index).map(({ text }) => text)
  return texts.length ? { ...scene, review: texts.join(' ') } : scene
}
