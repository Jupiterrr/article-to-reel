import { Heart, MessageCircle, Send } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useState } from 'react'
import type { PlayableReel } from '../reel/format'
import type { PlayerStore } from '../stores/PlayerStore'
import { ReelPlayer } from './ReelPlayer'

type Props = { reel: PlayableReel; player: PlayerStore; hasLabel?: boolean }

/** The Reel opened in full screen: it plays, and a click on the caption shows all of it. */
export const PhonePreview = observer(function PhonePreview(props: Props) {
  const { reel, player, hasLabel = true } = props
  const account = reel.brand?.account ?? 'thepioneer'

  return (
    <figure aria-label="Full screen" className="flex min-h-0 flex-1 flex-col gap-2">
      {hasLabel && (
        <figcaption className="text-center text-sm text-muted-foreground @max-2xl:hidden">
          Full screen
        </figcaption>
      )}
      <div className="@container-size grid min-h-0 flex-1 place-content-center">
        {/* As large as fits, always 9:16. */}
        <div className="@container relative aspect-[9/16] w-[min(100cqw,56.25cqh)] overflow-hidden rounded-3xl bg-[#2a0a5e] text-white">
          {/* A little larger, or a thin line of the background can show at the edges. */}
          <div className="absolute -inset-px">
            <ReelPlayer reel={reel} player={player} />
          </div>
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <div className="absolute inset-x-0 bottom-0 h-1/4 bg-linear-to-t from-black/50 to-transparent" />
            <div className="absolute right-[3cqw] bottom-[20cqw] grid gap-[5cqw] *:size-[6cqw]">
              <Heart />
              <MessageCircle />
              <Send />
            </div>
            <SceneProgress reel={reel} player={player} />
          </div>
          <div className="absolute inset-x-0 bottom-[7cqw] px-[4cqw] text-[max(3.6cqw,11px)]">
            <p className="flex items-center gap-[2cqw] font-medium" aria-hidden="true">
              <span className="grid size-[7cqw] place-items-center rounded-full bg-white text-[3cqw] font-bold text-[#6421c0]">
                {account[0].toUpperCase()}
              </span>
              {account}
            </p>
            {reel.caption && <Caption text={reel.caption} />}
          </div>
        </div>
      </div>
    </figure>
  )
})

function Caption({ text }: { text: string }) {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <button
      type="button"
      aria-expanded={isOpen}
      aria-label={isOpen ? 'Close caption' : 'Read caption'}
      onClick={() => setIsOpen(!isOpen)}
      className={
        isOpen
          ? 'mt-2 block max-h-60 w-full overflow-y-auto rounded-lg bg-black/75 p-3 text-left whitespace-pre-line'
          : 'mt-1 block w-full truncate pr-10 text-left'
      }
    >
      {text}
    </button>
  )
}

const SceneProgress = observer(function SceneProgress({ reel, player }: Omit<Props, 'hasLabel'>) {
  return (
    <div className="absolute inset-x-4 bottom-4 flex gap-1">
      {reel.timedScenes.map(({ scene, start, seconds }) => {
        const share = Math.min(1, Math.max(0, (player.currentTime - start) / seconds))
        return (
          <span key={scene.id} className="h-0.5 bg-white/35" style={{ flex: seconds }}>
            <span className="block h-full bg-white" style={{ width: `${share * 100}%` }} />
          </span>
        )
      })}
    </div>
  )
})
