import type { Problem } from './reviewOutline'

/** How often the QA agent looks at a Reel. What it finds the last time is shown to the editor. */
export const MOST_REVIEWS = 3

/** A correction can make a Reel worse. The version with the fewest problems wins, the later one if equal. */
export const betterOf = <T extends { problems: Problem[] }>(best: T | undefined, next: T): T =>
  best && best.problems.length < next.problems.length ? best : next
