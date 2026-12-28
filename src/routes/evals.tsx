import { createFileRoute, lazyRouteComponent, notFound } from '@tanstack/react-router'

/** The human eval. Only in development: the build leaves out the page and its server functions. */
export const Route = createFileRoute('/evals')({
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound()
  },
  component: import.meta.env.DEV
    ? lazyRouteComponent(() => import('../components/EvalsPage'), 'EvalsPage')
    : undefined,
})
