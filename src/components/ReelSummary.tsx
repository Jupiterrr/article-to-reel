import { pictureOf, timeScenes, type Picture, type Scene } from '../reel/format'

/** Small preview, title, length and number of scenes, for lists of Reels. */
export function ReelSummary(props: {
  title: string
  scenes: Scene[]
  pictures: Picture[]
  note?: string
}) {
  const { title, scenes, pictures, note } = props
  const seconds = timeScenes(scenes).reduce((sum, timed) => sum + timed.seconds, 0)
  const picture = scenes[0] && pictureOf(scenes[0], pictures)

  return (
    <span className="flex min-w-0 items-center gap-4">
      <span className="h-20 w-[45px] shrink-0 overflow-hidden rounded-md bg-primary">
        {picture && <img src={picture.url} alt="" className="size-full object-cover" />}
      </span>
      <span className="grid min-w-0 gap-1">
        <span className="line-clamp-2 font-medium">{title}</span>
        <span className="text-sm text-muted-foreground tabular-nums">
          {Math.round(seconds * 10) / 10} seconds · {scenes.length} {scenes.length === 1 ? 'scene' : 'scenes'}
        </span>
        {note && <span className="text-sm text-muted-foreground">{note}</span>}
      </span>
    </span>
  )
}
