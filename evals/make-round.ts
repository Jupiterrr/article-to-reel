// Makes a round for the human eval: one complete Reel per article, with the steps of the app.
// Everything goes into evals/rounds/. The app and what it stores are not touched.
import { createHash } from 'node:crypto'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { parseArgs } from 'node:util'
import { formSchema, type Angle, type ReelForm } from '../src/shared/angle'
import { findAngles } from '../src/server/reels/plan/findAngles'
import { finishReel } from '../src/server/reels/design/finishReel'
import { formOf } from '../src/server/reels/formGuide'
import { models } from '../src/server/platform/model.server'
import { tidyOutline } from '../src/server/reels/write/tidyOutline'
import { isPicture } from '../src/shared/article'
import type { EvalArticle, EvalReel, Round } from '../src/shared/evalRound'
import { needsSpeech, spokenText, type Scene } from '../src/reel/format'
import { chosenVoice, speak } from '../src/server/speech/speak.server'
import { finalVersion, makeReel } from './makeReel'
import { readPdf, smallOnes, type Import } from './readPdf'
import { inParallel, readJson, save } from './shared'

const ROUNDS = 'evals/rounds'
/** Everything that decides what the AI is asked and what becomes of its answers. */
const PROMPTS = [
  'src/server/reels/plan',
  'src/server/reels/write',
  'src/server/reels/review',
  'src/server/reels/design',
  'src/server/reels/describeArticle.ts',
  'src/server/reels/formGuide.ts',
  'src/server/reels/outlineSchema.ts',
  'src/server/reels/styleGuide.ts',
  'src/server/chat',
  'src/server/articles/articleSchema.ts',
  'src/server/platform/explainError.ts',
  'src/server/platform/model.server.ts',
  'src/shared/angle.ts',
  'src/shared/chatSchema.ts',
  'src/stores/applyChanges.ts',
]
const AT_ONCE = 6

const { values: flags, positionals: files } = parseArgs({
  allowPositionals: true,
  options: {
    /** Only reads the PDFs, to see if everything is there before it costs something. */
    'no-ai': { type: 'boolean', default: false },
    /** Takes the articles and texts of an earlier round, so only pictures and look are new. */
    'texts-of': { type: 'string' },
  },
})
const textsOf = flags['texts-of']
if (!files.length === !textsOf) {
  console.error('Usage: npm run evals:round -- [--no-ai] <article.pdf …>  or  --texts-of <round>')
  process.exit(1)
}
const { planner, writer, checker, designer } = models()

type Item = Import & { id: string }
type Written = Item &
  Pick<EvalReel, 'outline' | 'problems' | 'question'> & {
    form: ReelForm
    story?: string
  }

const byId = (a: { id: string }, b: { id: string }) => Number(a.id) - Number(b.id)

/** Plans and writes. Takes the best idea of each article. */
async function newTexts(items: Item[]): Promise<Written[]> {
  const planned = await inParallel(
    items,
    async (item) => {
      const angles = await findAngles(item.article, { planner, checker })
      if (!angles.length) throw new Error(`No plan for ${item.article.title}`)
      return { ...item, angles }
    },
    AT_ONCE,
  )
  // The best idea of each article. Of equal ones, the form that was used least, so all can be rated.
  const uses: Record<string, number> = {}
  const jobs = planned.sort(byId).map(({ angles, ...item }) => {
    const usesOf = (angle: Angle) => uses[formOf(angle)] ?? 0
    const best = angles.filter(({ stars }) => stars === angles[0].stars)
    const angle = best.toSorted((a, b) => usesOf(a) - usesOf(b))[0]
    uses[formOf(angle)] = usesOf(angle) + 1
    return { item, angle }
  })
  return inParallel(
    jobs,
    async ({ item, angle }) => {
      const form = formOf(angle)
      const versions = await makeReel(item.article, angle, { model: writer, checker })
      const found = versions.map(({ problems }) => problems.length).join(' → ')
      console.log(`  ${form.padEnd(12)} ${found.padEnd(10)} ${item.article.title}`)
      const { outline, problems } = finalVersion(versions)
      const { question, story } = angle
      return {
        ...item,
        form,
        question,
        story,
        outline,
        problems: problems.map(({ text }) => text),
      }
    },
    AT_ONCE,
  )
}

