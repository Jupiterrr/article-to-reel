import {
  Bookmark,
  Heart,
  MessageCircle,
  Pause,
  Play,
  Send,
} from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from '@/lib/utils'
import { mainText, type PlayableReel, type TimedScene } from '../reel/format'
import type { PlayerStore } from '../stores/PlayerStore'
import { Avatar, Phone } from './Phone'
import { PhonePreview } from './PhonePreview'
import { ProfilePage } from './ProfilePage'
import { ReelCover } from './ReelCover'
import { ReelStill } from './ReelStill'

type Props = {
  reel: PlayableReel
  player: PlayerStore
  /** Only this scene is shown and played, without feed and profile. */
  onlyScene?: TimedScene | null
}

const views = { feed: 'Feed', profile: 'Profile', full: 'Full screen' }
type View = keyof typeof views

/**
 * The Reel in the three places where people meet it. With little room, one at a time.
 * While a single scene is edited, only the full screen is there.
 */
export const ReelPreviews = observer(function ReelPreviews({ reel, player, onlyScene }: Props) {
  const [view, setView] = useState<View>('full')
  const column = (name: View) =>
    cn('flex min-h-0 min-w-0 flex-col', !onlyScene && view !== name && '@max-2xl:hidden')

  return (
    <section
      aria-label="Previews"
      className="@container flex min-h-0 min-w-0 flex-col bg-panel p-4"
    >
      <ToggleGroup
        aria-label="Preview"
        variant="outline"
        size="sm"
        spacing={0}
        value={[view]}
        onValueChange={([next]) => next && setView(next as View)}
        className={cn('mx-auto mb-3 @2xl:hidden', onlyScene && 'hidden')}
      >
        {Object.entries(views).map(([name, label]) => (
          <ToggleGroupItem key={name} value={name}>
            {label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <div
        className={cn(
          'grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] gap-4',
          !onlyScene && '@2xl:grid-cols-3',
        )}
      >
        {!onlyScene && (
          <div className={column('feed')}>
            <Phone label={views.feed}>
              <Feed reel={reel} />
            </Phone>
          </div>
        )}
        {!onlyScene && (
          <div className={column('profile')}>
            <Phone label={views.profile}>
              <Profile reel={reel} />
            </Phone>
          </div>
        )}
        <div className={column('full')}>
          <PhonePreview reel={reel} player={player} />
        </div>
      </div>
      <div className="mt-3 text-center">
        <PlayButton player={player} from={onlyScene?.start} />
      </div>
    </section>
  )
})

export const PlayButton = observer(function PlayButton(props: {
  player: PlayerStore
  /** In seconds. */
  from?: number
}) {
  const { player, from } = props
  return (
    <Button variant="outline" onClick={() => player.toggle(from)}>
      {player.isPlaying ? <Pause size={16} /> : <Play size={16} />}
      {player.isPlaying ? 'Pause' : 'Play'}
    </Button>
  )
})

const accountOf = (reel: PlayableReel) => reel.brand?.account ?? 'thepioneer'

/** The feed crops the still to 4:5 and shows the start of the caption. */
const Feed = observer(function Feed({ reel }: { reel: PlayableReel }) {
  const account = accountOf(reel)
  const icon = 'size-[6.5cqw]'

  return (
    <div className="text-[3.6cqw] leading-[1.35]">
      <div className="flex items-center gap-[2.5cqw] px-[3.5cqw] py-[3cqw] font-semibold">
        <Avatar account={account} className="size-[9cqw]" />
        {account}
      </div>
      <div className="relative aspect-[4/5] overflow-hidden bg-muted">
        <ReelStill reel={reel} />
      </div>
      <div className="flex items-center gap-[4cqw] px-[3.5cqw] py-[3cqw]" aria-hidden="true">
        <Heart className={icon} />
        <MessageCircle className={icon} />
        <Send className={icon} />
        <Bookmark className={cn(icon, 'ml-auto')} />
      </div>
      <p className="mx-[3.5cqw] line-clamp-2">
        <b className="font-semibold">{account}</b> {reel.caption}
      </p>
    </div>
  )
})

/** The profile shows the cover, cropped to 3:4 and small. */
const Profile = observer(function Profile({ reel }: { reel: PlayableReel }) {
  const content = reel.cover ? (
    <ReelCover cover={reel.cover} pictures={reel.pictures} crop="3:4" />
  ) : (
    <ReelStill reel={reel} />
  )
  const label = mainText(reel.timedScenes[0].scene)
  // Our Reel is the second tile, between others.
  return <ProfilePage account={accountOf(reel)} tiles={[{ id: 'reel', content, label }]} position={1} />
})
