import { z } from 'zod'

const scene = z.object({
  layout: z.enum(['text', 'number', 'quote']),
  text: z.string().describe('The words on screen, in German'),
  emphasis: z
    .string()
    .nullable()
    .describe('One short phrase copied exactly from the text to highlight, or null'),
  speaker: z.string().nullable().describe('For a quote: who said it. Otherwise null'),
  sources: z.array(z.string()).describe('IDs of the blocks that contain what the scene says'),
  pictureId: z.string().nullable().describe('ID of a photo or chart that fits, or null'),
})

export const outlineSchema = z.object({
  story: z.string().describe('In one German sentence: the story this Reel tells'),
  scenes: z.array(scene),
  caption: z.string().describe('The Instagram caption, in German'),
})

export type OutlineScene = z.infer<typeof scene>
export type Outline = z.infer<typeof outlineSchema>
