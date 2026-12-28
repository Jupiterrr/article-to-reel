import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist'
import type { Article, Block, TextBlock } from '../shared/article'

type PdfTools = Pick<typeof import('pdfjs-dist'), 'OPS' | 'Util'>

/** Where a picture's pixels are inside the PDF. */
export type PictureSource = { blockId: string; page: number; name: string }

type Text = { text: string; y: number; size: number }
type RawText = Text & { kind: 'title' | TextBlock['type']; level?: number }
type RawImage = {
  kind: 'image'
  name: string
  y: number
  bottom: number
  width: number
  height: number
}
type RawPage = { texts: RawText[]; images: RawImage[]; captions: Text[]; other: Text[] }

type TreeNode = { role?: string; type?: string; id?: string; children?: TreeNode[] }

const blockRoles: Record<string, RawText['kind']> = {
  H1: 'title',
  H2: 'heading',
  H3: 'heading',
  H4: 'heading',
  P: 'paragraph',
  LI: 'list-item',
  BlockQuote: 'quote',
}

// The website adds these after the article.
const endOfArticle =
  /^(Autor(en|in|innen)?( Alle Events.*)?|(Artikel|Briefing) verschenken|Empfehlen Sie uns weiter)$/
// Labels of a rotating banner, for example "Alle Events, für immer Alle Events, für immer".
const repeatedLabel = / ?(.{12,}) \1$/

const MIN_PICTURE_WIDTH = 200 // in PDF points; icons, portraits and signatures are smaller

/**
 * Reads the text and the pictures of an article that was saved as PDF from thepioneer.de.
 * The PDF's own tags give the text order. Pictures are placed by their position,
 * because charts are not tagged.
 */
export async function readArticle(pdf: PDFDocumentProxy, tools: PdfTools) {
  const pages: RawPage[] = []
  for (let number = 1; number <= pdf.numPages; number++) {
    pages.push(await readPage(await pdf.getPage(number), tools))
  }

  const bodySize = mostCommonSize(pages.flatMap(({ texts }) => texts))
  const titleText = pages[0]?.texts.find(({ kind }) => kind === 'title')
  if (!titleText) throw new Error('No title found')

  const blocks: Block[] = []
  const sources: PictureSource[] = []
  let textCount = 0
  let pictureCount = 0

  const addText = (type: TextBlock['type'], text: string, level?: number) =>
    blocks.push({ id: `p${++textCount}`, type, text, ...(level && { level }) })

  pageLoop: for (const [pageIndex, page] of pages.entries()) {
    let isFirstText = true
    // Text that may turn out to be the title of a chart right below it.
    let chartTitle: string[] = []
    const flushChartTitle = () => {
      chartTitle.forEach((text) => addText('paragraph', text))
      chartTitle = []
    }

    for (const item of inReadingOrder(page)) {
      // Everything above the title is the page header.
      if (pageIndex === 0 && item.y < titleText.y) continue

      if (item.kind === 'image') {
        const caption = captionBelow(item, page.captions)
        const isChart = !caption && chartTitle.length > 0
        if (!isChart) flushChartTitle()
        const [text = '', credit = ''] = (caption || chartTitle.join('. ')).split(/\s*©\s*/)
        const id = `img${++pictureCount}`
        const { width, height } = item
        blocks.push({ id, type: isChart ? 'chart' : 'photo', caption: text, credit, width, height })
        sources.push({ blockId: id, page: pageIndex + 1, name: item.name })
        chartTitle = []
        continue
      }

      if (item.kind === 'title') {
        const teaser = page.other.find(({ y, text }) => y > item.y && text.length > 60)
        if (teaser) addText('paragraph', teaser.text)
        continue
      }

      if (endOfArticle.test(item.text)) break pageLoop
      const type = textType(item, bodySize)
      // The label can be stuck to the end of a real paragraph, so only the label goes.
      item.text = item.text.replace(repeatedLabel, '')
      if (!item.text) continue

      const last = blocks.at(-1)
      if (isFirstText && last?.type === type && isCutOff(last) && item.level !== 2) {
        last.text = joinLines(last.text, item.text)
      } else if (type !== 'heading' && isChartText(item, bodySize, page)) {
        chartTitle.push(item.text)
      } else {
        flushChartTitle()
        addText(type, item.text, item.level)
      }
      isFirstText = false
    }
    flushChartTitle()
  }

  // A heading without text below it is a link to another article.
  while (blocks.at(-1)?.type === 'heading') blocks.pop()

  const article: Article = { title: titleText.text, blocks }
  return { article, sources }
}

