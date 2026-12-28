import type { PDFDocumentProxy } from 'pdfjs-dist'
import { ImportError } from './pdfProblems'
import { readArticle } from './readArticle'

const MIN_LETTERS = 200 // A scan can still have a date or a page number as text.
const MIN_WORDS = 50

type TreeNode = { role?: string; children?: TreeNode[] }

/**
 * Opens a PDF and reads its article. Only PDFs of Pioneer articles saved with Chrome can be read
 * exactly, so every other PDF is refused instead of being read wrongly.
 */
export async function openArticle(
  opening: Promise<PDFDocumentProxy>,
  tools: Parameters<typeof readArticle>[1],
) {
  const pdf = await opening.catch((error) => {
    throw new ImportError('unreadable', 'Damaged, protected or not a PDF', { cause: error })
  })
  await checkPdf(pdf)
  const result = await readArticle(pdf, tools).catch((error) => {
    throw new ImportError('unreadable', 'Reading failed', { cause: error })
  })
  const text = result.article.blocks.map((block) => ('text' in block ? block.text : '')).join(' ')
  if (text.split(/\s+/).filter(Boolean).length < MIN_WORDS) {
    throw new ImportError('unreadable', 'Almost no article text')
  }
  return result
}

async function checkPdf(pdf: PDFDocumentProxy) {
  const roles = new Set<string>()
  let hasTitle = false
  let isFromPioneer = false
  let letters = 0

  for (let number = 1; number <= pdf.numPages; number++) {
    const page = await pdf.getPage(number)
    const found = rolesIn((await page.getStructTree()) as TreeNode | null)
    found.forEach((role) => roles.add(role))
    if (number === 1) hasTitle = found.includes('H1')
    const { items } = await page.getTextContent()
    for (const item of items) if ('str' in item) letters += item.str.trim().length
    isFromPioneer ||= (await page.getAnnotations()).some(({ url }) => isPioneerLink(url))
  }

  if (letters < MIN_LETTERS && !hasTitle) throw new ImportError('unreadable', 'No text, maybe a scan')
  // Chrome marks what is a heading and what is a paragraph. Other browsers can leave this out.
  if (!roles.has('P') && !roles.has('H1')) throw new ImportError('unreadable', 'No tags')
  if (!isFromPioneer) throw new ImportError('no-article', 'No link to thepioneer.de')
  if (!hasTitle) throw new ImportError('no-article', 'No title')
}

const rolesIn = (node: TreeNode | null): string[] =>
  node ? [node.role ?? '', ...(node.children ?? []).flatMap(rolesIn)] : []

function isPioneerLink(url?: string) {
  return URL.canParse(url ?? '') && /(^|\.)thepioneer\.de$/.test(new URL(url!).hostname)
}
