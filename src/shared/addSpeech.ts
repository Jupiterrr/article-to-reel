import { needsSpeech, spokenText, type Scene, type Speech } from '../reel/format'

export type SpeechAnswer = { ok: true; value: Speech } | { ok: false; message: string }

/**
 * Adds a voice to all scenes in which something is said and that have none yet. The browser and the
 * server get the voice in different ways.
 */
export async function addSpeech(
  scenes: Scene[],
  readAloud: (text: string) => Promise<SpeechAnswer>,
) {
  let failure: string | null = null
  const withSpeech = await Promise.all(
    scenes.map(async (scene) => {
      const text = spokenText(scene)
      if (!text || !needsSpeech(scene)) return scene
      const answer = await readAloud(text).catch(() => null)
      if (answer?.ok) return { ...scene, speech: answer.value }
      failure = answer?.message ?? 'The voice could not be created. Try again.'
      return scene
    }),
  )
  return { scenes: withSpeech, failure: failure as string | null }
}
