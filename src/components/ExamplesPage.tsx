import { Link, useNavigate, useRouter } from '@tanstack/react-router'
import { ArrowLeft, ExternalLink, ImageOff } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useEffect, useRef, useState } from 'react'
import { buttonVariants } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { overview, overviewPictures } from '../reel/effectsOverview'
import { exampleReels, type ExampleReel } from '../reel/exampleReels'
import { timeScenes, type PlayableReel } from '../reel/format'
import { demoReels, otherReels, pioneerReels } from '../reel/recreatedReels'
import { PlayerStore } from '../stores/PlayerStore'
import { EffectIcon } from './EffectIcon'
import { PhonePreview } from './PhonePreview'
import { PlayButton, ReelPreviews } from './ReelPreviews'
import { ReelSummary } from './ReelSummary'

type Group = { title: string; reels: ExampleReel[]; isCompact?: boolean }

type View = 'reels' | 'effects'

const views: Record<View, { label: string; groups: Group[] }> = {
  reels: {
    label: 'Reels',
    groups: [
      { title: 'Pioneer stories', reels: pioneerReels },
      { title: 'Other outlets', reels: otherReels },
      { title: 'Invented stories', reels: exampleReels },
      { title: 'Effect demos', reels: demoReels },
    ].filter(({ reels }) => reels.length),
  },
  effects: {
    label: 'Scenes and effects',
    groups: overview.map(({ title, clips }) => ({
      title,
      isCompact: true,
      reels: clips.map(({ id, title, hint, scenes }) => ({
        id,
        title,
        shows: hint,
        scenes,
        pictures: overviewPictures,
        music: null,
      })),
    })),
  },
}

/** The first view is the normal one, so the URL does not name it. */
const searchFor = (view: View, id?: string) => ({
  view: view === 'effects' ? view : undefined,
  id,
})

