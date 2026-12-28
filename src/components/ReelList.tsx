import { useNavigate } from '@tanstack/react-router'
import { Lightbulb, LoaderCircle, Pause, Pencil, Play, RotateCw } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { reelForms, storyTypes, type Angle } from '../shared/angle'
import { coverFrom } from '../reel/cover'
import { needsSpeech, timeScenes } from '../reel/format'
import type { PlannedReel, StoredArticle, Suggestion } from '../shared/types'
import { describeStep } from '../stores/GenerationStore'
import type { PlayerStore } from '../stores/PlayerStore'
import { useRootStore } from '../stores/RootStoreProvider'
import { ReelCover } from './ReelCover'
import { GAP, ReelStills } from './ReelStills'
import { listClass, rowClass, ScreensSkeleton } from './SuggestionsScreen'

type Props = {
  stored: StoredArticle
  shownId: string
  player: PlayerStore
  /** Plays a Reel in the pane, from a moment in seconds. */
  onPlay: (reelId: string, from: number) => void
}

/**
 * All suggested Reels below each other, each with all its screens, to compare them without playing.
 * A story told in several forms has its Reels together.
 */
export const ReelList = observer(function ReelList({ stored, shownId, player, onPlay }: Props) {
  const { plan, suggestions } = stored
  // The same for every Reel, so all screens have the same size.
  const columns = Math.max(6, ...suggestions.map(({ scenes }) => scenes.length))

  return (
    <div className={listClass}>
      {storiesOf(plan).map((reels) => (
        <section key={reels[0].id} className="grid min-w-0 gap-3">
          <h2 className="flex items-baseline gap-2 px-1 text-lg font-semibold tracking-tight">
            <span lang="de">{reels[0].angle.story}</span>
            {reels.length > 1 && (
              <span className="text-sm font-normal tracking-normal text-muted-foreground">
                {reels.length} forms to compare
              </span>
            )}
          </h2>
          <ol aria-label="Reels" className="grid min-w-0 gap-3">
            {reels.map((planned) => (
              <Row
                key={planned.id}
                stored={stored}
                planned={planned}
                columns={columns}
                isShown={planned.id === shownId}
                player={player}
                onPlay={(from) => onPlay(planned.id, from)}
              />
            ))}
          </ol>
        </section>
      ))}
    </div>
  )
})

/** Puts Reels that tell the same story together. They follow each other in the plan. */
function storiesOf(plan: PlannedReel[]) {
  const stories: PlannedReel[][] = []
  for (const reel of plan) {
    const last = stories.at(-1)
    if (last?.[0].angle.story === reel.angle.story) last.push(reel)
    else stories.push([reel])
  }
  return stories
}

type RowProps = {
  stored: StoredArticle
  planned: PlannedReel
  columns: number
  /** It is in the pane. */
  isShown: boolean
  player: PlayerStore
  onPlay: (from: number) => void
}

const Row = observer(function Row(props: RowProps) {
  const { stored, planned, columns, isShown, player, onPlay } = props
  const { generationStore } = useRootStore()
  const suggestion = stored.suggestions.find(({ id }) => id === planned.id)
  const work = generationStore.workOn(stored.id, planned.id)
  const isBusy = !!work && !work.failure
  const isPlaying = isShown && player.isPlaying

  return (
    <li
      aria-current={isPlaying}
      // The same as the play button, but easier to hit. The keyboard has the button.
      onClick={suggestion && !isPlaying ? () => onPlay(0) : undefined}
      className={cn(
        rowClass,
        isPlaying && 'border-primary ring-1 ring-primary',
        suggestion && !isPlaying && 'cursor-pointer hover:border-primary/40',
      )}
    >
      <div className="flex items-start gap-4 p-1">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <h3 className="font-medium">{reelForms[planned.angle.form ?? 'slides']}</h3>
            {suggestion && (
              <span className="text-xs text-muted-foreground">
                {secondsOf(suggestion)} seconds
                {suggestion.scenes.some(needsSpeech) && ', no voice yet'}
              </span>
            )}
          </div>
          <Reason angle={planned.angle} />
        </div>
        {suggestion ? (
          <div className="flex shrink-0 gap-2" onClick={(event) => event.stopPropagation()}>
            <Button variant="outline" onClick={() => (isShown ? player.toggle() : onPlay(0))}>
              {isPlaying ? <Pause size={16} /> : <Play size={16} />}
              {isPlaying ? 'Pause' : 'Play'}
            </Button>
            <EditButton stored={stored} reelId={planned.id} />
          </div>
        ) : (
          isBusy && (
            <span className="flex shrink-0 items-center gap-1.5 text-sm text-primary tabular-nums">
              <LoaderCircle size={14} className="animate-spin" /> {describeStep(work)}
            </span>
          )
        )}
      </div>
      {suggestion ? (
        <Screens {...props} suggestion={suggestion} />
      ) : isBusy ? (
        <ScreensSkeleton columns={columns + 1} />
      ) : (
        <div className="flex items-center gap-4 p-1 text-sm">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void generationStore.start(planned.id)}
          >
            <RotateCw size={14} /> {work ? 'Try again' : 'Create this Reel'}
          </Button>
          <p role={work ? 'alert' : undefined} className={work ? 'text-destructive' : undefined}>
            {work?.failure ?? 'Not finished yet.'}
          </p>
        </div>
      )}
    </li>
  )
})

