import { createFileRoute } from '@tanstack/react-router'
import { ExamplesPage } from '../components/ExamplesPage'

/** What the page shows. It is in the URL, so back, forward, reload and shared links work. */
type Search = { view?: 'effects'; id?: string }

export const Route = createFileRoute('/examples')({
  validateSearch: ({ view, id }: Record<string, unknown>): Search => ({
    view: view === 'effects' ? view : undefined,
    id: typeof id === 'string' ? id : undefined,
  }),
  component: ExamplesRoute,
})

function ExamplesRoute() {
  const { view = 'reels', id } = Route.useSearch()
  return <ExamplesPage view={view} id={id} />
}
