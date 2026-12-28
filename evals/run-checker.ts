// Shows the quality check scenes and Reels with known answers and counts what it gets wrong.
import { checkFacts } from '../src/server/reels/review/checkFacts'
import { checkOutline, checkScene } from '../src/server/reels/review/checkRules'
import type { OutlineScene } from '../src/server/reels/outlineSchema'
import { inParallel, loadArticles, options, readJson, save, share } from './shared'

type Case = {
  id: string
  article: string
  origin: 'invented mistake' | 'real AI output'
  correct: boolean
  mistake?: string
  why?: string
  /** Either one scene, with the scenes shown before it … */
  scene?: OutlineScene
  earlier?: string[]
  /** … or a whole Reel. */
  reel?: { scenes: OutlineScene[]; caption: string }
}

const { articles: folder, cases: file, runs, out, instructions, checker } = options()
const cases = readJson<Case[]>(file)
const articles = new Map(loadArticles(folder).map(({ name, article }) => [name, article]))
const jobs = cases.flatMap((test) => Array.from({ length: runs }, () => test))

const results = await inParallel(jobs, async (test) => {
  const article = articles.get(test.article)
  if (!article) throw new Error(`No article ${test.article}`)
  const { scene, earlier, reel } = test

  let rules: string[] = []
  if (scene) rules = checkScene(scene, article)
  if (reel) {
    const { general, scenes } = checkOutline({ story: '', ...reel }, article)
    rules = [...general, ...scenes.flat()]
  }

  // The AI also sees what already broke a rule, to learn what it catches on its own.
  const draft = reel ?? { scenes: scene ? [scene] : [], earlier }
  const { cost, ...facts } = await checkFacts(draft, article, { model: checker, instructions })
  const found = [...facts.scenes, ...(reel ? [facts.caption, facts.wholeReel] : [])].flatMap(
    (verdict) => (verdict?.mistake ? [`${verdict.mistake}: ${verdict.reason}`] : []),
  )

  return { ...test, rules, found, flagged: found.length + rules.length > 0, cost }
})

const wrong = results.filter(({ correct }) => !correct)
const right = results.filter(({ correct }) => correct)
const missed = wrong.filter(({ flagged }) => !flagged)
const falseAlarms = right.filter(({ flagged }) => flagged)

for (const { id, scene, why } of missed) {
  console.log(`MISSED       ${id}: ${scene?.text ?? 'whole Reel'}\n             ${why}`)
}
for (const { id, scene, rules, found } of falseAlarms) {
  console.log(`FALSE ALARM  ${id}: ${scene?.text ?? 'whole Reel'}`)
  for (const problem of [...rules, ...found]) console.log(`             ${problem}`)
}
console.log(`
${checker}, ${cases.length} cases${runs > 1 ? `, ${runs} runs each` : ''}
Mistakes caught   ${share(wrong.length - missed.length, wrong.length)}
  by rules alone  ${share(wrong.filter(({ rules }) => rules.length).length, wrong.length)}
  by AI alone     ${share(wrong.filter(({ found }) => found.length).length, wrong.length)}
False alarms      ${share(falseAlarms.length, right.length)}
Cost              $${results.reduce((sum, { cost }) => sum + cost, 0).toFixed(2)}`)

save(out, results)
