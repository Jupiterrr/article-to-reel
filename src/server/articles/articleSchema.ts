import { z } from 'zod'

/** Checks an article that comes from the browser. */
export const articleSchema = z
  .object({
    title: z.string(),
    blocks: z
      .array(
        z.union([
          z.object({
            id: z.string(),
            type: z.enum(['heading', 'paragraph', 'quote', 'list-item']),
            text: z.string(),
            level: z.number().optional(),
          }),
          z.object({
            id: z.string(),
            type: z.enum(['photo', 'chart']),
            caption: z.string(),
            credit: z.string(),
            width: z.number(),
            height: z.number(),
          }),
        ]),
      )
      .min(1),
  })
  .refine((article) => JSON.stringify(article).length < 200_000, 'The article is too long')
