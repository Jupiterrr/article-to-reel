import { useNavigate } from '@tanstack/react-router'
import { Newspaper } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import type { BriefingRef, BriefingStories } from '../storage/types'
import { useRootStore } from '../stores/RootStoreProvider'
import { StoryList } from './StoryList'

/** Makes Reels from another story of the same briefing, without a new import. */
export const OtherStories = observer(function OtherStories({ briefing }: { briefing: BriefingRef }) {
  const { libraryStore } = useRootStore()
  const navigate = useNavigate()
  const [isOpen, setIsOpen] = useState(false)
  const [stories, setStories] = useState<BriefingStories['stories'] | null>(null)
  const [chosenId, setChosenId] = useState<string | null>(null)
  const [state, setState] = useState<'idle' | 'starting' | 'failed'>('idle')

  async function open() {
    setState('idle')
    setChosenId(null)
    setStories(null)
    const loaded = await libraryStore.readBriefing(briefing.id)
    if (loaded) setStories(loaded.stories.filter(({ id }) => id !== briefing.storyId))
    else setState('failed')
  }

  async function create(storyId: string) {
    setState('starting')
    const articleId = await libraryStore.createFromStory(briefing.id, storyId)
    if (!articleId) return setState('failed')
    setIsOpen(false)
    void navigate({ to: '/articles/$articleId', params: { articleId } })
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(next) => {
        setIsOpen(next)
        if (next) void open()
      }}
    >
      <DialogTrigger render={<Button variant="outline" size="sm" />}>
        <Newspaper size={16} /> Other stories
      </DialogTrigger>
      <DialogContent className="flex max-h-[85dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
        <header className="border-b p-4 pr-12">
          <DialogTitle className="text-lg font-semibold">Other stories in this briefing</DialogTitle>
          <DialogDescription lang="de" className="truncate">
            {briefing.title}
          </DialogDescription>
        </header>
        <div className="min-h-40 flex-1 overflow-y-auto bg-panel p-4">
          {stories ? (
            <StoryList
              stories={stories}
              chosenId={chosenId}
              onChoose={setChosenId}
              onLeave={() => setIsOpen(false)}
            />
          ) : (
            state !== 'failed' && <p className="text-sm text-muted-foreground">Loading…</p>
          )}
          {state === 'failed' && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              That did not work. Close this window and try again.
            </p>
          )}
        </div>
        <footer className="flex justify-end border-t p-4">
          <Button
            disabled={!chosenId || state === 'starting'}
            onClick={() => chosenId && void create(chosenId)}
          >
            {state === 'starting' ? 'Starting…' : 'Create Reels'}
          </Button>
        </footer>
      </DialogContent>
    </Dialog>
  )
})
