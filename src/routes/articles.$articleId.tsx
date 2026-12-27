import { createFileRoute } from '@tanstack/react-router'
import { ArticlePage } from '../components/ArticlePage'

export const Route = createFileRoute('/articles/$articleId')({
  component: ArticleRoute,
})

function ArticleRoute() {
  const { articleId } = Route.useParams()
  return <ArticlePage key={articleId} articleId={articleId} />
}