async function readPage(page: PDFPageProxy, { OPS, Util }: PdfTools): Promise<RawPage> {
  const pageHeight = page.view[3]
  const result: RawPage = { texts: [], images: [], captions: [], other: [] }

  // Text pieces, grouped by the ID that connects them to the tags.
  const pieces = new Map<string, { str: string; hasEOL: boolean; y: number; size: number }[]>()
  const openIds: (string | null)[] = []
  const { items } = await page.getTextContent({ includeMarkedContent: true })
  for (const item of items) {
    if ('str' in item) {
      const id = openIds.findLast(Boolean)
      if (!id) continue
      if (!pieces.has(id)) pieces.set(id, [])
      const [, , , size, , baseline] = item.transform
      pieces.get(id)!.push({
        str: item.str,
        hasEOL: item.hasEOL,
        y: pageHeight - baseline,
        size: Math.abs(size),
      })
    } else if (item.type === 'endMarkedContent') openIds.pop()
    else openIds.push(item.id ?? null)
  }

  const collect = (node: TreeNode): Text | null => {
    const found = contentIds(node).flatMap((id) => pieces.get(id) ?? [])
    const text = found.reduce((all, { str, hasEOL }) => all + str + (hasEOL ? '\n' : ''), '')
    const visible = found.find(({ str }) => str.trim())
    if (!visible) return null
    const [first, ...rest] = text.split('\n')
    return { text: tidy(rest.reduce(joinLines, first)), y: visible.y, size: visible.size }
  }

  const visit = (node: TreeNode) => {
    const kind = blockRoles[node.role ?? '']
    if (node.role === 'Figure' || kind || node.type === 'content') {
      const text = collect(node)
      if (!text) return
      if (node.role === 'Figure') result.captions.push(text)
      else if (kind) result.texts.push({ ...text, kind, level: headingLevel(node.role) })
      else result.other.push(text)
      return
    }
    node.children?.forEach(visit)
  }
  const tree = (await page.getStructTree()) as TreeNode | null
  if (tree) visit(tree)

  // Follow the drawing commands to learn where each picture ends up on the page.
  const { fnArray, argsArray } = await page.getOperatorList()
  let matrix = [1, 0, 0, 1, 0, 0]
  const saved: number[][] = []
  fnArray.forEach((command, i) => {
    const args = argsArray[i]
    if (command === OPS.save) saved.push(matrix)
    else if (command === OPS.restore) matrix = saved.pop() ?? matrix
    else if (command === OPS.transform) matrix = Util.transform(matrix, args)
    else if (command === OPS.paintFormXObjectBegin) {
      saved.push(matrix)
      if (args[0]) matrix = Util.transform(matrix, args[0])
    } else if (command === OPS.paintFormXObjectEnd) matrix = saved.pop() ?? matrix
    else if (command === OPS.paintImageXObject) {
      const [a, b, c, d, left, bottom] = matrix
      const top = Math.max(bottom, bottom + b + d)
      const drawnWidth = Math.abs(a + c)
      if (drawnWidth < MIN_PICTURE_WIDTH || left < 0) return
      const [name, width, height] = args as [string, number, number]
      result.images.push({
        kind: 'image',
        name,
        width,
        height,
        y: pageHeight - top,
        bottom: pageHeight - Math.min(bottom, bottom + b + d),
      })
    }
  })
  return result
}

/** Keeps the text order of the PDF and puts each picture before the first text below it. */
function inReadingOrder({ texts, images }: RawPage) {
  const waiting = [...images].sort((a, b) => a.y - b.y)
  const ordered: (RawText | RawImage)[] = []
  for (const text of texts) {
    while (waiting.length && waiting[0].y < text.y) ordered.push(waiting.shift()!)
    ordered.push(text)
  }
  return [...ordered, ...waiting]
}

const headingLevel = (role = '') => Number(role.match(/^H([2-4])$/)?.[1]) || undefined

function contentIds(node: TreeNode): string[] {
  if (node.role === 'Lbl') return [] // The bullet of a list
  if (node.type === 'content' && node.id) return [node.id]
  return node.children?.flatMap(contentIds) ?? []
}

function captionBelow(image: RawImage, captions: Text[]) {
  return captions.find(({ y }) => y > image.bottom - 10 && y < image.bottom + 60)?.text ?? ''
}

function textType({ kind, text, size }: RawText, bodySize: number): TextBlock['type'] {
  if (kind === 'title') return 'heading'
  // Briefings number their points: "#1 …" is a heading, although the PDF calls it a paragraph.
  if (/^#\d+\s/.test(text) && text.length < 120) return 'heading'
  // Some exports do not tag quotes. They are set clearly larger than the body text.
  if (kind === 'paragraph' && size > bodySize * 1.35 && size < bodySize * 1.45) return 'quote'
  return kind
}

/** Titles and subtitles of charts differ in size from the body text and stand above a picture. */
function isChartText({ kind, size, y }: RawText, bodySize: number, page: RawPage) {
  return (
    kind === 'paragraph' &&
    Math.abs(size - bodySize) > 0.4 &&
    page.images.some((image) => image.y > y - 5 && image.y - y < 90)
  )
}

/** The paragraph was cut by the end of a page. */
const isCutOff = (block: Block) => 'text' in block && !/[.!?:…][“”"‘’')\]]*$/.test(block.text)

function joinLines(start: string, next: string) {
  const isSplitWord = /\S[-‑]$/.test(start) && !/^(und|oder|bis|sowie|&)\b/.test(next)
  return isSplitWord ? start + next : `${start} ${next}`
}

const tidy = (text: string) =>
  text.replaceAll('\u00ad', '').replaceAll('‑', '-').replace(/\s+/g, ' ').trim()

function mostCommonSize(texts: Text[]) {
  const letters = new Map<number, number>()
  for (const { size, text } of texts) letters.set(size, (letters.get(size) ?? 0) + text.length)
  return [...letters].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0
}
