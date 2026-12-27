import type { Angle } from '../src/ai/angle'
import { betterOf, MOST_REVIEWS } from '../src/ai/bestVersion'
import { writerInstructions } from '../src/ai/formGuide'
import { fixOutline, reviewOutline, type Version } from '../src/ai/reviewOutline'
import { writeOutline } from '../src/ai/writeOutline'
import type { Article } from '../src/article/article'

/** The version that the app would show. */
export const finalVersion = (versions: Version[]) => versions.reduce(betterOf<Version>)

/** Writes, checks and corrects the texts. The same loop as in ReelJobs.ts, which stores each step. */
export async function makeReel(
  article: Article,
  angle: Angle,
  { model, checker }: { model: string; checker: string },
) {
  const versions: Version[] = []
  const instructions = writerInstructions(angle)
  let { output: outline } = await writeOutline(article, { model, instructions })
  while (true) {
    const problems = await reviewOutline({ outline, angle }, article, checker)
    versions.push({ outline, problems })
    if (!problems.length || versions.length >= MOST_REVIEWS) return versions
    outline = await fixOutline(
      { outline, problems, earlier: versions.slice(0, -1), angle },
      article,
      model,
    )
  }
}
