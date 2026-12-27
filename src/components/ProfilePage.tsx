import { Clapperboard, Grid3x3, Play, SquareUser } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { ReactNode } from 'react'
import { exampleReels } from '../reel/exampleReels'
import { mainText, pictureOf } from '../reel/format'
import { Avatar } from './Phone'

export type Tile = {
  id: string
  /** Fills the tile, at 3:4 like on Instagram. */
  content: ReactNode
  label?: string
  onClick?: () => void
}

const TILES = 9
const neighbours = exampleReels.map(({ scenes, pictures }) => ({
  text: mainText(scenes[0]),
  url: pictureOf(scenes[0], pictures)?.url,
}))

/** The profile on Instagram, where only the cover decides if someone taps. The other posts are invented and grey. */
export function ProfilePage(props: {
  account: string
  tiles: Tile[]
  /** How many other posts come first. */
  position?: number
}) {
  const { account, tiles, position = 0 } = props
  const icon = 'mx-auto size-[6cqw]'
  const others = neighbours.filter(({ text }) => tiles.every(({ label }) => label !== text))
  const other = (i: number) => (
    <Neighbour key={`other-${i}`} {...others[i % others.length]} />
  )

  return (
    <div className="h-full overflow-y-auto text-[3.6cqw] leading-[1.35]">
      <div className="flex items-center gap-[4cqw] px-[4cqw] pt-[4cqw] pb-[3cqw]">
        <Avatar account={account} className="size-[17cqw] text-[7cqw]" />
        <p className="font-semibold">{account}</p>
      </div>
      <div className="grid grid-cols-3 border-b py-[2.5cqw]" aria-hidden="true">
        <Grid3x3 className={icon} />
        <Clapperboard className={cn(icon, 'opacity-40')} />
        <SquareUser className={cn(icon, 'opacity-40')} />
      </div>
      <div className="grid grid-cols-3 gap-[0.6cqw]">
        {Array.from({ length: position }, (_, i) => other(i))}
        {tiles.map(({ id, content, label, onClick }) =>
          onClick ? (
            <button
              key={id}
              type="button"
              aria-label={label}
              onClick={onClick}
              className="group relative aspect-[3/4] cursor-pointer overflow-hidden bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring"
            >
              {content}
              <Play
                aria-hidden="true"
                className="absolute top-[1.5cqw] right-[1.5cqw] size-[4.5cqw] fill-white text-white drop-shadow transition-transform group-hover:scale-125"
              />
            </button>
          ) : (
            <div key={id} className="relative aspect-[3/4] overflow-hidden bg-muted">
              {content}
            </div>
          ),
        )}
        {Array.from({ length: Math.max(0, TILES - position - tiles.length) }, (_, i) =>
          other(position + i),
        )}
      </div>
    </div>
  )
}

function Neighbour({ text, url }: (typeof neighbours)[number]) {
  return (
    <div className="relative aspect-[3/4] overflow-hidden bg-muted" aria-hidden="true">
      <div className="size-full opacity-45 grayscale">
        <img src={url} alt="" className="size-full object-cover" />
        <p className="absolute inset-x-0 bottom-0 bg-linear-to-t from-[#140032] to-transparent px-[2cqw] pt-[10cqw] pb-[3cqw] text-[3.3cqw] leading-tight font-semibold text-white">
          {text}
        </p>
      </div>
    </div>
  )
}
