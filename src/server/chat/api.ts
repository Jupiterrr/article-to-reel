import { createOpenRouter } from '@openrouter/ai-sdk-provider'
import { createServerFn } from '@tanstack/react-start'
import { generateText, Output } from 'ai'
import { chatInstructions, describeReel } from './chatPrompt'
import { explainError } from '../platform/explainError'
import { models, providerRules } from '../platform/model.server'
import { chatAnswerSchema, chatRequestSchema, type ChatAnswer } from '../../shared/chatSchema'

type Result = { ok: true; answer: ChatAnswer } | { ok: false; message: string }

/** Runs on the server only, so the key never reaches the browser. */
export const askChat = createServerFn({ method: 'POST' })
  .validator(chatRequestSchema)
  .handler(async ({ data }): Promise<Result> => {
    const apiKey = process.env.OPENROUTER_API_KEY
    if (!apiKey) {
      return {
        ok: false,
        message: 'Add OPENROUTER_API_KEY to the .env file, then restart the app.',
      }
    }

    const openrouter = createOpenRouter({ apiKey })
    const { chat } = models()
    const model = openrouter(chat, { provider: providerRules(chat) })

    try {
      const { output, usage } = await generateText({
        model,
        output: Output.object({ schema: chatAnswerSchema }),
        instructions: `${chatInstructions}\n\nThe current Reel:\n${describeReel(data)}`,
        messages: data.messages.map(({ role, text }) => ({ role, content: text })),
        maxOutputTokens: 4000,
        maxRetries: 1,
        abortSignal: AbortSignal.timeout(60_000),
      })
      console.info(`Chat: ${usage.inputTokens} tokens in, ${usage.outputTokens} out`)
      return { ok: true, answer: output }
    } catch (error) {
      console.error(
        'Chat failed:',
        error instanceof Error ? `${error.name}: ${error.message}` : error,
      )
      return { ok: false, message: explainError(error) }
    }
  })
