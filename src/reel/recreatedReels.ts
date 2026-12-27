import type { ExampleReel } from './exampleReels'

// Recreations of published Reels use other people's photos and texts. They are only for our own
// review, so they live in the git-ignored folder "local". Without it these lists are empty.
type Module = Partial<Record<'recreatedReels' | 'otherReels' | 'demoReels', ExampleReel[]>>
const modules = Object.values(
  import.meta.glob<Module>(
    ['../../local/reels.ts', '../../local/effects.ts', '../../local/others.ts'],
    { eager: true },
  ),
)

/** Published posts of The Pioneer as Reels, with the same words and pictures. */
export const pioneerReels = modules.flatMap(({ recreatedReels = [] }) => recreatedReels)
/** Reels of other publishers with their own story and look. */
export const otherReels = modules.flatMap(({ otherReels = [] }) => otherReels)
/** Our own effects on real photos. They follow no published Reel. */
export const demoReels = modules.flatMap(({ demoReels = [] }) => demoReels)
