import { Link } from '@tanstack/react-router'
import { ArrowLeft, FileText, RotateCw } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useEffect, useState } from 'react'
import { Button, buttonVariants } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { mostReels } from '../article/stories'
import type { StoredArticle } from '../storage/types'
import type { GenerationStore } from '../stores/GenerationStore'
import { PlayerStore } from '../stores/PlayerStore'
import { useRootStore } from '../stores/RootStoreProvider'
import { ArticleView } from './ArticleView'
import { CreatingReels, ReadingArticle } from './CreatingReels'
import { ErrorMessages } from './ErrorMessages'
import { OtherStories } from './OtherStories'
import { ReelList } from './ReelList'
import { ReelPane, type PaneView } from './ReelPane'
import { suggestionsGrid, SuggestionsScreen, SuggestionsSkeleton } from './SuggestionsScreen'

/** One article and the Reels suggested for it. */
export const ArticlePage = observer(function ArticlePage({ articleId }: { articleId: string }) {
  const { libraryStore, generationStore } = useRootStore()
  const [shownId, setShownId] = useState<string | null>(null)
  /** The editor wants to see the finished Reels while others are still being made. */
  const [isPeeking, setIsPeeking] = useState(false)
  const [view, setView] = useState<PaneView>('reel')
  const [player] = useState(() => {
    // Shows the opening screen until someone plays it.
    const store: PlayerStore = new PlayerStore({ onReady: () => store.showMoment(2.5) })
    return store
  })
  const { article: stored, articleStatus } = libraryStore
  // Until one is played, the pane shows the first Reel that is ready.
  const shown =
    stored?.plan.find(({ id }) => id === shownId) ??
    stored?.plan.find(({ id }) => stored.suggestions.some((suggestion) => suggestion.id === id)) ??
    stored?.plan[0]

  /** Plays a Reel in the pane, from a moment in seconds. */
  function play(reelId: string, from: number) {
    if (reelId === shown?.id) player.playFrom(from)
    else player.playsFrom = from
    setShownId(reelId)
    setView('reel')
  }

  function changeView(next: PaneView) {
    player.stop()
    setView(next)
  }

  useEffect(() => {
    void libraryStore.openArticle(articleId)
    generationStore.open(articleId)
    return () => {
      generationStore.close()
      libraryStore.closeArticle()
    }
  }, [libraryStore, generationStore, articleId])

  if (!stored) {
    if (generationStore.isCreating(articleId) && articleStatus !== 'failed') {
      return (
        <SuggestionsScreen title="&nbsp;" status="Loading…" isBusy back={<BackLink />}>
          <LookingForStories />
        </SuggestionsScreen>
      )
    }
    if (articleStatus === 'loading' || articleStatus === 'ready') {
      return (
        <SuggestionsScreen title="&nbsp;" status="Loading…" isBusy back={<BackLink />}>
          <SuggestionsSkeleton />
        </SuggestionsScreen>
      )
    }
    return (
      <main className="grid h-dvh place-content-center justify-items-center gap-4 text-sm">
        <p>
          {articleStatus === 'failed'
            ? 'The article could not be loaded. Reload the page to try again.'
            : 'This article does not exist.'}
        </p>
        <Link to="/" className={buttonVariants({ variant: 'outline' })}>
          Go to start
        </Link>
      </main>
    )
  }

  const { text, isBusy } = describeState(stored, generationStore)

  return (
    <SuggestionsScreen
      title={stored.article.title}
      status={text}
      isBusy={isBusy}
      back={<BackLink />}
      actions={
        <div className="flex gap-2">
          {stored.briefing && stored.briefing.storyCount > 1 && (
            <OtherStories briefing={stored.briefing} />
          )}
          <ArticleDialog stored={stored} />
        </div>
      }
    >
      <ErrorMessages />
      {generationStore.isCreating(articleId) && !isPeeking ? (
        stored.plan.length ? (
          <CreatingReels stored={stored} onShow={() => setIsPeeking(true)} />
        ) : (
          <LookingForStories most={mostReels(stored.article)} />
        )
      ) : shown ? (
        <main
          className={cn(
            suggestionsGrid,
            'animate-in duration-500 fade-in motion-reduce:animate-none',
          )}
        >
          <ReelList stored={stored} shownId={shown.id} player={player} onPlay={play} />
          <ReelPane
            stored={stored}
            reelId={shown.id}
            player={player}
            view={view}
            onView={changeView}
            onPlay={(reelId) => play(reelId, 0)}
          />
        </main>
      ) : (
        <NoSuggestions
          failure={generationStore.workOn(stored.id)?.failure}
          onCreate={() => void generationStore.start()}
        />
      )}
    </SuggestionsScreen>
  )
})

/** How many Reels there can be is not known before the article is loaded. */
function LookingForStories({ most }: { most?: number }) {
  return (
    <ReadingArticle
      title="Looking for good stories"
      text={`You get ${most ? `up to ${most}` : 'several'} Reels to compare. This takes about 20 seconds.`}
    />
  )
}

/** One line about how far the Reels are. */
function describeState({ id, plan, suggestions }: StoredArticle, generation: GenerationStore) {
  const isWorking = (reelId?: string) => {
    const work = generation.workOn(id, reelId)
    return !!work && !work.failure
  }
  if (!plan.length) {
    return isWorking() || generation.isCreating(id)
      ? { text: 'Step 2 of 3: Looking for stories', isBusy: true }
      : { text: 'No Reels yet', isBusy: false }
  }
  const count = `${plan.length} ${plan.length === 1 ? 'Reel' : 'Reels'}`
  const ready = suggestions.length
  if (plan.some((reel) => isWorking(reel.id))) {
    return { text: `Step 3 of 3: Creating ${count}, ${ready} ready`, isBusy: true }
  }
  return {
    text:
      ready < plan.length
        ? `${ready} of ${count} ready`
        : `${count} to choose from`,
    isBusy: false,
  }
}

function BackLink() {
  return (
    <Link
      to="/"
      className={buttonVariants({ variant: 'ghost', size: 'sm' })}
    >
      <ArrowLeft size={16} /> Start
    </Link>
  )
}

function ArticleDialog({ stored }: { stored: StoredArticle }) {
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="outline" size="sm" />}>
        <FileText size={16} /> Show article
      </DialogTrigger>
      <DialogContent className="flex h-[85dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
        <DialogTitle className="sr-only">Article</DialogTitle>
        <ArticleView article={stored.article} pictures={stored.pictures} />
      </DialogContent>
    </Dialog>
  )
}

function NoSuggestions(props: { failure?: string | null; onCreate: () => void }) {
  const { failure, onCreate } = props

  return (
    <main className="grid flex-1 place-content-center justify-items-center gap-2 bg-panel px-6 pb-20 text-center">
      <h2 className="text-2xl font-semibold tracking-tight">No Reels yet</h2>
      <p role={failure ? 'alert' : undefined} className="max-w-md text-muted-foreground">
        {failure ?? 'Not finished yet.'}
      </p>
      <Button className="mt-3" onClick={onCreate}>
        <RotateCw size={16} /> {failure ? 'Try again' : 'Create Reels'}
      </Button>
    </main>
  )
}
