import { observer } from 'mobx-react-lite'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import type { WaitingImport } from '../stores/ArticleStore'
import { StoryList } from './StoryList'
import { SuggestionsScreen } from './SuggestionsScreen'

/** After the import of a briefing: which of its stories becomes Reels? */
export const ChooseStory = observer(function ChooseStory(props: {
  waiting: WaitingImport
  onChoose: (storyId: string) => void
  onCancel: () => void
}) {
  const { waiting, onChoose, onCancel } = props
  const { stories } = waiting
  const [chosenId, setChosenId] = useState(stories[0].id)

  return (
    <SuggestionsScreen title={waiting.article.title} status="Step 1 of 3: Choose a story">
      <main className="min-h-0 flex-1 overflow-y-auto bg-panel">
        <form
          className="mx-auto max-w-3xl px-6 pt-10"
          onSubmit={(event) => {
            event.preventDefault()
            onChoose(chosenId)
          }}
        >
          <h2 className="text-2xl font-semibold tracking-tight">
            This briefing has {stories.length} stories
          </h2>
          <p className="mt-1 mb-6 text-muted-foreground">
            Choose one for your Reels. You can use the others later.
          </p>
          <StoryList stories={stories} chosenId={chosenId} onChoose={setChosenId} />
          <div className="sticky bottom-0 flex justify-end gap-2 bg-panel py-4">
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancel
            </Button>
            <Button type="submit">Create Reels</Button>
          </div>
        </form>
      </main>
    </SuggestionsScreen>
  )
})
