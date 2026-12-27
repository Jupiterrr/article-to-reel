import { z } from 'zod'

/** The fast model of ElevenLabs, used through OpenRouter with the same key as the other models. */
const MODEL = 'elevenlabs/eleven-flash-v2.5'
const DEFAULT_VOICE = 'george'

const answerSchema = z.object({
  audio: z.string(), // base64
  words: z.array(z.object({ text: z.string(), start: z.number(), end: z.number() })).min(1),
})

export type Voice = { model: string; voice: string }

export const chosenVoice = (): Voice => ({
  model: MODEL,
  voice: process.env.SPEECH_VOICE || DEFAULT_VOICE,
})

export class SpeechFailed extends Error {}

/** Runs on the server only. Costs credits. */
export async function speak(text: string, { model, voice }: Voice, key: string) {
  const response = await fetch('https://openrouter.ai/api/v1/audio/speech', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      input: text,
      voice,
      response_format: 'mp3',
      timestamp_granularities: ['word'], // so the subtitles keep up with the voice
      provider: {
        data_collection: 'deny', // Articles may be unpublished or behind the paywall
        options: {
          elevenlabs: {
            language_code: 'de',
            // Off by default in this model, but news is full of figures and dates.
            apply_text_normalization: 'on',
          },
        },
      },
    }),
    signal: AbortSignal.timeout(30_000),
  })
  if (!response.ok) {
    console.error(`Speech: ${response.status} ${(await response.text()).slice(0, 300)}`)
    throw new SpeechFailed(messageFor(response.status))
  }
  const { audio, words } = answerSchema.parse(await response.json())
  return {
    audio: new Uint8Array(Buffer.from(audio, 'base64')),
    seconds: words[words.length - 1].end,
    wordStarts: words.map(({ start }) => start),
  }
}

function messageFor(status: number) {
  if (status === 400) return 'The voice was not accepted. Check SPEECH_VOICE in the .env file.'
  if (status === 401) return 'OpenRouter does not accept the key. Check OPENROUTER_API_KEY.'
  if (status === 402) return 'The OpenRouter credits are used up.'
  if (status === 403) return 'OpenRouter does not allow this request, or the limit of the key is reached.'
  if (status === 404) return 'OpenRouter has no provider for this voice right now.'
  if (status === 429) return 'OpenRouter has too many requests right now. Try again in a moment.'
  return 'The voice could not be created. Try again.'
}
