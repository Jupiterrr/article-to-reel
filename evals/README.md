# Evals

What can be decided by rules or facts is tested automatically. Whether a Reel is good is a matter of taste, so a person decides.

| | Automatic | Human |
|---|---|---|
| **Question** | Is it correct? | Is it good? |
| **Test** | Rules in code, and an AI fact checker that is tested itself | A person plays 6 new Reels, rates them and writes down what is good and bad |
| **When** | After every change | Before a new version of the prompts is kept |

## Automatic evals

Two AI steps are tested, each in its own way.

| | Fact checker | Writer |
|---|---|---|
| **Does** | Finds wrong or misleading scenes | Writes a planned Reel and corrects it |
| **Test** | An exam with known answers | The steps of the app on real articles, then a person reads the Reels |
| **Measures** | Mistakes caught, false alarms | Problems in the first version and after the corrections |

A missed mistake is worse than a false alarm: the editor can dismiss an alarm, but does not see what was missed.

### Run

Needs an OpenRouter key in `.env` and costs credits.

```sh
npm run evals:checker   # 24 cases with known answers, about $0.30
npm run evals:writer    # plans, writes, checks and corrects 2 Reels
npm run evals:review    # no AI: a page to confirm the known answers
```

Options: `--runs 3` repeats every case, `--reels 4` makes more Reels per article, `--checker <model>` and `--model <model>` try another model, `--prompt <file>` tries other instructions for the checker.

### What is tested

**Rules in code** (`src/ai/checkRules.ts`): number of scenes, length, sources and pictures that exist, quotes word for word, numbers that appear in the source.

**Meaning, by AI** (`src/ai/checkFacts.ts`): wrong speaker, suspicion told as fact, exaggeration, wrong cause, missing context, unclear German, wrong picture. It also judges the caption and the whole Reel, because true scenes can still tell a misleading story.

**The set is small on purpose**, so that a person can read and explain every case:
- **Every change of the checker:** `cases/seestadt.json`, 24 cases for an invented article. They cover every type of mistake, and most have a correct twin that looks similar.
- **Only if the checker's prompt or model changes a lot:** real articles. They are behind a paywall, so only the totals are in this repository.
- **The writer:** 2 Reels each from 6 real articles.

## Human eval

```sh
npm run evals:round -- <article.pdf ...>   # makes one complete Reel per article, costs credits
npm run evals:round -- --texts-of 1        # or: the texts of round 1 with new pictures and look, much cheaper
npm run dev                                # then rate them at http://localhost:3000/evals
```

1. Six complete Reels are made from the same six real articles, with pictures and voice.
2. A person plays each one, can read the original article next to it, says if they would keep watching and if it could be published, and notes what they liked and did not like. What the automatic check found is only shown afterwards, so it does not influence the answer.
3. The answers are saved at once, together with the exact prompts and models of that round. The table on the page compares all rounds.
4. The comments become changes to the prompts, then the next round follows. A change stays only if the scores do not get worse.

The evals use the prompts and the player of the app, because that is what they test. They do not read or change anything the app has stored: each round is a folder of its own in `evals/rounds/`. The page `/evals` only exists in development and is not part of the build.

`human-scores.json` holds the scores of every round and belongs in the commit with the prompt change. The comments and the Reels are ignored by git, because they can quote articles behind the paywall.

## Results

**Fact checker**, `anthropic/claude-sonnet-5.6`, 26 December 2026, one run each

| Cases that were never used to improve the prompt | Mistakes caught | False alarms |
|---|---|---|
| First test, 32 cases from real articles | 17 of 17 | 3 of 15 |
| Second test with the current prompt, 27 cases | 14 of 14 | 2 of 13 |

- The first test led to a clearer rule for when a scene has to name its source. Its three false alarms are gone.
- The second test uses other stories, but 22 of its cases come from the same newsletters as the first.
- In both remaining false alarms the checker followed its rules and the expected answer was too generous. They still count, because changing answers after the test would make it worthless.

**Writer**, written by DeepSeek V4.1 Flash and checked by Claude Sonnet 5.6, 27 December 2026, one run. 12 Reels from 6 real articles

| | First version | After the corrections |
|---|---|---|
| Reels without a problem | 0 of 12 | 8 of 12 |
| Scenes with a problem | 30 of 52 | 4 of 53 |
| Problems in total | 46 | 5 |
| of these, wrong or misleading | 20 | 5 |

- **The corrections are needed.** Every first version had at least one wrong, misleading or unclear part. The 4 Reels with a problem left would be marked "Needs review" in the app.
- **21 of the 46 problems are formatting slips:** the highlighted words are not part of the text. Code now repairs them without an AI call.
- **3 of 9 articles got no Reel at all.** In a repeat, the planner once returned ideas without a form, and the app then drops them. That is the likely cause, but the first answers were not saved. An empty plan is now asked for again.
- **The test found a bug.** DeepSeek's thinking used up the token limit, so plans were cut off. The limit is now higher.
- The same checker corrects and counts, so "without a problem" means that it found nothing more. An earlier version, written by Claude Sonnet with other prompts, had a problem in 3 of 140 scenes. The two results cannot be compared directly.

