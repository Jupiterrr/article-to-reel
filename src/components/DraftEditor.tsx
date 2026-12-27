import { Link } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { buttonVariants } from '@/components/ui/button'
import { useRootStore } from '../stores/RootStoreProvider'
import { ReelEditor } from './ReelEditor'

type Props = { draftId: string; isNew: boolean }

/** Loads a draft into the editor and saves it when leaving. */
export const DraftEditor = observer(function DraftEditor({ draftId, isNew }: Props) {
  const { draftsStore } = useRootStore()

  useEffect(() => {
    void draftsStore.open(draftId, isNew)
    return () => draftsStore.close()
  }, [draftsStore, draftId, isNew])

  const status = draftsStore.openId === draftId ? draftsStore.openStatus : 'loading'
  if (status === 'ready') return <ReelEditor />
  if (status === 'loading') {
    return <p className="p-8 text-sm text-muted-foreground">Loading draft…</p>
  }
  return (
    <main className="grid h-dvh place-content-center justify-items-center gap-4">
      <p role="alert">
        {status === 'missing'
          ? 'This draft does not exist.'
          : 'This draft could not be loaded. Reload the page to try again.'}
      </p>
      <Link to="/" className={buttonVariants({ variant: 'outline' })}>
        Go to start
      </Link>
    </main>
  )
})
