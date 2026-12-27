import { createFileRoute } from '@tanstack/react-router'
import { DraftsPage } from '../components/DraftsPage'

export const Route = createFileRoute('/')({
  component: DraftsPage,
})
