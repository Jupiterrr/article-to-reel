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

## Where is what

The backend is in [`src/server`](src/server), with one folder per feature. Everything the browser can call is in the `api.ts` of each folder:

| Folder | What it does |
| --- | --- |
| [`articles`](src/server/articles) | Import a PDF, choose a story, read and delete articles |
| [`reels`](src/server/reels) | Make the Reels in the background: `plan`, `write`, `review`, `design` |
| [`drafts`](src/server/drafts) | Start a draft from a Reel, save and delete it, add pictures |
| [`chat`](src/server/chat) | Change a draft by chat |
| [`speech`](src/server/speech) | Read scripts aloud |
| [`evals`](src/server/evals) | Ratings for the page `/evals`, only in development |
| [`platform`](src/server/platform) | Database, file storage and access to the AI models, used by all of them |

Two addresses are not in an `api.ts`, because they are routes: `/files` (pictures and voices) and `/progress` (how far the Reels are), both in [`src/routes`](src/routes).

Files named `*.server.ts` can never be loaded in the browser: the build stops if browser code imports them. [`src/shared`](src/shared) is used by both sides.

## LLM prompts

- Plan the Reels: [`reels/plan`](src/server/reels/plan)
- Write: [`reels/write`](src/server/reels/write)
- Check against the article, and judge the story like a viewer (`testViewer.ts`): [`reels/review`](src/server/reels/review)
- Choose pictures, design and cover: [`reels/design`](src/server/reels/design)
- Guides that several steps use: [`formGuide.ts`](src/server/reels/formGuide.ts), [`styleGuide.ts`](src/server/reels/styleGuide.ts)
- Chat: [`chatPrompt.ts`](src/server/chat/chatPrompt.ts)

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
