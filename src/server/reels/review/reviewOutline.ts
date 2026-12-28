import { z } from 'zod'
import type { Article } from '../../../shared/article'
import { checkFacts } from './checkFacts'
import { checkOutline } from './checkRules'
import { describeArticle } from '../describeArticle'
import type { Angle } from '../../../shared/angle'
import { formGuides, formOf, writerInstructions } from '../formGuide'
import { askModel } from '../../platform/model.server'
import { outlineSchema, type Outline } from '../outlineSchema'
import { askTestViewer } from './testViewer'
import { tidyOutline } from '../write/tidyOutline'

export const problemSchema = z.object({
  /** Position of the scene, starting at 0. The caption and the Reel as a whole have none. */
  scene: z.number().nullable(),
  /** "story" is what bored or confused the test viewer. All others are mistakes. */
  about: z.enum(['scene', 'caption', 'reel', 'story']),
  text: z.string(),
})

export type Problem = z.infer<typeof problemSchema>

/** The texts of a Reel and what the QA agent found in them. */
export type Version = { outline: Outline; problems: Problem[] }

/**
 * The QA agent: rules that code can check, and the meaning, which a separate AI call checks.
 * The test viewer only sees the first version. It is hard to please, so it gives advice once and
 * does not keep a Reel in the loop. Mistakes are looked for in every version.
 */
export async function reviewOutline(
  { outline, angle, isFirst }: { outline: Outline; angle: Angle; isFirst: boolean },
  article: Article,
  model: string,
): Promise<Problem[]> {
  const rules = checkOutline(outline, article, formGuides[formOf(angle)].limits)
  const [facts, viewer] = await Promise.all([
    checkFacts(outline, article, { model }),
    isFirst ? askTestViewer(outline, angle.question ?? angle.hook, model) : null,
  ])
  const { caption, wholeReel } = facts
  return [
    ...outline.scenes.flatMap((_, scene) => {
      const { mistake, reason } = facts.scenes[scene]
      const texts = [...rules.scenes[scene], ...(mistake ? [reason] : [])]
      return texts.map((text) => ({ scene, about: 'scene' as const, text }))
    }),
    ...(caption?.mistake ? [{ scene: null, about: 'caption' as const, text: caption.reason }] : []),
    ...(wholeReel?.mistake
      ? [{ scene: null, about: 'reel' as const, text: wholeReel.reason }]
      : []),
    ...(viewer?.isBored ? [{ scene: null, about: 'story' as const, text: viewer.advice }] : []),
    ...rules.general.map((text) => ({
      scene: null,
      about: 'reel' as const,
      text,
    })),
  ]
}

/**
 * The writer gets its own outline back with everything the QA agent found. It also sees its earlier
 * versions. Without them it brought back mistakes that it had corrected before.
 */
export async function fixOutline(
  { outline, problems, earlier = [], angle }: Version & { earlier?: Version[]; angle: Angle },
  article: Article,
  model: string,
): Promise<Outline> {
  const { output } = await askModel({
    model,
    schema: outlineSchema,
    instructions: writerInstructions(angle),
    prompt: [
      { role: 'user', content: describeArticle(article) },
      ...[...earlier, { outline, problems }].flatMap((version, round) => [
        { role: 'assistant' as const, content: JSON.stringify(version.outline) },
        { role: 'user' as const, content: askForCorrection(version.problems, round > 0) },
      ]),
    ],
  })
  return keepWhatWasFine(outline, tidyOutline(output), problems)
}

const partNames = {
  scene: 'Scene',
  caption: 'Caption',
  reel: 'The whole Reel',
  story: 'How the story is told, by someone who has not read the article',
}

export function askForCorrection(problems: Problem[], isRepeated: boolean) {
  const list = problems.map(({ scene, about, text }) =>
    scene === null ? `- ${partNames[about]}: ${text}` : `- Scene ${scene + 1}: ${text}`,
  )
  return [
    `A colleague checked your outline against the article and found these problems:\n${list.join('\n')}`,
    'Correct them and return the complete outline. Leave everything else exactly as it is. If a scene cannot be corrected, replace it with another point from the article that fits the story.',
    ...(isRepeated
      ? [
          'You have corrected this outline before. Your new version must also solve the problems of the earlier rounds. If the same scene has a problem again, do not change single words: write it anew and simpler, or replace it.',
        ]
      : []),
  ].join('\n\n')
}

/** A correction must not damage scenes without a problem, so those are taken from the old version. */
export function keepWhatWasFine(before: Outline, after: Outline, problems: Problem[]): Outline {
  const isRewrite =
    problems.some(({ about }) => about === 'reel' || about === 'story') ||
    before.scenes.length !== after.scenes.length
  if (isRewrite) return after
  const failed = new Set(problems.map(({ scene }) => scene))
  return {
    ...before,
    scenes: before.scenes.map((scene, i) => (failed.has(i) ? after.scenes[i] : scene)),
    caption: problems.some(({ about }) => about === 'caption') ? after.caption : before.caption,
  }
}
