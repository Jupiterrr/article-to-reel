import type { Angle, ReelForm } from '../../shared/angle'
import { lengthGuide, storyGuide } from './styleGuide'
import { outlineInstructions } from './write/writeOutline'

type FormGuide = {
  /** For the lead agent: when this form is the right one. */
  fits: string
  /** For the writer. It replaces the general rules for the scenes. */
  write: string
  /** For the design agent, on top of the style guide. */
  design: string
  /** What checkRules.ts allows. The prompts ask for a little less. */
  limits: { scenes: [least: number, most: number]; words: number }
}

/** What the agents have to know about each form. buildScenes.ts turns a form into scenes. */
export const formGuides: Record<ReelForm, FormGuide> = {
  slides: {
    fits: 'text and pictures, 30 to 40 seconds. For news that needs several steps to understand, and for articles with several good pictures',
    write: lengthGuide,
    design: '',
    limits: { scenes: [5, 7], words: 18 },
  },
  'key-fact': {
    fits: 'one figure or one fact fills the screen, 10 to 20 seconds. Only if that single fact makes people stop and is understood at once. Not if it is misleading without a longer explanation',
    write: `
This Reel has the form "key fact". This replaces the rules for the number and the length of scenes:
- Write 3 scenes, or 4 if a limit, a doubt or the other side has to be shown.
- Scene 1 says what it is about and what one would expect, at most 12 words, without the fact. It has the layout "text".
- Scene 2 is the fact itself, at most 12 words. If a figure is the fact, use the layout "number". It is the only figure of the Reel, apart from one it is compared with in scene 1.
- Scene 3 makes the fact concrete: an example, the reason or what follows from it, at most 14 words.
- Everything else goes into the caption.`,
    design: `
This Reel has the form "key fact": scene 2 is the fact, large, and it is the only highlight.
- If scene 2 has the layout "number", give its figure and set "highlight" to true. It needs no picture then.
- All other scenes are plain.`,
    limits: { scenes: [3, 4], words: 16 },
  },
  'talking-head': {
    fits: 'someone from the newsroom speaks to the camera, 30 to 45 seconds. For opinions, contradictions, background and everything that needs a voice, and for articles with few good pictures',
    write: `
This Reel has the form "talking head": someone from the newsroom tells the story to the camera. You write what they say. This replaces the rules for the number and the length of scenes:
- Write 4 or 5 scenes. In most of them the person speaks: use the layout "text", at most 25 words each.
- One scene, at most two, may cut away from the person: a figure with the layout "number" or a quote with the layout "quote", at most 15 words. Never the first scene and never two in a row.
- Write for the ear: short sentences, as you would explain it to a friend. The whole script is one train of thought, and the person speaks to "ihr" or "euch".
- The person speaks for the newsroom. Never use "ich", and never invent an opinion or an experience for them.
- Someone else's exact words are only in a "quote" scene. In speech, say in your own words who said what.
- The person also reads out the quote, and the app puts "Name sagt:" before it. So the scene before does not announce it.
- "emphasis" is null while the person speaks.`,
    design: `
This Reel has the form "talking head": in scenes with the layout "text", someone speaks to the camera. A picture in such a scene fills the upper half, and the person stands below it. Its frame is always "half".
- Give a picture to about every second of these scenes, where it shows what is being said. In the others the person is alone. The first scene may be without a picture.
- A highlight is only possible in a scene with the layout "number".
- The same person asks the question at the end. Use "ihr" and "euch" in it, not "Sie".`,
    limits: { scenes: [4, 6], words: 28 },
  },
  list: {
    fits: 'three to five numbered points, 25 to 35 seconds. For articles that contain several reasons, demands, tips or consequences of equal weight. Never cut one story into a list',
    write: `
This Reel has the form "list". This replaces the rules for the number and the length of scenes:
- Scene 1 says what is listed and makes curious, at most 10 words. If it names a number, it is the number of points you show.
- Then 3 to 5 scenes with one point each, the strongest one last. The app numbers them.
- Write each point as a title of 1 to 4 words, a colon and one short sentence, at most 14 words in all. For example: "Bargeld: Es soll ins Grundgesetz."
- If the article has more points, say in the caption or in scene 1 that this is a selection.
- All scenes have the layout "text". There is no scene with a conclusion. If a limit applies to all points, it is in scene 1 or in the caption.`,
    design: `
This Reel has the form "list": after the opener, each scene is one numbered point.
- Set "highlight" to false for all scenes, because all points weigh the same.
- Use a picture for a point only if it shows exactly this point.`,
    limits: { scenes: [4, 6], words: 18 },
  },
}

/** Everything the writer of one Reel gets, for the first version and for corrections. */
export const writerInstructions = (angle: Angle) =>
  [
    outlineInstructions,
    storyGuide,
    formGuides[formOf(angle)].write.trim(),
    describeAngle(angle),
  ].join('\n\n')

/** Reels planned before there were forms are picture stories. */
export const formOf = ({ form }: Angle): ReelForm => form ?? 'slides'

const describeAngle = ({ story, question, turn, answer, hook, idea, brief, sources }: Angle) =>
  `
The lead editor has already chosen the story. This replaces the rule to take the main story:
${JSON.stringify({ story, question, turn, answer, idea, brief, possibleHook: hook, blocks: sources })}
- Tell this story and leave the others out. Use further blocks of the article where the story needs them.
- The cover asks the question, so the Reel must answer it.
- The hook is a suggestion. Keep it, or write a better one.
- The article decides what is true, also if the brief says something else.
`.trim()