/** The idea behind the story: what kind it is and why people will watch it. */
function Reason({ angle: { type, pitch, idea } }: { angle: Angle }) {
  // Reels planned before there were reasons only say what they are about.
  if (!pitch) {
    return (
      <p className="mt-0.5 max-w-3xl text-sm text-muted-foreground">
        <span lang="de">{idea}</span> <i>No reason saved.</i>
      </p>
    )
  }
  return (
    <p className="mt-2 flex w-fit max-w-3xl gap-2 rounded-lg bg-primary/8 px-3 py-2 text-sm">
      <Lightbulb size={16} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
      <span>
        {type && <b className="font-semibold text-primary">{storyTypes[type]}: </b>}
        <span lang="de">{pitch}</span>
      </span>
    </p>
  )
}

/** The suggestion stays as it is. The editor works on a draft made from it. */
function EditButton({ stored, reelId }: { stored: StoredArticle; reelId: string }) {
  const { libraryStore } = useRootStore()
  const navigate = useNavigate()
  const [isBusy, setIsBusy] = useState(false)

  async function select() {
    setIsBusy(true)
    const draftId = await libraryStore.select(stored.id, reelId)
    if (draftId) await navigate({ to: '/drafts/$draftId', params: { draftId } })
    setIsBusy(false)
  }

  return (
    <Button variant="outline" disabled={isBusy} onClick={() => void select()}>
      <Pencil size={16} /> {reelId in stored.drafts ? 'Continue editing' : 'Edit'}
    </Button>
  )
}

function Screens(props: RowProps & { suggestion: Suggestion }) {
  const { stored, suggestion, columns, isShown, player, onPlay } = props
  const { scenes, problems, cover = coverFrom(scenes) } = suggestion
  const { pictures } = stored
  const reel = useMemo(
    () => ({ timedScenes: timeScenes(scenes), pictures, music: null }),
    [scenes, pictures],
  )
  const reviews = [
    ...scenes.flatMap(({ review }, i) =>
      review ? [{ where: `Screen ${i + 1}`, text: review }] : [],
    ),
    ...problems.map((text) => ({ where: 'Caption or whole Reel', text })),
  ]

  return (
    <>
      <div className="flex" style={{ gap: GAP }}>
        {/* As wide as one screen. */}
        <button
          type="button"
          aria-label="Play from the start, cover"
          onClick={(event) => {
            event.stopPropagation()
            onPlay(0)
          }}
          className="relative shrink-0 cursor-pointer overflow-hidden rounded-xl outline-none hover:ring-2 hover:ring-primary/50 focus-visible:ring-3 focus-visible:ring-ring"
          style={{ width: `calc((100% - ${columns * GAP}px) / ${columns + 1})` }}
        >
          <ReelCover cover={cover} pictures={pictures} />
          <span className="absolute top-1.5 left-1.5 rounded bg-black/65 px-1.5 py-0.5 text-[11px] font-medium text-white">
            Cover
          </span>
        </button>
        <div className="min-w-0 flex-1">
          <ReelStills
            reel={reel}
            columns={columns}
            player={isShown ? player : null}
            onPlay={onPlay}
          />
        </div>
      </div>
      {reviews.length > 0 && (
        <ul className="grid gap-1 rounded-lg bg-amber-100 p-3 text-sm text-amber-950">
          {reviews.map(({ where, text }) => (
            <li key={where + text}>
              <b className="font-medium">{where} needs review:</b> <span lang="de">{text}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function secondsOf({ scenes }: Suggestion) {
  return timeScenes(scenes).reduce((sum, { seconds }) => sum + seconds, 0)
}
