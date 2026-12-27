import { observer } from 'mobx-react-lite'
import { useRootStore } from '../stores/RootStoreProvider'

/** Import and saving problems, shown on the drafts page and in the editor. */
export const ErrorMessages = observer(function ErrorMessages() {
  const { articleStore, draftsStore } = useRootStore()
  const messages = [
    articleStore.error,
    draftsStore.saveFailed &&
      'The last changes could not be saved. Keep this page open, it is tried again in a few seconds.',
    draftsStore.requestFailed && 'That could not be saved. Try again.',
    draftsStore.conflict === 'changed' &&
      'This draft was changed in another window, so your last changes were not saved. Reload the page to see the current version.',
    draftsStore.conflict === 'deleted' &&
      'This draft was deleted, so your changes can no longer be saved.',
  ].filter(Boolean)

  return messages.map((message) => (
    <p
      key={String(message)}
      role="alert"
      className="border-b bg-destructive/10 px-3 py-2 text-sm text-destructive"
    >
      {message}
    </p>
  ))
})
