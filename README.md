# Article to Reel

A web app that turns a The Pioneer article into draft Instagram Reels: import the article as PDF, choose one of up to 4 suggested Reels, then edit it and play it in an Instagram-like preview.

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

The article's text and pictures are sent to the AI models through OpenRouter. Everything is stored locally in `__data__/`, which git ignores, like `.env`: articles, Reels and drafts in a SQLite database (`app.db`), PDFs, pictures and voices as files. The database is created by itself at the first start.

## LLM prompts

The prompts are in [`src/ai`](src/ai):

- Plan the Reels: `findAngles.ts`, `formGuide.ts`
- Write: `writeOutline.ts`
- Check against the article: `checkFacts.ts`, `reviewOutline.ts`
- Choose pictures, design and cover: `designReel.ts`, `styleGuide.ts`
- Chat: `chatPrompt.ts`

## Checks

```sh
npm run typecheck
bun test               # never calls an AI
```

The quality of the AI texts is tested separately, see [evals/README.md](evals/README.md).
