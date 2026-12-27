import { z } from 'zod'
import { sceneContentSchema, sceneTypes, type SceneType } from '../reel/format'

const sceneType = z.enum(Object.keys(sceneTypes) as [SceneType, ...SceneType[]])

export const textFields = [
  'label',
  'headline',
  'text',
  'leadIn',
  'statement',
  'explanation',
  'value',
  'unit',
  'quote',
  'name',
  'role',
  'number',
  'title',
  'term',
  'passage',
  'marked',
  'note',
  'script',
  'question',
  'callToAction',
  'spoken',
] as const

const lookFields = [
  'type',
  'keyword',
  'keywordStyle',
  'keywordReplaces',
  'picture',
  'pictureFrame',
  'pictureEffect',
  'secondPicture',
  'background',
  'textEffect',
  'textPosition',
  'transition',
  'place',
  'placeDetail',
] as const

// The same actions the editor has as controls. The AI cannot do anything else.
// One small "set" action instead of the full scene format: models limit how complex a schema may be.
const change = z.union([
  z.object({
    action: z.literal('set'),
    sceneId: z.string(),
    field: z.enum([...textFields, ...lookFields]),
    value: z.string().describe('The new value. An empty string removes an optional one'),
  }),
  z.object({
    action: z.literal('set-bars'),
    sceneId: z.string(),
    bars: z.array(z.object({ label: z.string(), value: z.number(), highlight: z.boolean() })),
  }),
  z.object({
    action: z.literal('add'),
    newSceneId: z.string().describe('An ID you make up, to fill the scene with "set" afterwards'),
    afterSceneId: z.string().nullable().describe('null puts the scene first'),
    type: sceneType,
  }),
  z.object({
    action: z.literal('move'),
    sceneId: z.string(),
    afterSceneId: z.string().nullable().describe('null puts the scene first'),
  }),
  z.object({ action: z.literal('remove'), sceneId: z.string() }),
])

/** What the AI must return. */
export const chatAnswerSchema = z.object({
  reply: z.string().describe('One or two short sentences to the editor'),
  changes: z.array(change).describe('Applied in order. Empty if nothing should change'),
})

/** What the browser sends to the server. */
export const chatRequestSchema = z
  .object({
    messages: z
      .array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().max(4000) }))
      .min(1)
      .max(8),
    selectedSceneId: z.string().nullable(),
    scenes: z.array(z.intersection(z.object({ id: z.string() }), sceneContentSchema)).max(30),
    pictures: z.array(z.object({ id: z.string(), name: z.string().max(200) })).max(100),
  })
  .refine((request) => JSON.stringify(request).length < 100_000, 'The Reel is too long')

export type Change = z.infer<typeof change>
export type ChatAnswer = z.infer<typeof chatAnswerSchema>
export type ChatRequest = z.infer<typeof chatRequestSchema>
