import { observer } from 'mobx-react-lite'
import { useMemo } from 'react'
import { cn } from '@/lib/utils'
import { buildStills } from '../reel/buildReel'
import { mainText, type PlayableReel } from '../reel/format'
import type { PlayerStore } from '../stores/PlayerStore'

/** Between two screens, in pixels. */
export const GAP = 8

/** The page that shows scenes as still pictures. It fills the box it is in. */
function Stills({ reel, columns }: { reel: PlayableReel; columns: number }) {
  const html = useMemo(() => buildStills(reel, { columns, gap: GAP }), [reel, columns])
  return (
    <iframe
      srcDoc={html}
      title="Stills"
      tabIndex={-1}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full"
    />
  )
}

/** Every screen of the Reel in one row. A click plays the Reel from there. */
export const ReelStills = observer(function ReelStills(props: {
  reel: PlayableReel
  columns: number
  /** Plays this Reel at the moment, or null. */
  player: PlayerStore | null
  onPlay: (from: number) => void
}) {
  const { reel, columns, player, onPlay } = props

  return (
    <div className="relative">
      <Stills reel={reel} columns={columns} />
      {/* Lies exactly over the pictures of the page above. */}
      <ol
        aria-label="Screens"
        className="relative grid"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap: GAP }}
      >
        {reel.timedScenes.map(({ scene, start, seconds }, i) => {
          const time = player?.isPlaying ? player.currentTime : -1
          const isCurrent = time >= start && time < start + seconds
          return (
            <li key={scene.id} className="aspect-[9/16]">
              <button
                type="button"
                aria-label={`Play from screen ${i + 1}: ${mainText(scene)}${scene.review ? ', needs review' : ''}`}
                onClick={(event) => {
                  // The card would start the Reel from the beginning.
                  event.stopPropagation()
                  onPlay(start)
                }}
                className={cn(
                  'relative block size-full cursor-pointer rounded-xl outline-none hover:ring-2 hover:ring-primary/50 focus-visible:ring-3 focus-visible:ring-ring',
                  scene.review && 'ring-2 ring-amber-400',
                  isCurrent && 'ring-2 ring-primary',
                )}
              >
                {scene.review && (
                  <span className="absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-full bg-amber-400 text-xs font-bold text-black">
                    !
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ol>
    </div>
  )
})