**Which writer?** All three wrote the same 12 Reels from the same plans, 6 picture stories and 6 others. Highlight slips are left out, because code repairs them

| 12 Reels | DeepSeek V4.1 Flash | Gemini Helium, medium thinking | Gemini Helium, low thinking |
|---|---|---|---|
| First versions without a problem | 0 | 3 | 3 |
| Problems in the first versions | 25 | 14 | 23 |
| Final versions without a problem | 8 | 9 | 8 |
| Problems in the final versions | 5 | 4 | 5 |
| Checks needed | 29 | 25 | 27 |
| Texts and checks, per Reel | not measured | $0.17 | $0.10 |

- With medium thinking, Gemini makes the fewest mistakes at first. After the corrections all three are about equally correct.
- **Decision:** Gemini with medium thinking writes and corrects, because the better first versions are worth the higher price. Low thinking costs about 40 % less, but starts almost as badly as DeepSeek. The human eval has to confirm the choice.
- One run with 12 Reels is a small sample.

**Which planner?** All three planned Reels for the same 4 articles. Someone who has not read the articles, played by Claude Sonnet, gave the 40 ideas stars from 1 to 5, twice and without knowing the model

| | DeepSeek V4.1 Flash | Claude Sonnet 5.6 | Gemini Helium |
|---|---|---|---|
| Average stars | 2.5 | 2.8 | 3.0 |
| Words per cover question, limit 9 | 22 | 8 | 7 |

- **Decision:** Gemini also plans, for about $0.05 per article. DeepSeek only answers in the chat.
- Long questions could get at most 3 stars, which counts against DeepSeek.

**Human eval, round 1.** One person, 6 Reels: 2.8 stars on average, 1 usable as it is, 1 after small changes, 4 not. The automatic check had found no problem in any of them. Correct is not the same as interesting.

**Human eval, round 2.** The same person and the same 6 articles, after the changes below: 4.8 stars, 4 usable as they are, 1 after small changes, 1 not. The person knew what had changed, and new articles were not tested yet.

## What the evals changed

- **Round 1 of the human eval: correct but boring.** Every Reel now has a plan with a question, a turn and an answer. The ideas are rated before anything is written, and boring ones are left out. A test viewer who sees only the Reel judges the story next to the fact check. A scene shows two figures at most. Photos stay above the speaker, so they do not cut off faces.
- **The test viewer is strict and doubles the price.** In round 2 it was not satisfied with any final Reel, so all six went through all three checks, for about $0.36 per Reel instead of $0.17. But 4 of these 6 could be published as they are, so it was too strict. On the other 2, its criticism was partly the same as the person's. It now gives advice once, on the first version.
- **Round 2: too much jargon, too few examples.** The writer explains technical terms, a claim about many cases needs an example from the article, and a large figure is no longer repeated in the sentence below it. These changes and the smaller role of the test viewer have not been through a round yet.
- **The first trial rounds of the human eval found bugs before anyone had rated them.** Labels such as "default", 4 of 6 Reels without pictures, and notes of the model on the end card. The same model, DeepSeek, had written the texts and chosen the pictures. On the same six texts it got no label right, Claude Haiku got all six. So the design now has its own model, and code removes notes that are left. In a second trial with the same texts, 5 of 6 Reels have pictures. The sixth shows one large figure.
- **Empty plans** are now asked for again, up to three times. In a test with three articles, that was needed twice.
- **Reading came first.** The first outlines dropped "soll" and "laut", quoted "er" without a name, and used a photo that suggested the wrong person was involved. Each became a rule for the writer and a test case.
- **Corrections went in circles.** The writer only saw its last version, so it brought back mistakes it had already corrected. It now sees all earlier versions and what was wrong with them, and a new rule forbids clipped sentences. With the same 4 plans for picture stories, 4 of 4 Reels end without a problem, before it was 1 of 4. That is one run and a small sample.
- **A correction can make a Reel worse.** The app now keeps the version with the fewest problems, not the last one.
- **Fixing one thing broke another.** The first wording against false alarms let broken German through. A repeat of older cases showed it at once.
- **A cheaper checker was not enough.** `claude-haiku-5.5` costs about a twentieth, but caught only 38 of 52 mistakes in real articles (two runs).
- **Code rules alone are not enough.** They caught 2 of 26 mistakes in real articles. They stay because they are free, instant and give the same answer every time.

## Limits

- 12 Reels show a problem that affects every fifth Reel, but often miss one that affects every twentieth.
- The expected answers were written with AI help and still need an editor's review.
- One person rates six Reels. That shows clear differences between two rounds, not small ones. In a real project, several editors would rate without knowing which version they see.
- Planning, the choice of pictures and the voices are only judged by a person.
