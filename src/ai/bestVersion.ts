import type { Problem } from './reviewOutline'

/** How often the QA agent looks at a Reel. What it finds the last time is shown to the editor. */
export const MOST_REVIEWS = 3

type Checked = { problems: Problem[] }

const mistakesIn = ({ problems }: Checked) =>
  problems.filter(({ about }) => about !== 'story').length

/**
 * A correction can make a Reel worse. The version with the fewest mistakes wins, because being correct
 * counts more than being exciting. Then the one that did not bore the test viewer, and the later
 * version if both are equal.
 */
export function betterOf<T extends Checked>(best: T | undefined, next: T): T {
  if (!best) return next
  const difference =
    mistakesIn(best) - mistakesIn(next) || best.problems.length - next.problems.length
  return difference < 0 ? best : next
}
