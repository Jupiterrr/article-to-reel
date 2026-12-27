import type { Speech } from '../reel/format'
import { library } from '../storage/library'
import { chosenVoice, speak, SpeechFailed } from './speak'

export type SpeechAnswer = { ok: true; value: Speech } | { ok: false; message: string }

/**
 * Reads a script aloud. The same text with the same voice is only created, and paid for, once.
 * Server only.
 */
export async function readAloud(text: string): Promise<SpeechAnswer> {
  const voice = chosenVoice()
  try {
    const stored = await library.readSpeech(text, voice)
    if (stored) return { ok: true, value: stored }
    const key = process.env.OPENROUTER_API_KEY
    if (!key) {
      return {
        ok: false,
        message: 'Add OPENROUTER_API_KEY to the .env file, then restart the app.',
      }
    }
    return { ok: true, value: await library.saveSpeech(text, voice, await speak(text, voice, key)) }
  } catch (error) {
    console.error('Speech failed:', error instanceof Error ? error.message : error)
    const message =
      error instanceof SpeechFailed ? error.message : 'The voice could not be created. Try again.'
    return { ok: false, message }
  }
}
