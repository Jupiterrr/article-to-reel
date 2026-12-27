import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** A screen as large as fits. Sizes inside are in cqw, percent of its width. */
export function Phone(props: { label: string; hasLabel?: boolean; children: ReactNode }) {
  const { label, hasLabel = true, children } = props
  return (
    <figure aria-label={label} className="flex min-h-0 flex-1 flex-col gap-2">
      {hasLabel && (
        <figcaption className="text-center text-sm text-muted-foreground @max-2xl:hidden">
          {label}
        </figcaption>
      )}
      <div className="@container-size grid min-h-0 flex-1 place-content-center">
        <div className="@container aspect-[9/16] w-[min(100cqw,56.25cqh)] overflow-hidden rounded-3xl bg-white text-[#0f1419] shadow-sm">
          {children}
        </div>
      </div>
    </figure>
  )
}

export function Avatar({ account, className }: { account: string; className: string }) {
  return (
    <span
      className={cn(
        'grid shrink-0 place-items-center rounded-full bg-[#6421c0] font-bold text-white',
        className,
      )}
    >
      {account[0].toUpperCase()}
    </span>
  )
}
