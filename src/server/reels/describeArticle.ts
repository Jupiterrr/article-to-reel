import { isPicture, type Article } from '../../shared/article'

/** The article as the AI sees it: one line per block, starting with the block's ID. */
export function describeArticle({ title, blocks }: Article) {
  const lines = blocks.map((block) =>
    isPicture(block)
      ? `[${block.id}] (${block.type}) ${block.caption || 'no caption'}`
      : `[${block.id}] ${block.type === 'paragraph' ? '' : `(${block.type}) `}${block.text}`,
  )
  return `<article title="${title}">\n${lines.join('\n')}\n</article>`
}
