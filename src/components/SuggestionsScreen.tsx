import { LoaderCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** The page around the suggestions. It looks the same from the import to the finished Reels. */
export function SuggestionsScreen(props: {
  title: ReactNode
  /** What is being done, or what there is. */
  status: ReactNode
  isBusy?: boolean
  back?: ReactNode
  actions?: ReactNode
  children: ReactNode
}) {
  const { title, status, isBusy, back, actions, children } = props

  return (
    <div className="flex h-dvh min-h-0 min-w-[900px] flex-col bg-background">
      <header className="flex items-center gap-3 border-b px-3 py-2">
        {back}
        <div className="min-w-0">
          <h1 lang="de" className="truncate text-lg leading-tight font-semibold tracking-tight">
            {title}
          </h1>
          <p
            aria-live="polite"
            className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground tabular-nums"
          >
            {isBusy && <LoaderCircle size={14} className="shrink-0 animate-spin text-primary" />}
            {status}
          </p>
        </div>
        <div className="ml-auto shrink-0">{actions}</div>
      </header>
      {children}
    </div>
  )
}

/** On the left the list of Reels, on the right the preview. */
export const suggestionsGrid =
  '@container-size grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_clamp(280px,26vw,400px)] overflow-y-auto bg-panel'

export const listClass = 'grid min-w-0 content-start gap-8 p-6'

export const rowClass = 'grid min-w-0 gap-3 rounded-xl border bg-background p-3'

/** Stays in place while the left side scrolls. */
export function PreviewPane({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    <aside
      aria-label="Preview"
      className="@container sticky top-0 flex h-[100cqh] flex-col gap-3 border-l bg-background p-4"
    >
      {children}
      <div className="flex min-h-8 flex-col justify-end">{footer}</div>
    </aside>
  )
}

/** Stands where the phone will be. */
export function PhonePlaceholder(props: { className: string; children?: ReactNode }) {
  return (
    <div className="@container-size grid min-h-0 flex-1 place-content-center" aria-hidden="true">
      <div
        className={cn(
          props.className,
          'grid aspect-[9/16] w-[min(100cqw,56.25cqh)] place-content-center rounded-3xl',
        )}
      >
        {props.children}
      </div>
    </div>
  )
}

const barClass = 'animate-pulse rounded-lg bg-foreground/8 motion-reduce:animate-none'

/** The empty places of the screens to come. */
export function ScreensSkeleton({ columns }: { columns: number }) {
  return (
    <div
      aria-hidden="true"
      className="grid gap-2"
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
    >
      {Array.from({ length: columns }, (_, i) => (
        <div
          key={i}
          className={cn(barClass, 'aspect-[9/16] rounded-xl')}
          style={{ animationDelay: `${i * 150}ms` }}
        />
      ))}
    </div>
  )
}

/** The list while a stored article is loaded. */
export function SuggestionsSkeleton() {
  return (
    <main className={suggestionsGrid}>
      <div className={listClass}>
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} aria-hidden="true" className={rowClass}>
            <div className="grid gap-2 p-1">
              <div className={cn(barClass, 'h-5 w-64')} />
              <div className={cn(barClass, 'h-4 w-96')} />
            </div>
            <ScreensSkeleton columns={7} />
          </div>
        ))}
      </div>
      <PreviewPane>
        <PhonePlaceholder className={barClass} />
      </PreviewPane>
    </main>
  )
}
