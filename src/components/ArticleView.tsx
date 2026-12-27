import { isPicture, type Article, type PictureBlock, type TextBlock } from '../article/article'
import type { Picture } from '../reel/format'

/** The imported article with the IDs that scenes refer to. */
export function ArticleView({ article, pictures }: { article: Article; pictures: Picture[] }) {
  const pictureCount = article.blocks.filter(isPicture).length

  return (
    <article aria-label="Article" className="min-h-0 flex-1 overflow-y-auto bg-panel">
      <div className="mx-auto max-w-2xl px-6 py-8" lang="de">
        <h2 className="text-2xl font-semibold tracking-tight text-balance">{article.title}</h2>
        <p lang="en" className="mt-2 mb-8 text-sm text-muted-foreground">
          {article.blocks.length - pictureCount} text blocks, {pictureCount} pictures and charts
        </p>
        {article.blocks.map((block) => (
          <div key={block.id} className="mb-4 grid grid-cols-[3rem_minmax(0,1fr)]">
            <span className="pt-1 text-xs text-muted-foreground tabular-nums">{block.id}</span>
            {isPicture(block) ? (
              <PictureFigure block={block} url={pictures.find(({ id }) => id === block.id)?.url} />
            ) : (
              <TextContent block={block} />
            )}
          </div>
        ))}
      </div>
    </article>
  )
}

function TextContent({ block: { type, text } }: { block: TextBlock }) {
  switch (type) {
    case 'heading':
      return <h3 className="mt-4 text-lg font-semibold">{text}</h3>
    case 'quote':
      return <blockquote className="border-l-2 border-primary pl-4 text-lg">{text}</blockquote>
    case 'list-item':
      return (
        <p className="pl-4 leading-relaxed before:-ml-4 before:mr-2.5 before:content-['•']">
          {text}
        </p>
      )
    case 'paragraph':
      return <p className="leading-relaxed">{text}</p>
  }
}

function PictureFigure({ block, url }: { block: PictureBlock; url?: string }) {
  const { type, caption, credit, width, height } = block
  return (
    <figure>
      <img
        src={url || undefined}
        alt={caption}
        width={width}
        height={height}
        className="h-auto max-h-96 w-auto max-w-full rounded-lg"
      />
      <figcaption className="mt-2 text-sm text-muted-foreground">
        {caption} {credit && `© ${credit}`}
        {type === 'photo' && !credit && (
          <span lang="en" className="text-amber-800">
            No source given. Check the rights before using it.
          </span>
        )}
      </figcaption>
    </figure>
  )
}
