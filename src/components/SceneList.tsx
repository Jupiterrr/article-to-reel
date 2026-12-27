import {
  BarChart3,
  Columns2,
  FileText,
  Flag,
  Hash,
  Info,
  LayoutGrid,
  ListOrdered,
  ListTree,
  MapPin,
  Megaphone,
  MessageSquareQuote,
  Plus,
  Quote,
  Type,
  Video,
  type LucideIcon,
} from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { mainText, pictureOf, sceneTypes, type SceneType } from '../reel/format'
import { useRootStore } from '../stores/RootStoreProvider'

const typeIcons: Record<SceneType, LucideIcon> = {
  opener: Megaphone,
  fact: Type,
  steps: ListTree,
  number: Hash,
  quote: Quote,
  'bar-chart': BarChart3,
  'list-item': ListOrdered,
  context: Info,
  'two-pictures': Columns2,
  document: FileText,
  'on-camera': Video,
  soundbite: MessageSquareQuote,
  labels: MapPin,
  end: Flag,
}

const itemClass =
  'flex w-full items-center gap-3 rounded-lg border border-transparent p-2 text-left text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:border-primary/30 aria-pressed:bg-accent'

/** The overview of the whole Reel, then its scenes. */
export const SceneList = observer(function SceneList() {
  const { reelStore, uiStore } = useRootStore()

  return (
    <section aria-label="Parts of the Reel" className="overflow-y-auto border-r bg-panel p-2">
      <button
        type="button"
        aria-pressed={!uiStore.selectedScene}
        onClick={() => uiStore.select(null)}
        className={cn(itemClass, 'mb-1')}
      >
        <span className="grid h-14 w-8 shrink-0 place-items-center rounded border bg-background text-primary">
          <LayoutGrid size={14} />
        </span>
        <span>
          <span className="block font-medium">Overview</span>
          <span className="text-xs text-muted-foreground">
            Whole Reel, {reelStore.totalSeconds} s
          </span>
          {reelStore.problems.length > 0 && (
            <span className="block text-xs font-medium text-amber-800">Needs review</span>
          )}
        </span>
      </button>
      <ol aria-label="Scenes" className="flex flex-col gap-1 border-t pt-1">
        {reelStore.timedScenes.map(({ scene, seconds }, index) => {
          const Icon = typeIcons[scene.type]
          const picture = pictureOf(scene, reelStore.pictures)
          return (
            <li key={scene.id}>
              <button
                type="button"
                aria-pressed={scene.id === uiStore.selectedSceneId}
                onClick={() => uiStore.select(scene.id)}
                className={itemClass}
              >
                <span className="relative grid h-14 w-8 shrink-0 place-items-center overflow-hidden rounded bg-primary text-white">
                  {picture && (
                    <img
                      src={picture.url}
                      alt=""
                      className="absolute inset-0 size-full object-cover"
                    />
                  )}
                  <Icon size={14} className="relative" />
                </span>
                <span className="min-w-0">
                  <span className="line-clamp-2">
                    {index + 1}. {mainText(scene) || 'No text yet'}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {sceneTypes[scene.type]}, {seconds} s
                  </span>
                  {scene.review && (
                    <span className="block text-xs font-medium text-amber-800">Needs review</span>
                  )}
                </span>
              </button>
            </li>
          )
        })}
      </ol>
      <Button variant="ghost" className="mt-2 w-full" onClick={() => reelStore.addScene()}>
        <Plus size={16} /> Add scene
      </Button>
    </section>
  )
})
