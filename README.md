# Article to Reel

A web app that turns a The Pioneer article into draft Instagram Reels: import the article as PDF, choose one of up to 4 suggested Reels, then edit it and play it in an Instagram-like preview.

[![Demo video: two Reels made from one story, next to an Instagram-like preview](docs/demo.png)](docs/demo.mp4)

**[Watch the demo video](docs/demo.mp4)** (1:42 min, German captions, no sound)

Architecture, AI system design and trade-offs: **[Dokumentation.md](Dokumentation.md)** (German)

## Requirements

- Node.js 22.12 or newer
- An [OpenRouter](https://openrouter.ai/keys) API key, used for all AI steps and the voices
- Only for the tests: [Bun](https://bun.sh)

## Run locally

```sh
npm install
cp .env.example .env   # then add your OPENROUTER_API_KEY
npm run dev            # http://localhost:3000
```

Then import an article or briefing from thepioneer.de, saved in Google Chrome with Print → "Save as PDF". Other PDFs are refused.

## LLM prompts

The prompts are in [`src/ai`](src/ai):

- Plan the Reels: `findAngles.ts`, `formGuide.ts`, `rateIdeas.ts`
- Write: `writeOutline.ts`
- Check against the article: `checkFacts.ts`, `reviewOutline.ts`
- Judge the story like a viewer: `testViewer.ts`
- Choose pictures, design and cover: `designReel.ts`, `styleGuide.ts`
- Chat: `chatPrompt.ts`

## Checks

```sh
npm run typecheck
bun test               # never calls an AI
```

The quality of the AI texts is tested separately, in [`evals`](evals). Except for `evals:review`, these commands call AI models and cost OpenRouter credits:

```sh
npm run evals:checker                      # fact checker: 24 cases with known answers
npm run evals:writer                       # writer: plans, writes, checks and corrects Reels
npm run evals:review                       # no AI: a page to confirm the known answers
npm run evals:round -- <article.pdf ...>   # complete Reels for a person to rate at /evals (npm run dev)
```
