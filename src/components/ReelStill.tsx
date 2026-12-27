import { observer } from 'mobx-react-lite'
import { useState } from 'react'
import type { PlayableReel } from '../reel/format'
import { PlayerStore } from '../stores/PlayerStore'
import { ReelPlayer } from './ReelPlayer'

/** The Reel's still image: its first scene, once all text has appeared. Cropped to the box it is in. */
export const ReelStill = observer(function ReelStill({ reel }: { reel: PlayableReel }) {
  const { pictures, brand, timedScenes } = reel
  const scene = { timedScenes: [timedScenes[0]], pictures, brand, music: null }
  const { seconds } = timedScenes[0]

  return (
    <div className="pointer-events-none absolute top-1/2 -inset-x-px aspect-[9/16] -translate-y-1/2">
      <Still key={seconds} scene={scene} moment={seconds * 0.85} />
    </div>
  )
})

function Still({ scene, moment }: { scene: PlayableReel; moment: number }) {
  const [player] = useState(() => {
    const store: PlayerStore = new PlayerStore({ onReady: () => store.showMoment(moment) })
    return store
  })
  return <ReelPlayer reel={scene} player={player} />
}