export function ExamplesPage({ view, id }: { view: View; id?: string }) {
  const navigate = useNavigate()
  const { groups } = views[view]
  // Without an ID, or with an unknown one, the first entry is shown.
  const selected =
    groups.flatMap(({ reels }) => reels).find((reel) => reel.id === id) ?? groups[0].reels[0]

  const { original, related, styleFrom } = selected
  const links = [
    ...(styleFrom ? [{ label: `Style from ${styleFrom.outlet}`, url: styleFrom.url }] : []),
    ...(related ? [{ label: 'Related post', url: related.url }] : []),
    ...(original ? [{ label: 'Original', url: original.url }] : []),
  ]

  // After a reload or a step back, the selected entry can be far down in the list.
  const router = useRouter()
  const listRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const showSelected = () =>
      listRef.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' })
    showSelected()
    // The router restores old scroll positions first, then this runs.
    return router.subscribe('onRendered', showSelected)
  }, [router])

  return (
    <main className="flex h-dvh min-w-[700px] flex-col">
      <header className="flex items-center gap-4 border-b px-3 py-2">
        <Link to="/" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
          <ArrowLeft size={16} /> Drafts
        </Link>
        <h1 className="text-sm font-medium">Playground</h1>
        <ToggleGroup
          aria-label="Show"
          variant="outline"
          size="sm"
          spacing={0}
          value={[view]}
          onValueChange={([next]) => {
            if (next) void navigate({ to: '/examples', search: searchFor(next as View) })
          }}
        >
          {Object.entries(views).map(([key, { label }]) => (
            <ToggleGroupItem key={key} value={key}>
              {label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </header>
      <div className="grid min-h-0 flex-1 grid-cols-[clamp(280px,35vw,400px)_minmax(0,1fr)] grid-rows-[minmax(0,1fr)]">
        {/* Each view keeps its own scroll position. */}
        <div
          key={view}
          ref={listRef}
          data-scroll-restoration-id={`examples-${view}`}
          className="overflow-y-auto border-r p-2"
        >
          {groups.map(({ title, reels, isCompact }) => (
            <section key={title} aria-label={title} className="mb-4">
              <h2 className="px-2 py-2 text-sm text-muted-foreground">{title}</h2>
              <ul
                className={
                  isCompact
                    ? 'grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-1'
                    : 'flex flex-col gap-1'
                }
              >
                {reels.map((reel) => (
                  <li key={reel.id}>
                    <Link
                      to="/examples"
                      search={searchFor(view, reel.id)}
                      aria-current={reel.id === selected.id ? 'page' : undefined}
                      className="block rounded-lg border border-transparent p-2 text-left text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:border-primary/30 aria-[current=page]:bg-accent"
                    >
                      {isCompact ? (
                        <span className="flex items-center gap-3">
                          <EffectIcon id={reel.id} />
                          {reel.title}
                        </span>
                      ) : (
                        <ReelSummary {...reel} note={reel.original?.outlet} />
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <div className="flex min-h-0 flex-col">
          {(selected.shows || links.length > 0) && (
            <div className="flex items-start gap-4 border-b px-4 py-3 text-sm">
              <p>{selected.shows}</p>
              <div className="ml-auto flex shrink-0 flex-wrap justify-end gap-x-4 gap-y-1">
                {links.map(({ label, url }) => (
                  <a
                    key={label}
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 text-primary underline-offset-4 hover:underline"
                  >
                    {label} <ExternalLink size={14} />
                  </a>
                ))}
              </div>
            </div>
          )}
          <div
            className={`grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] ${selected.original !== undefined ? 'grid-cols-[minmax(180px,1fr)_minmax(0,3fr)]' : ''}`}
          >
            {selected.original && (
              <Original key={`original-${selected.id}`} {...selected.original} />
            )}
            {selected.original === null && <MissingOriginal />}
            <ExamplePlayer key={selected.id} example={selected} isClip={view === 'effects'} />
          </div>
        </div>
      </div>
    </main>
  )
}

function ExamplePlayer({ example, isClip }: { example: ExampleReel; isClip: boolean }) {
  const timedScenes = timeScenes(example.scenes)
  const [player] = useState(() => {
    const store: PlayerStore = new PlayerStore({ onReady: () => store.toggle() })
    return store
  })
  const { pictures, music, caption, brand } = example
  const reel = { timedScenes, pictures, music, caption, brand }

  return isClip ? (
    <ClipPlayer reel={reel} player={player} />
  ) : (
    <ReelPreviews reel={reel} player={player} />
  )
}

/** One scene type or effect. It is not a whole Reel, so there is no feed or profile. */
const ClipPlayer = observer(function ClipPlayer(props: {
  reel: PlayableReel
  player: PlayerStore
}) {
  const { player } = props
  return (
    <section aria-label="Preview" className="flex min-h-0 flex-col items-center gap-3 bg-panel p-4">
      <div className="flex min-h-0 w-full flex-1 flex-col">
        <PhonePreview {...props} />
      </div>
      <PlayButton player={player} />
    </section>
  )
})

function MissingOriginal() {
  return (
    <section aria-label="Original" className="flex min-h-0 flex-col gap-2 border-r p-4">
      <h2 className="text-center text-sm text-muted-foreground">Original</h2>
      <div className="mx-auto my-auto grid aspect-[9/16] max-h-full min-h-0 w-full max-w-[400px] place-content-center justify-items-center gap-1 rounded-3xl border border-dashed bg-muted p-4 text-center text-sm text-muted-foreground">
        <ImageOff size={24} className="mb-2" />
        <p className="font-medium">Story is missing</p>
        <p>We found no Instagram post by The Pioneer that tells this story.</p>
      </div>
    </section>
  )
}

/** The published post next to our version: a saved copy, or else Instagram's own player. */
function Original({ outlet, url, video }: NonNullable<ExampleReel['original']>) {
  const className = 'mx-auto size-full min-h-0'
  return (
    <section aria-label="Original" className="flex min-h-0 flex-col gap-2 border-r p-4">
      <h2 className="text-center text-sm text-muted-foreground">Original by {outlet}</h2>
      {video ? (
        <video
          src={video}
          controls
          playsInline
          className="my-auto aspect-[9/16] max-h-full min-h-0 rounded-3xl bg-black"
        />
      ) : (
        <iframe
          src={`${url}embed/`}
          title={`Original by ${outlet}`}
          className={`${className} max-w-[400px] rounded-lg border`}
        />
      )}
    </section>
  )
}
