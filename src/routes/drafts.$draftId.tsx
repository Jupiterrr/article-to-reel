import { createFileRoute, useLocation } from '@tanstack/react-router'
import { DraftEditor } from '../components/DraftEditor'

declare module '@tanstack/react-router' {
  interface HistoryState {
    /** Tells a new draft, which is stored with its first change, from an unknown ID. */
    isNewDraft?: boolean
  }
}

export const Route = createFileRoute('/drafts/$draftId')({
  component: DraftRoute,
})

function DraftRoute() {
  const { draftId } = Route.useParams()
  const isNew = useLocation({ select: ({ state }) => !!state.isNewDraft })
  return <DraftEditor draftId={draftId} isNew={isNew} />
}
