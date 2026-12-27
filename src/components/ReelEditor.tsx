import { Link } from '@tanstack/react-router'
import { ArrowLeft, Plus, Undo2 } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { Button, buttonVariants } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useRootStore } from '../stores/RootStoreProvider'
import { ArticleView } from './ArticleView'
import { ChatBar } from './ChatBar'
import { ErrorMessages } from './ErrorMessages'
import { ImportArticle } from './ImportArticle'
import { ReelPreviews } from './ReelPreviews'
import { SceneList } from './SceneList'
import { SceneSettings } from './SceneSettings'

export const ReelEditor = observer(function ReelEditor() {
  const { reelStore, uiStore, articleStore, playerStore, draftsStore } = useRootStore()
  const { article } = articleStore
  const { articleId } = draftsStore.origin

  return (
    <main className="flex h-dvh min-w-[700px] flex-col">
      <p className="bg-yellow-300 px-3 py-1 text-center text-sm font-medium text-yellow-950">Prototype</p>
      <header className="flex items-center gap-4 border-b px-3 py-2">
        {articleId ? (
          <Link
            to="/articles/$articleId"
            params={{ articleId }}
            className={buttonVariants({ variant: 'ghost', size: 'sm' })}
          >
            <ArrowLeft size={16} /> All Reels
          </Link>
        ) : (
          <Link to="/" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
            <ArrowLeft size={16} /> Start
          </Link>
        )}
        <h1 className="sr-only">{articleStore.article?.title ?? 'Untitled Reel'}</h1>
        {articleStore.article && <ViewSwitch />}
        <span className="ml-auto text-sm text-muted-foreground tabular-nums">
          {reelStore.totalSeconds} seconds
        </span>
        <Button
          variant="ghost"
          size="sm"
          disabled={!reelStore.canUndo}
          onClick={() => reelStore.undo()}
        >
          <Undo2 size={16} /> Undo
        </Button>
      </header>
      <ErrorMessages />
      {uiStore.view === 'article' && article ? (
        <ArticleView article={article} pictures={reelStore.pictures} />
      ) : reelStore.isEmpty ? (
        <EmptyReel />
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-[clamp(170px,22vw,220px)_minmax(0,1fr)_clamp(230px,30vw,300px)] grid-rows-[minmax(0,1fr)]">
          <SceneList />
          <ReelPreviews
            reel={reelStore}
            player={playerStore}
            onlyScene={uiStore.selectedTime}
          />
          <SceneSettings />
        </div>
      )}
      <ChatBar />
    </main>
  )
})

const ViewSwitch = observer(function ViewSwitch() {
  const { uiStore } = useRootStore()

  return (
    <ToggleGroup
      aria-label="View"
      variant="outline"
      size="sm"
      spacing={0}
      value={[uiStore.view]}
      onValueChange={([view]) => view && uiStore.setView(view as 'reel' | 'article')}
    >
      <ToggleGroupItem value="article">Article</ToggleGroupItem>
      <ToggleGroupItem value="reel">Reel</ToggleGroupItem>
    </ToggleGroup>
  )
})

const EmptyReel = observer(function EmptyReel() {
  const { reelStore, articleStore } = useRootStore()

  return (
    <section className="grid flex-1 place-content-center justify-items-center gap-4">
      <p className="text-sm text-muted-foreground">This Reel is empty.</p>
      <div className="flex gap-2">
        {!articleStore.article && <ImportArticle />}
        <Button variant="outline" onClick={() => reelStore.addScene()}>
          <Plus size={16} /> Add scene
        </Button>
        {!articleStore.article && (
          <Button variant="outline" onClick={() => reelStore.loadExample()}>
            Load example
          </Button>
        )}
      </div>
    </section>
  )
})