/** The texts of an earlier round, with the article and its pictures. */
async function oldTexts({ id, form, outline, question, problems }: EvalReel): Promise<Written> {
  const folder = `${ROUNDS}/${textsOf}`
  const { article, pictures } = readJson<EvalArticle>(`${folder}/articles/${id}.json`)
  const files = new Map(pictures.map(({ id, url }) => [id, readFileSync(`${folder}/media/${url}`)]))
  return {
    id,
    article,
    files,
    small: await smallOnes(files),
    form: formSchema.parse(form),
    outline: tidyOutline(outline),
    question,
    problems,
  }
}

async function finish(item: Written): Promise<EvalReel> {
  const { id, article, files, small, form, outline, question, problems } = item
  const { scenes, cover } = await finishReel(item, article, small, {
    designer,
    checker,
  })

  const pictures = article.blocks.filter(isPicture).flatMap(({ id: blockId, caption, credit }) => {
    const file = files.get(blockId)
    if (!file) return []
    const url = `${id}-${blockId}.jpg`
    writeFileSync(`${folder}/media/${url}`, file)
    return [{ id: blockId, name: caption, url, credit }]
  })
  save(`${folder}/articles/${id}.json`, { article, pictures } satisfies EvalArticle)
  const used = new Set([cover.picture?.id, ...scenes.map(({ picture }) => picture?.id)])
  const textOf = (blockId: string) => {
    const block = article.blocks.find((block) => block.id === blockId)
    return block ? [isPicture(block) ? block.caption : block.text] : []
  }

  return {
    id,
    title: article.title,
    form,
    scenes: await Promise.all(scenes.map((scene, i) => withVoice(scene, `${id}-voice-${i + 1}`))),
    pictures: pictures.filter(({ id }) => used.has(id)),
    cover,
    caption: outline.caption,
    outline,
    question,
    texts: outline.scenes.map(({ text, speaker, sources }) => ({
      text: speaker ? `„${text}“ (${speaker})` : text,
      sources: sources.flatMap(textOf),
    })),
    problems,
  }
}

/** Without a voice the Reel can still be rated. */
async function withVoice(scene: Scene, name: string): Promise<Scene> {
  const text = spokenText(scene)
  if (!text || !needsSpeech(scene)) return scene
  const spoken = oldReels
    .flatMap(({ scenes }) => scenes)
    .find(({ speech }) => speech?.text === text)
  if (spoken?.speech) {
    copyFileSync(`${ROUNDS}/${textsOf}/media/${spoken.speech.url}`, `${folder}/media/${name}.mp3`)
    return { ...scene, speech: { ...spoken.speech, url: `${name}.mp3` } }
  }
  try {
    const key = process.env.OPENROUTER_API_KEY ?? ''
    const { audio, seconds, wordStarts } = await speak(text, chosenVoice(), key)
    writeFileSync(`${folder}/media/${name}.mp3`, audio)
    return { ...scene, speech: { text, url: `${name}.mp3`, seconds, wordStarts } }
  } catch (error) {
    console.log(`  No voice: ${(error as Error).message}`)
    return scene
  }
}

const old = textsOf ? readJson<Round>(`${ROUNDS}/${textsOf}/round.json`) : null
const oldReels = old?.reels ?? []
const imports = await Promise.all(files.map(readPdf))
for (const { article, files } of imports) {
  const all = article.blocks.filter(isPicture).length
  console.log(`${files.size} of ${all} pictures  ${article.title}`)
}
if (flags['no-ai']) process.exit()

let round = 1
while (existsSync(`${ROUNDS}/${round}`)) round++
const folder = `${ROUNDS}/${round}`
mkdirSync(`${folder}/media`, { recursive: true })

const prompts = PROMPTS.flatMap((path) =>
  path.endsWith('.ts') ? [path] : readdirSync(path).map((name) => `${path}/${name}`),
).sort()
const contents = prompts.map((path) => readFileSync(path, 'utf8'))
// As text, so that old code is not checked together with the new one.
prompts.forEach((path, i) => save(`${folder}/prompts/${path}.txt`, contents[i]))

const texts = old
  ? await Promise.all(oldReels.map(oldTexts))
  : await newTexts(imports.map((item, i) => ({ ...item, id: String(i + 1) })))
const reels = await inParallel(texts, finish, AT_ONCE)

const result: Round = {
  round,
  createdAt: new Date().toISOString(),
  promptVersion: createHash('sha1').update(contents.join('')).digest('hex').slice(0, 7),
  writer: old?.writer ?? writer,
  checker,
  designer,
  ...(old && { textsOf: old.round }),
  reels: reels.sort(byId),
}
save(`${folder}/round.json`, result)
console.log(`Round ${round}, ${reels.length} Reels. Rate them at http://localhost:3000/evals`)
