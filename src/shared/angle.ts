import { z } from 'zod'

const namesOf = <T extends string>(labels: Record<T, string>) =>
  Object.keys(labels) as [T, ...T[]]

/** Why a story works, with the names the editor sees. */
export const storyTypes = {
  surprise: 'Surprising fact',
  number: 'Big number',
  person: 'Person',
  conflict: 'Conflict',
  impact: 'What it means for you',
  comparison: 'Then and now',
  quote: 'Strong quote',
  explainer: 'Simply explained',
}

/** How a Reel is told. What each form needs is in formGuide.ts. */
export const reelForms = {
  slides: 'Picture story', // Plays by itself like the others. Stored Reels use the short name.
  'key-fact': 'Key fact',
  'talking-head': 'Talking head',
  list: 'List',
}
export type ReelForm = keyof typeof reelForms

export const formSchema = z.enum(namesOf(reelForms))

/** The story, whatever form it is told in. */
export const storySchema = z.object({
  idea: z.string().describe('The key idea: the one point the Reel makes, in one German sentence'),
  story: z.string().describe('A title for the editor: what the Reel is about, in 2 to 5 German words, for example "Rentner ziehen nach Polen". Never the type of the story'),
  type: z.enum(namesOf(storyTypes)).describe('Why this story works'),
  question: z
    .string()
    .describe(
      'The one question that the cover asks and the Reel answers: a single short German sentence with at most 9 words that names who or what it is about. Background belongs into "turn"',
    ),
  turn: z
    .string()
    .describe(
      'What surprises or collides: what a viewer expects and what is true instead, in one German sentence',
    ),
  answer: z.string().describe('The answer to the question, in one German sentence'),
  sources: z.array(z.string()).describe('IDs of the blocks the Reel needs'),
})

/** One way to tell the story. */
export const versionSchema = z.object({
  form: formSchema,
  pitch: z
    .string()
    .describe(
      'For the editor: why this story, told in this form, should work on Instagram. One or two short German sentences, together at most 25 words',
    ),
  hook: z.string().describe('A possible opening line in this form, in German, at most 12 words'),
  brief: z
    .string()
    .describe(
      'Instructions for the writer, in 2 to 4 German sentences: what to tell in which order, and which limit or other side must not be missing',
    ),
})

/** Older plans do not have all of this. */
export const angleSchema = storySchema
  .extend(versionSchema.shape)
  /** How much someone who has not read the article wants to see it, 1 to 5. */
  .extend({ stars: z.number() })
  .partial({
    stars: true,
    type: true,
    form: true,
    pitch: true,
    question: true,
    turn: true,
    answer: true,
  })

/** One story in one form: the plan for one Reel. */
export type Angle = z.infer<typeof angleSchema>
