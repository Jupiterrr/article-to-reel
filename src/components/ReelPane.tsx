import { LoaderCircle } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useMemo } from 'react'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { coverFrom } from '../reel/cover'
import { timeScenes } from '../reel/format'
import type { StoredArticle, Suggestion } from '../storage/types'
import type { PlayerStore } from '../stores/PlayerStore'
import { useRootStore } from '../stores/RootStoreProvider'
import { Phone } from './Phone'
import { PhonePreview } from './PhonePreview'
import { ProfilePage } from './ProfilePage'
import { ReelCover } from './ReelCover'
import { PlayButton } from './ReelPreviews'
import { PhonePlaceholder, PreviewPane } from './SuggestionsScreen'

/** The Reel itself, or the profile page with the covers of all Reels. */
export type PaneView = 'reel' | 'profile'

type Props = {
  stored: StoredArticle
  reelId: string
  player: PlayerStore
  view: PaneView
  onView: (view: PaneView) => void
  onPlay: (reelId: string) => void
}

/** Plays the chosen Reel, or shows how all of them would look on the profile page. */
export const ReelPane = observer(function ReelPane(props: Props) {
  const { stored, reelId, player, view, onView, onPlay } = props
  const { generationStore } = useRootStore()
  const suggestion = stored.suggestions.find(({ id }) => id === reelId)

  if (suggestion) {
    const isProfile = view === 'profile'
    return (
      <PreviewPane
        footer={
          <div className="flex justify-center">
            {isProfile ? (
              <p className="text-sm text-muted-foreground">Click a cover to play the Reel.</p>
            ) : (
              <PlayButton player={player} />
            )}
          </div>
        }
      >
        <ToggleGroup
          aria-label="Preview"
          variant="outline"
          size="sm"
          spacing={0}
          value={[view]}
          onValueChange={([next]) => next && onView(next as PaneView)}
          className="mx-auto"
        >
          <ToggleGroupItem value="reel">Reel</ToggleGroupItem>
          <ToggleGroupItem value="profile">Profile</ToggleGroupItem>
        </ToggleGroup>
        {isProfile && (
          <Phone label="Profile" hasLabel={false}>
            <ProfilePage
              account="thepioneer"
              tiles={stored.suggestions.map(({ id, scenes, cover = coverFrom(scenes) }) => ({
                id,
                label: `Play: ${cover.headline}`,
                content: <ReelCover cover={cover} pictures={stored.pictures} crop="3:4" />,
                onClick: () => onPlay(id),
              }))}
            />
          </Phone>
        )}
        {/* Stays loaded behind the profile, so a Reel can start at once. */}
        <div className={isProfile ? 'invisible absolute size-px overflow-hidden' : 'contents'}>
          {/* A new player for each Reel. */}
          <ReelPhone key={reelId} stored={stored} suggestion={suggestion} player={player} />
        </div>
      </PreviewPane>
    )
  }

  const work = generationStore.workOn(stored.id, reelId)
  return (
    <PreviewPane>
      {work && !work.failure ? (
        <PhonePlaceholder className="animate-pulse bg-linear-to-br from-[#6622c3] to-[#2c0066] motion-reduce:animate-none">
          <LoaderCircle size={32} className="animate-spin text-white/80" />
        </PhonePlaceholder>
      ) : (
        <PhonePlaceholder className="border border-dashed text-sm text-muted-foreground">
          No Reel yet
        </PhonePlaceholder>
      )}
    </PreviewPane>
  )
})

function ReelPhone(props: { stored: StoredArticle; suggestion: Suggestion; player: PlayerStore }) {
  const { scenes, caption } = props.suggestion
  const { pictures } = props.stored
  const reel = useMemo(
    () => ({ timedScenes: timeScenes(scenes), pictures, music: null, caption }),
    [scenes, pictures, caption],
  )
  return <PhonePreview reel={reel} player={props.player} hasLabel={false} />
}
