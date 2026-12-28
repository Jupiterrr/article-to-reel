import { describe, expect, test } from 'bun:test'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import { openArticle } from '../src/pdf-import/openArticle'
import { ImportError, type PdfProblem } from '../src/pdf-import/pdfProblems'
import { fixture, readPdf } from './readPdf'

const problemOf = (reading: Promise<unknown>) =>
  reading.then(
    () => null,
    (error) => (error instanceof ImportError ? error.problem : error),
  )

describe('a PDF that cannot be imported is refused', () => {
  const problems: [string, PdfProblem][] = [
    ['safari', 'unreadable'],
    ['firefox', 'unreadable'],
    ['scan', 'unreadable'],
    ['password', 'unreadable'],
    ['too-short', 'unreadable'],
    ['other-website', 'no-article'],
    ['no-title', 'no-article'],
  ]
  test.each(problems)('%s: %s', async (name, problem) => {
    expect(await problemOf(readPdf(fixture(name)))).toBe(problem)
  })

  test.each([
    ['an empty file', new Uint8Array()],
    ['a text file', new TextEncoder().encode('Kein PDF, nur Text.')],
  ])('%s', async (_, data) => {
    const loading = pdfjs.getDocument({ data, verbosity: 0 })
    expect(await problemOf(openArticle(loading.promise, pdfjs))).toBe('unreadable')
  })
})

test.each(['article', 'briefing'])('the %s saved with Chrome is read', async (name) => {
  expect((await readPdf(fixture(name))).blocks.length).toBeGreaterThan(5)
})
