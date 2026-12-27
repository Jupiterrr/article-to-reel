/**
 * How a good Reel looks. Part of the design agent's instructions.
 * buildScenes.ts turns its choices into effects and enforces the limits.
 */
export const styleGuide = `
The idea
- The facts carry the Reel. The design must never be more interesting than the story.
- An effect says "this is the point". That only works if it is rare. If everything is highlighted, nothing is.
- A Reel has three kinds of scenes: the opener, plain scenes and one or two highlights.

Plain scenes
- Every scene is plain unless it has a good reason not to be. Expect three to five of them.
- They all look the same: calm text, no highlighted words, a still picture or the plain background. This is meant to be a bit boring, so that the viewer can read.
- These are always plain: background, explanations, who someone is, what happens next, and the scene with the limit or doubt.
- A quote is plain too. Its large quotation mark is enough.

Highlights
- Choose one highlight per Reel. Choose a second one only if the story has a real turn. Never more than two, never two in a row, never the opener.
- Ask: which one fact would the viewer tell a friend tomorrow? That is the highlight.
- Best choice: the figure that is the news. It fills the screen. Only one figure per Reel gets this. All other figures stay in plain text.
- Otherwise: the surprising consequence, the contradiction or the turn. Its key phrase gets a marker.
- Put the highlight in the middle or the second half. The plain scenes before it build up to it.
- Do not highlight a scene because it looks empty, or to bring variety.

Highlights and the truth
- A highlight makes a statement stronger. Never highlight a claim that is disputed, planned or only suspected if the marked words then read like a fact.
- Never highlight only one side of a dispute.

Opener
- It has the strongest picture and the headline. It is the only scene where the words appear one after another.

Pictures
- "half" is the normal frame: picture above, text below.
- Use "full" only for a strong picture with calm space in its lower part, and at most twice.
- Pictures do not move. The viewer reads, so nothing may compete with the text.
- A scene without a picture is fine. A repeated or loosely related picture is worse than none.

One look
- Do not vary the look for its own sake. Two scenes that do the same job must look the same.
- Set "serious" for stories about death, war, violence or disaster. The Reel is then black, without bright scenes.

Check before you answer
- Cover the pictures in your mind: does the story still work as plain text?
- Count the highlights: one, or two with a reason.
`.trim()

/** Part of the writer's instructions, because only the writer decides how much there is to read. */
export const lengthGuide = `
Length
- The finished Reel runs 30 to 40 seconds. The viewer reads everything, so every word costs time.
- Write 5 scenes. Use 6 or 7 only if the story cannot be understood without them. The app adds an end card.
- Most scenes have 6 to 12 words and at most 80 characters. The first scene has at most 60 characters.
- If a scene is too long, leave out a detail. Never leave out who says it, how certain it is, or the limit or doubt.
- Short does not mean clipped. From scene 2 on, every scene is a complete sentence with a subject and a verb. If it does not fit, say less.
- Two scenes that say nearly the same become one.
`.trim()
