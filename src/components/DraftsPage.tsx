import { Link, useNavigate } from '@tanstack/react-router'
import { Clapperboard, Plus } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { Button, buttonVariants } from '@/components/ui/button'
import { shortId } from '../storage/names'
import { useRootStore } from '../stores/RootStoreProvider'
import { DeleteMenu } from './DeleteMenu'
import { ErrorMessages } from './ErrorMessages'
import { ImportArticle } from './ImportArticle'
import { ReelSummary } from './ReelSummary'

export function DraftsPage() {
  const navigate = useNavigate()

  return (
    <>
      <ErrorMessages />
      <main className="mx-auto flex min-h-dvh max-w-3xl flex-col px-6 pt-10 pb-6">
        <header className="mb-6 flex flex-wrap items-center gap-2">
          <h1 className="mr-auto text-2xl font-semibold tracking-tight">Article to Reel</h1>
          <Button
            variant="outline"
            onClick={() =>
              navigate({
                to: '/drafts/$draftId',
                params: { draftId: shortId() },
                state: { isNewDraft: true },
              })
            }
          >
            <Plus size={16} /> Empty draft
          </Button>
          <ImportArticle />
        </header>
        <StartList />
        <footer className="mt-auto pt-10 text-center">
          <Link to="/examples" className={buttonVariants({ variant: 'ghost' })}>
            <Clapperboard size={16} /> Playground
          </Link>
        </footer>
      </main>
    </>
  )
}

const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'medium' })

const StartList = observer(function StartList() {
  const { libraryStore } = useRootStore()
  const { overview, loadFailed } = libraryStore

  useEffect(() => void libraryStore.loadOverview(), [libraryStore])

  if (loadFailed) {
    return (
      <p role="alert" className="text-sm text-destructive">
        Your articles could not be loaded. Reload the page to try again.
      </p>
    )
  }
  if (!overview) return <p className="text-sm text-muted-foreground">Loading…</p>
  const { articles, drafts } = overview
  if (!articles.length && !drafts.length) {
    return (
      <div className="grid justify-items-center gap-1 rounded-lg border border-dashed px-6 py-16 text-center">
        <p className="font-medium">No articles yet</p>
        <p className="text-sm text-muted-foreground">
          Import an article as PDF. You get several Reels to compare.
        </p>
      </div>
    )
  }
  return (
    <>
      {articles.length > 0 && (
        <ul aria-label="Articles" className="divide-y rounded-lg border">
          {articles.map(({ id, title, briefingTitle, importedAt, reelCount, selected, draftCount, isWorking }) => (
              <li key={id} className={rowClass}>
                <Link to="/articles/$articleId" params={{ articleId: id }} className={linkClass}>
                  <span lang="de" className="block font-medium">
                    {title}
                  </span>
                  {briefingTitle && (
                    <span className="block truncate text-sm text-muted-foreground">
                      From: <span lang="de">{briefingTitle}</span>
                    </span>
                  )}
                  <span className="mt-1 block text-sm text-muted-foreground">
                    Imported {dateFormat.format(importedAt)} · {count(reelCount, 'Reel')}
                    {selected && ` · Selected: ${selected}`}
                  </span>
                </Link>
                <DeleteMenu
                  title={title}
                  question="Delete this article?"
                  consequence={`is deleted with its ${count(reelCount, 'Reel')}${
                    draftCount ? ` and the ${count(draftCount, 'draft')} made from it` : ''
                  }.`}
                  blocked={
                    isWorking
                      ? 'Its Reels are still being created. You can delete it after that.'
                      : null
                  }
                  onOpen={isWorking ? () => void libraryStore.loadOverview() : undefined}
                  onDelete={() => libraryStore.deleteArticle(id)}
                />
              </li>
          ))}
        </ul>
      )}
      {drafts.length > 0 && (
        <section aria-labelledby="own-drafts" className="mt-8">
          <h2 id="own-drafts" className="mb-3 font-semibold">
            Other drafts
          </h2>
          <ul className="divide-y rounded-lg border">
            {drafts.map(({ id, title, scenes, pictures, updatedAt }) => (
              <li key={id} className={rowClass}>
                <Link to="/drafts/$draftId" params={{ draftId: id }} className={linkClass}>
                  <ReelSummary
                    title={title}
                    scenes={scenes}
                    pictures={pictures}
                    note={`Last changed ${dateFormat.format(updatedAt)}`}
                  />
                </Link>
                <DeleteMenu
                  title={title}
                  question="Delete this draft?"
                  consequence="is deleted."
                  onDelete={() => libraryStore.deleteDraft(id)}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
})

const count = (number: number, word: string) => `${number} ${word}${number === 1 ? '' : 's'}`

const rowClass = 'flex items-center pr-2 hover:bg-muted'

const linkClass =
  'block min-w-0 flex-1 p-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50'
