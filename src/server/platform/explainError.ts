import { APICallError, NoObjectGeneratedError, RetryError } from 'ai'

/** Says in plain words why an AI step failed. */
export function explainError(error: unknown): string {
  // After several tries, the reason is inside.
  if (RetryError.isInstance(error)) return explainError(error.lastError)
  if (APICallError.isInstance(error)) {
    if (error.statusCode === 401) return 'OpenRouter does not accept the key. Check the .env file.'
    if (error.statusCode === 402) return 'The OpenRouter account has too little credit.'
    if (error.statusCode === 403 && /limit/i.test(error.message)) {
      return 'The OpenRouter key has reached its spending limit. Raise it on openrouter.ai.'
    }
    if (error.statusCode === 429) return 'Too many requests right now. Try again in a moment.'
  }
  if (NoObjectGeneratedError.isInstance(error))
    return 'The answer could not be used. Nothing was changed.'
  if (error instanceof Error && error.name === 'TimeoutError') {
    return 'That took too long. Nothing was changed.'
  }
  return 'The service could not be reached. Nothing was changed.'
}
