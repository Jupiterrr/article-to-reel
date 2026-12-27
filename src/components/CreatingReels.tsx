import { observer } from 'mobx-react-lite'
import { useState, type CSSProperties, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { coverFrom } from '../reel/cover'
import type { StoredArticle } from '../storage/types'
import { describeStep } from '../stores/GenerationStore'
import { useRootStore } from '../stores/RootStoreProvider'
import { ReelCover } from './ReelCover'
import './creatingReels.css'

/** Widths of the lines on the sheet, in percent. */
const LINES = [100, 92, 97, 60, 100, 88, 95, 72]

/** Before the Reels are planned: light moves over the article, line by line. */
export function ReadingArticle({ title, text }: { title: string; text: string }) {
  // The page changes after the import. The animation goes on where it was.
  const [elapsed] = useState(() => performance.now())

  return (
    <Stage title={title} text={text}>
      <div
        aria-hidden="true"
        className="creating-sheet"
        style={{ '--elapsed': `${-elapsed}ms` } as CSSProperties}
      >
        <div className="creating-picture" />
        {LINES.map((width, i) => (
          <div
            key={i}
            className="creating-line"
            style={{ width: `${width}%`, '--i': i } as CSSProperties}
          />
        ))}
      </div>
    </Stage>
  )
}

/** One card per planned Reel. Each says what is happening and turns into the cover when it is ready. */
export const CreatingReels = observer(function CreatingReels(props: {
  stored: StoredArticle
  onShow: () => void
}) {
  const { stored, onShow } = props
  const { generationStore } = useRootStore()
  const { id: articleId, plan, suggestions, pictures } = stored
  const ready = suggestions.length
  const middle = (plan.length - 1) / 2

  return (
    <Stage
      title={ready < plan.length ? `Creating ${plan.length} Reels` : 'Your Reels are ready'}
      text={ready ? `${ready} of ${plan.length} ready` : 'This takes a minute or two.'}
      action={
        <Button
          variant="outline"
          onClick={onShow}
          // Keeps its place, so nothing jumps when it appears.
          className={cn(
            'transition-opacity duration-500',
            (!ready || ready === plan.length) && 'invisible opacity-0',
          )}
        >
          Show finished Reels
        </Button>
      }
    >
      <ol
        aria-label="Reels in the making"
        className="creating-cards"
        style={{ '--count': plan.length } as CSSProperties}
      >
        {plan.map(({ id }, i) => {
          const suggestion = suggestions.find((made) => made.id === id)
          const work = generationStore.workOn(articleId, id)
          return (
            <li
              key={id}
              className="creating-card"
              style={{ '--i': i, '--from-middle': i - middle } as CSSProperties}
            >
              <div className={cn('creating-reel', suggestion && 'is-ready')}>
                <div aria-hidden="true" className="creating-blank">
                  <span />
                  <span />
                </div>
                {suggestion && (
                  <div className="creating-cover">
                    <ReelCover
                      cover={suggestion.cover ?? coverFrom(suggestion.scenes)}
                      pictures={pictures}
                    />
                  </div>
                )}
              </div>
              <Fading
                text={
                  suggestion ? 'Ready' : work?.failure ? 'Did not work' : work ? describeStep(work) : ''
                }
                className={cn(
                  'mt-3 h-8 text-center text-xs leading-4 text-balance text-muted-foreground',
                  suggestion && 'font-medium text-primary',
                  work?.failure && 'text-destructive',
                )}
              />
            </li>
          )
        })}
      </ol>
    </Stage>
  )
})

function Stage(props: { title: string; text: string; action?: ReactNode; children: ReactNode }) {
  const { title, text, action, children } = props
  return (
    <main className="@container relative grid min-h-0 flex-1 place-content-center justify-items-center overflow-hidden bg-panel p-6">
      <div aria-hidden="true" className="creating-glow" />
      <div className="relative grid h-72 place-items-center">{children}</div>
      <div className="relative mt-6 grid justify-items-center gap-1.5 text-center">
        <Fading text={title} className="text-2xl font-semibold tracking-tight" />
        <Fading text={text} className="text-muted-foreground tabular-nums" />
        <div className="mt-3 h-9">{action}</div>
      </div>
    </main>
  )
}

/** Fades in every time the text changes. */
function Fading({ text, className }: { text: string; className: string }) {
  return (
    <p key={text} className={cn('animate-in duration-500 fade-in motion-reduce:animate-none', className)}>
      {text}
    </p>
  )
}
