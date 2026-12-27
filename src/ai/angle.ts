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

/** Older plans have no type, form and pitch. */
export const angleSchema = storySchema
  .extend(versionSchema.shape)
  .partial({ type: true, form: true, pitch: true })

/** One story in one form: the plan for one Reel. */
export type Angle = z.infer<typeof angleSchema>
