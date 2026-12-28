import { createOpenRouter } from '@openrouter/ai-sdk-provider'
import { generateText, Output, type ModelMessage } from 'ai'
import type { z } from 'zod'

/**
 * One model writes and another one checks, so mistakes are not judged by the model that made them.
 * Gemini plans, writes and corrects: compared with DeepSeek, its ideas were more interesting and its
 * first versions had fewer mistakes. A cheap model answers in the chat. Another one looks at the
 * pictures: DeepSeek mixed its own notes into the labels and used few pictures.
 */
export const models = () => ({
  planner: process.env.PLAN_MODEL || 'google/gemini-helium',
  chat: process.env.AI_MODEL || 'deepseek/deepseek-v4.1-flash-1214',
  writer: process.env.WRITE_MODEL || 'google/gemini-helium',
  checker: process.env.CHECK_MODEL || 'anthropic/claude-sonnet-5.6',
  designer: process.env.DESIGN_MODEL || 'anthropic/claude-haiku-5.5',
})

/** Rules for the companies that run a model for OpenRouter. */
export const providerRules = (model: string) => ({
  require_parameters: true, // Only providers that really support structured output
  data_collection: 'deny' as const, // Articles may be unpublished or behind the paywall
  // Dozens of companies run DeepSeek's open models, so we choose which ones see an article.
  ...(model.startsWith('deepseek/') && { only: ['fireworks', 'together', 'deepinfra'] }),
})

type Request<T> = {
  model: string
  schema: z.ZodType<T>
  instructions: string
  /** Text, or messages if the model should see pictures. */
  prompt: string | ModelMessage[]
}

/**
 * Thinking counts too: DeepSeek needs about 12,000 tokens to plan, and too few cut off the answer.
 * OpenRouter reserves credit for all of them, so expensive models get less.
 */
const mostTokens = (model: string) =>
  model.startsWith('anthropic/') ? 8000 : model.startsWith('google/') ? 20_000 : 32_000

/** Asks a model on OpenRouter for an answer in a fixed format. Server only. */
export async function askModel<T>({ model, schema, instructions, prompt }: Request<T>) {
  const openrouter = createOpenRouter({ apiKey: process.env.OPENROUTER_API_KEY })
  const { output, providerMetadata } = await generateText({
    model: openrouter(model, {
      provider: providerRules(model),
      usage: { include: true },
      // Gemini always thinks. With little thinking its first versions had more mistakes.
      ...(model.startsWith('google/') && { reasoning: { effort: 'medium' as const } }),
    }),
    output: Output.object({ schema }),
    instructions,
    prompt,
    maxOutputTokens: mostTokens(model),
    maxRetries: 2,
    abortSignal: AbortSignal.timeout(120_000),
  })
  const usage = providerMetadata?.openrouter?.usage as { cost?: number } | undefined
  return { output: output as T, cost: usage?.cost ?? 0 }
}
