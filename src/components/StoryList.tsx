import { Link } from '@tanstack/react-router'
import { ArrowRight, Newspaper } from 'lucide-react'
import { cn } from '@/lib/utils'
import { isMainStory, type StoryChoice } from '../article/stories'

export type ListedStory = StoryChoice & {
  pictureUrl: string | null
  /** The story is used already: it leads to its Reels instead. */
  articleId?: string | null
}

/** The stories of a briefing. One can be chosen. */
export function StoryList(props: {
  stories: ListedStory[]
  chosenId: string | null
  onChoose: (id: string) => void
  /** Someone went to the Reels of a story. */
  onLeave?: () => void
}) {
  const { stories, chosenId, onChoose, onLeave } = props

  return (
    <div role="radiogroup" aria-label="Stories" className="grid gap-2">
      {stories.map((story) =>
        story.articleId ? (
          <Link
            key={story.id}
            to="/articles/$articleId"
            params={{ articleId: story.articleId }}
            onClick={onLeave}
            className={cn(
              rowClass,
              'outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50',
            )}
          >
            <StoryRow story={story} />
            <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-primary">
              See Reels <ArrowRight size={14} />
            </span>
          </Link>
        ) : (
          <label
            key={story.id}
            className={cn(
              rowClass,
              'cursor-pointer hover:border-primary/40 has-focus-visible:ring-3 has-focus-visible:ring-ring/50',
              story.id === chosenId && 'border-primary bg-primary/5 hover:border-primary',
            )}
          >
            <StoryRow story={story} />
            <input
              type="radio"
              name="story"
              value={story.id}
              checked={story.id === chosenId}
              onChange={() => onChoose(story.id)}
              className="mr-1 size-4 shrink-0 accent-primary outline-none"
            />
          </label>
        ),
      )}
    </div>
  )
}

function StoryRow({ story: { id, title, teaser, words, pictureUrl } }: { story: ListedStory }) {
  return (
    <>
      {pictureUrl ? (
        <img src={pictureUrl} alt="" className="h-16 w-24 shrink-0 rounded-lg bg-muted object-cover" />
      ) : (
        <span className="grid h-16 w-24 shrink-0 place-content-center rounded-lg bg-muted text-muted-foreground">
          <Newspaper size={20} />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span lang="de" className="truncate font-medium">
            {title}
          </span>
          {isMainStory(id) && (
            <span className="shrink-0 rounded-md bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary">
              Main article
            </span>
          )}
        </span>
        <span lang="de" className="mt-0.5 line-clamp-1 text-sm text-muted-foreground">
          {teaser}
        </span>
        <span className="mt-0.5 block text-xs text-muted-foreground tabular-nums">{words} words</span>
      </span>
    </>
  )
}

const rowClass = 'flex min-w-0 items-center gap-4 rounded-xl border bg-background p-2.5'
