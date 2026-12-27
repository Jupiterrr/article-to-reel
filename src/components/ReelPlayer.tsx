import type { HyperframesPlayer } from '@hyperframes/player'
import { observer } from 'mobx-react-lite'
import { useEffect, useRef, type DetailedHTMLProps, type HTMLAttributes } from 'react'
import { buildReel } from '../reel/buildReel'
import type { PlayableReel } from '../reel/format'
import type { PlayerStore } from '../stores/PlayerStore'

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'hyperframes-player': DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & {
        srcdoc: string
        width: number
        height: number
        'assets-loading-ui': 'player' | 'none'
      }
    }
  }
}

type Props = { reel: PlayableReel; player: PlayerStore }

export const ReelPlayer = observer(function ReelPlayer({ reel, player }: Props) {
  const playerRef = useRef<HTMLElement>(null)
  const html = buildReel(reel)

  useEffect(() => {
    // The player needs the browser, so it must not load on the server.
    void import('@hyperframes/player')
    return player.connect(playerRef.current as HyperframesPlayer)
  }, [player])

  // A changed Reel loads again from the start; "ready" then shows the right moment.
  useEffect(() => player.stop(), [html, player])

  return (
    <hyperframes-player
      ref={playerRef}
      srcdoc={html}
      width={1080}
      height={1920}
      assets-loading-ui="none"
      style={{ display: 'block', width: '100%', height: '100%' }}
    />
  )
})
