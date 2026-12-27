export type TextBlock = {
  /** Stays the same for the same PDF, so scenes and checks can point to it. */
  id: string
  type: 'heading' | 'paragraph' | 'quote' | 'list-item'
  text: string
  /** Only headings that the PDF tags as such. In a briefing, level 2 starts a new story. */
  level?: number
}

export type PictureBlock = {
  id: string
  type: 'photo' | 'chart'
  /** Caption of a photo, or title and subtitle of a chart. */
  caption: string
  credit: string
  width: number
  height: number
}

export type Block = TextBlock | PictureBlock

export type Article = {
  title: string
  /** Text and pictures in reading order. */
  blocks: Block[]
}

export const isPicture = (block: Block): block is PictureBlock =>
  block.type === 'photo' || block.type === 'chart'
