import { enableStaticRendering } from 'mobx-react-lite'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { RootStore } from './RootStore'

// On the server, observer components render once and must not keep subscriptions.
enableStaticRendering(typeof window === 'undefined')

const RootStoreContext = createContext<RootStore | null>(null)

export function RootStoreProvider({ children }: { children: ReactNode }) {
  // Created inside React, not at module level, so server requests never share a store.
  const [rootStore] = useState(() => new RootStore())

  // Closing or reloading the page does not unmount the editor, and a save may still be running
  // after someone has left it.
  useEffect(() => {
    const { draftsStore } = rootStore
    const warn = (event: BeforeUnloadEvent) => {
      if (draftsStore.isSaving()) event.preventDefault()
    }
    const leave = () => draftsStore.leavePage()
    window.addEventListener('beforeunload', warn)
    window.addEventListener('pagehide', leave)
    return () => {
      window.removeEventListener('beforeunload', warn)
      window.removeEventListener('pagehide', leave)
    }
  }, [rootStore])

  return <RootStoreContext value={rootStore}>{children}</RootStoreContext>
}

export function useRootStore() {
  const rootStore = useContext(RootStoreContext)
  if (!rootStore) {
    throw new Error('useRootStore must be used inside RootStoreProvider')
  }
  return rootStore
}
