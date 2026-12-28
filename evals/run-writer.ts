// Makes Reels the way the app does: plan, write, check, correct. Only pictures and voices are left
// out. Every version is saved with the problems found in it, for counting and for reading.
import { models } from '../src/server/platform/model.server'
import { reelForms, type Angle, type ReelForm } from '../src/shared/angle'
import { findAngles } from '../src/server/reels/plan/findAngles'
import { formOf } from '../src/server/reels/formGuide'
import type { Problem, Version } from '../src/server/reels/review/reviewOutline'
import { splitStories } from '../src/shared/stories'
import { finalVersion, makeReel } from './makeReel'
import { inParallel, loadArticles, options, readJson, save, share } from './shared'

const AT_ONCE = 3 // More would reserve too much credit at once

const { articles: folder, only, reels, plans: saved, out, model, checker } = options()

// Of a briefing, the main article, which is what the app offers first.
const articles = loadArticles(folder, only).map(({ name, article }) => ({
  name,
  article: splitStories(article)[0].article,
}))
const earlier = saved ? readJson<{ article: string; angle: Angle }[]>(saved) : null
const plans = await inParallel(articles, async ({ name, article }) => ({
  name,
  article,
  angles: earlier
    ? earlier.filter((reel) => reel.article === name).map(({ angle }) => angle)
    : await findAngles(article, models()),
}))
const jobs = plans.flatMap(({ angles, ...rest }) =>
  angles.slice(0, reels).map((angle) => ({ ...rest, angle })),
)

const results = await inParallel(
  jobs,
  async ({ name, article, angle }) => {
    const versions = await makeReel(article, angle, { model, checker })
    const found = versions.map(({ problems }) => problems.length).join(' → ')
    console.log(`  ${formOf(angle).padEnd(12)} ${found.padEnd(10)} ${name.slice(-40)}`)
    return { article: name, form: formOf(angle), angle, versions }
  },
  AT_ONCE,
)

/** What an editor would get at this point, and what is wrong with it. */
function count(versions: Version[]) {
  const badScenes = versions.map(
    ({ problems }) => new Set(problems.flatMap(({ scene }) => scene ?? [])).size,
  )
  const scenes = versions.reduce((sum, { outline }) => sum + outline.scenes.length, 0)
  const withProblem = (about: Problem['about']) =>
    versions.filter(({ problems }) => problems.some((problem) => problem.about === about)).length
  return `
  Reels without a problem      ${share(versions.filter(({ problems }) => !problems.length).length, versions.length)}
  Scenes with a problem        ${share(
    badScenes.reduce((sum, n) => sum + n, 0),
    scenes,
  )}
  Captions with a problem      ${share(withProblem('caption'), versions.length)}
  Problems of the whole Reel   ${share(withProblem('reel'), versions.length)}`
}

console.log(`
Writer ${model}, checker ${checker}
${results.length} Reels from ${plans.length} articles

First version${count(results.map(({ versions }) => versions[0]))}

After the corrections${count(results.map(({ versions }) => finalVersion(versions)))}

By form, first version without a problem`)
for (const form of Object.keys(reelForms) as ReelForm[]) {
  const ofForm = results.filter((result) => result.form === form)
  if (!ofForm.length) continue
  const good = ofForm.filter(({ versions }) => !versions[0].problems.length).length
  console.log(`  ${form.padEnd(12)} ${share(good, ofForm.length)}`)
}

save(out, results)
