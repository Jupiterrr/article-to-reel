import type { Outline } from '../server/reels/outlineSchema'
import type { Problem, Version } from '../server/reels/review/reviewOutline'
import type { Cover } from '../reel/cover'
import type { Scene } from '../reel/format'

export type Step = 'plan' | 'write' | 'review' | 'fix' | 'design' | 'speak'

/** The work on one article or Reel. */
export type Work = {
  step: Step
  /** Problems that are being corrected. */
  problems: number
  failure: string | null
}

/** What is done for a Reel. "Try again" goes on from here. */
export type Progress = {
  outline?: Outline
  reviews: number
  problems?: Problem[]
  best?: Version
  /** The versions before the last correction, so the writer does not repeat their mistakes. */
  earlier?: Version[]
  isReviewed?: boolean
  design?: { scenes: Scene[]; cover: Cover }
}

/** Work as it is stored. Planning has no progress, because it is a single step. */
export type StoredWork = Work & { progress?: Progress }

/** How far the Reels of an article are. The browser gets a new one after every change. */
export type Status = {
  /** All its Reels are being made, and not only a single one again. */
  isCreating: boolean
  /** The planning, if it is running or did not work. */
  plan: Work | null
  /** The same for each Reel, by its ID. */
  reels: Record<string, Work>
  /** Reels that are planned and Reels that are finished. */
  planned: number
  ready: number
}

/** A step that did not work, with a reason that the editor can read. */
export class StepFailed extends Error {}
