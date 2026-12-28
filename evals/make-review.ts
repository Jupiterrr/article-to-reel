// Builds one HTML page on which a person confirms the expected answers of the checker test.
// Open the file in a browser.
import { parseArgs } from 'node:util'
import type { OutlineScene } from '../src/server/reels/outlineSchema'
import { isPicture } from '../src/shared/article'
import { loadArticles, readJson, save } from './shared'

type Case = {
  id: string
  article: string
  correct: boolean
  why?: string
  scene?: OutlineScene
  earlier?: string[]
  reel?: { scenes: OutlineScene[]; caption: string }
}

const { values } = parseArgs({
  options: {
    articles: { type: 'string', default: 'evals/articles' },
    cases: { type: 'string', multiple: true, default: ['evals/cases/seestadt.json'] },
    out: { type: 'string', default: 'evals/output/review.html' },
  },
})
const articles = new Map(loadArticles(values.articles).map((a) => [a.name, a.article]))

/** Adds the article's own words, so nobody has to search for them. */
function withSources(name: string, scene: OutlineScene) {
  const article = articles.get(name)
  const block = (id: string | null) => article?.blocks.find((b) => b.id === id)
  const picture = block(scene.pictureId)
  return {
    text: scene.layout === 'quote' ? `„${scene.text}“` : scene.text,
    speaker: scene.speaker,
    picture: picture && isPicture(picture) ? picture.caption || 'without caption' : null,
    sources: scene.sources.map((id) => {
      const source = block(id)
      return source ? (isPicture(source) ? source.caption : source.text) : `Unknown: ${id}`
    }),
  }
}

const cases = values.cases
  .flatMap((file) => readJson<Case[]>(file))
  .map(({ id, article, correct, why, scene, earlier, reel }) => ({
    id,
    title: articles.get(article)?.title,
    correct,
    why,
    earlier,
    scenes: (reel?.scenes ?? (scene ? [scene] : [])).map((s) => withSources(article, s)),
    caption: reel?.caption,
  }))

const data = JSON.stringify(cases).replaceAll('<', '\\u003c')

save(
  values.out,
  `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Eval review</title>
<style>
  :root { --line: #e4e4e7; --soft: #71717a; --accent: #6421c0 }
  * { box-sizing: border-box }
  body { font: 15px/1.5 system-ui, sans-serif; color: #18181b; background: #fafafa; margin: 0 }
  main { max-width: 960px; margin: auto; padding: 32px 20px 96px }
  h1 { font-size: 24px; margin: 0 0 4px }
  p { margin: 4px 0 } .soft, summary { color: var(--soft); font-size: 13px }
  .card { background: #fff; border: 1px solid var(--line); border-radius: 10px; padding: 16px; margin: 16px 0 }
  ol { padding-left: 20px; margin: 0 0 12px } li { margin-bottom: 8px }
  button { font: inherit; font-size: 14px; padding: 6px 12px; margin: 12px 6px 0 0; background: #fff; border: 1px solid var(--line); border-radius: 7px; cursor: pointer }
  button[aria-pressed=true] { background: var(--accent); border-color: var(--accent); color: #fff }
  footer { position: fixed; inset: auto 0 0; background: #fff; border-top: 1px solid var(--line); padding: 10px 20px; display: flex; gap: 16px; align-items: center; justify-content: center }
  footer button { margin: 0 }
</style>
<main>
  <h1>Eval review</h1>
  <p>Are these answers right? The checker is measured against them. If one is wrong, the score is wrong.</p>
  <p class="soft">Your choices are saved in this browser. Copy them at the end.</p>
  <section id="cases"></section>
</main>
<footer><span id="status"></span><button id="copy">Copy my answers</button></footer>
<script>
const cases = ${data}
const key = 'eval-review ' + location.pathname
const answers = JSON.parse(localStorage.getItem(key) || '{}')

const el = (tag, text, className) => Object.assign(document.createElement(tag), { textContent: text ?? '', className: className ?? '' })
const add = (parent, ...children) => (parent.append(...children.filter(Boolean)), parent)

function scenes(list, open) {
  return add(el('ol'), ...list.map((scene) => {
    const more = [scene.speaker, scene.picture && 'Picture: ' + scene.picture].filter(Boolean).join(' · ')
    const sources = add(el('details'), el('summary', 'In the article'), ...scene.sources.map((s) => el('p', s, 'soft')))
    sources.open = open
    return add(el('li'), el('div', scene.text), more && el('div', more, 'soft'), sources)
  }))
}

function choice(id, options) {
  const row = el('div')
  const buttons = options.map(([value, label]) => {
    const button = el('button', label)
    button.onclick = () => { answers[id] = value; localStorage.setItem(key, JSON.stringify(answers)); show(); status() }
    return [value, button]
  })
  const show = () => buttons.forEach(([value, button]) => button.setAttribute('aria-pressed', answers[id] === value))
  show()
  return add(row, ...buttons.map(([, button]) => button))
}

add(document.querySelector('#cases'),
  ...cases.map((test) => add(el('div', '', 'card'), el('p', test.title, 'soft'),
    test.earlier?.length && el('p', 'Before it: ' + test.earlier.join(' / '), 'soft'),
    scenes(test.scenes, test.scenes.length === 1), test.caption && el('p', 'Caption: ' + test.caption),
    add(el('p'), el('strong', test.correct ? 'Expected: fine' : 'Expected: mistake. '), test.why ?? ''),
    choice('case ' + test.id, [['agree', 'I agree'], ['disagree', 'I disagree'], ['unsure', 'Depends']]))))

function status() {
  const done = cases.filter(({ id }) => answers['case ' + id]).length
  document.querySelector('#status').textContent = done + ' of ' + cases.length + ' answered'
}
status()
document.querySelector('#copy').onclick = async ({ target }) => {
  await navigator.clipboard.writeText(JSON.stringify(answers, null, 2))
  target.textContent = 'Copied'
}
</script>
</html>
`,
)
console.log(`${cases.length} answers to review: ${values.out}`)
