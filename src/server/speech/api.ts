import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { readAloud } from './readAloud.server'

/** For the editor. New Reels get their voice while they are made, see ReelJobs. */
export const askForSpeech = createServerFn({ method: 'POST' })
  .validator(z.object({ text: z.string().trim().min(1).max(1500) }))
  .handler(({ data }) => readAloud(data.text))
