// Reads article PDFs with the app's own import and saves them as JSON.
// Frozen on purpose: a later change to the import must not shift the IDs the test cases point to.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import { readArticle } from '../src/pdf-import/readArticle'

const [target, ...files] = process.argv.slice(2)
if (!target || !files.length) {
  console.error('Usage: npx tsx evals/import-articles.ts <output folder> <file.pdf …>')
  process.exit(1)
}

mkdirSync(target, { recursive: true })
for (const file of files) {
  const data = new Uint8Array(readFileSync(file))
  const pdf = await pdfjs.getDocument({ data, verbosity: 0 }).promise
  const { article } = await readArticle(pdf, pdfjs)
  writeFileSync(join(target, `${basename(file, '.pdf')}.json`), JSON.stringify(article, null, 2))
  console.log(`${article.blocks.length} blocks  ${article.title}`)
}
