import { useRouter } from '@tanstack/react-router'
import { FileUp } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useRef, useState, type ComponentProps } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '@/components/ui/button'
import { useRootStore } from '../stores/RootStoreProvider'
import { ChooseStory } from './ChooseStory'
import { ReadingArticle } from './CreatingReels'
import { ErrorMessages } from './ErrorMessages'
import { PdfProblemDialog } from './PdfProblemDialog'
import { SuggestionsScreen } from './SuggestionsScreen'

/** A button that imports an article PDF and opens the page where its Reels are made. */
export const ImportArticle = observer(function ImportArticle(
  props: Pick<ComponentProps<typeof Button>, 'variant' | 'size'>,
) {
  const { articleStore } = useRootStore()
  const { waiting } = articleStore
  const router = useRouter()
  const [fileName, setFileName] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  async function open(importing: Promise<string | null>) {
    const startedAt = router.state.location.pathname
    const articleId = await importing
    // Someone who went to another page in the meantime stays there. The article is in the list.
    if (!articleId || router.state.location.pathname !== startedAt) return
    void router.navigate({ to: '/articles/$articleId', params: { articleId } })
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf"
        aria-label="Article PDF"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (!file) return
          setFileName(file.name)
          void open(articleStore.import(file))
        }}
      />
      <Button
        {...props}
        disabled={articleStore.isImporting}
        onClick={() => inputRef.current?.click()}
      >
        <FileUp size={16} /> {articleStore.isImporting ? 'Importing…' : 'Import article'}
      </Button>
      <PdfProblemDialog fileName={fileName} onRetry={() => inputRef.current?.click()} />
      {/* Looks like the article page that opens next, so the change is hardly visible. */}
      {(articleStore.isImporting || waiting) &&
        createPortal(
          <div className="fixed inset-0 z-50 flex flex-col bg-background">
            {waiting && !articleStore.isImporting ? (
              <>
                <ErrorMessages />
                <ChooseStory
                  waiting={waiting}
                  onChoose={(storyId) => void open(articleStore.choose(storyId))}
                  onCancel={() => articleStore.cancel()}
                />
              </>
            ) : (
              <SuggestionsScreen
                title={waiting?.article.title ?? fileName}
                status={waiting ? 'Step 1 of 3: Saving the story' : 'Step 1 of 3: Reading the PDF'}
                isBusy
              >
                <ReadingArticle
                  title="Reading your article"
                  text="Its text and pictures are taken from the PDF."
                />
              </SuggestionsScreen>
            )}
          </div>,
          document.body,
        )}
    </>
  )
})
