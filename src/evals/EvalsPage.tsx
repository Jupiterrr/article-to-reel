import { ArrowLeft, ArrowRight, FileText } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { reelForms, type ReelForm } from '../ai/angle'
import { ArticleView } from '../components/ArticleView'
import { PhonePreview } from '../components/PhonePreview'
import { ReelCover } from '../components/ReelCover'
import { PlayButton } from '../components/ReelPreviews'
import { Button } from '../components/ui/button'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '../components/ui/dialog'
import { Textarea } from '../components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '../components/ui/toggle-group'
import { timeScenes } from '../reel/format'
import { PlayerStore } from '../stores/PlayerStore'
import { askForArticle, askForRound, askForScores, saveRatings } from './api'
import {
  isRated,
  type EvalArticle,
  type EvalReel,
  type Rating,
  type Ratings,
  type Score,
} from './round'

const SAVE_AFTER = 400 // milliseconds without a change

const stars = { 1: '1 No', 2: '2', 3: '3 Maybe', 4: '4', 5: '5 Definitely' }
const usable = { yes: 'As it is', changes: 'After small changes', no: 'No' }

/** The human eval: play a Reel, rate it, and compare the rounds. */
export function EvalsPage() {
  const [scores, setScores] = useState<Score[] | null>(null)
  const [round, setRound] = useState<number | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    askForScores()
      .then((scores) => {
        setScores(scores)
        setRound(scores[0]?.round ?? null)
      })
      .catch(() => setFailed(true))
  }, [])

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">Rate the Reels</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Play each Reel first, then answer as an editor would. There is no right or wrong here.
      </p>
      {failed && (
        <p role="alert" className="mt-8 text-sm text-destructive">
          The rounds could not be loaded.
        </p>
      )}
      {scores?.length === 0 && (
        <p className="mt-8 text-sm">
          There is no round yet. Make one with: npm run evals:round -- article.pdf
        </p>
      )}
      {scores && scores.length > 0 && (
        <Rounds scores={scores} selected={round} onSelect={setRound} />
      )}
      {round && <RoundView key={round} round={round} onScores={setScores} />}
    </main>
  )
}

function Rounds(props: {
  scores: Score[]
  selected: number | null
  onSelect: (round: number) => void
}) {
  return (
    <table className="mt-8 w-full text-left text-sm tabular-nums">
      <thead className="text-muted-foreground">
        <tr className="border-b *:py-2 *:pr-4 *:font-normal">
          <th>Round</th>
          <th>Stars</th>
          <th>As it is</th>
          <th>Small changes</th>
          <th>Not usable</th>
          <th>Rated</th>
          <th>Prompts and writer</th>
        </tr>
      </thead>
      <tbody>
        {props.scores.map((score) => (
          <tr key={score.round} className="border-b *:py-2 *:pr-4">
            <td>
              <button
                type="button"
                aria-pressed={score.round === props.selected}
                onClick={() => props.onSelect(score.round)}
                className="cursor-pointer underline-offset-4 hover:underline aria-pressed:font-semibold"
              >
                Round {score.round}
              </button>
            </td>
            <td>{score.averageStars ?? '–'}</td>
            <td>{score.usable}</td>
            <td>{score.withSmallChanges}</td>
            <td>{score.notUsable}</td>
            <td>
              {score.rated} of {score.reels}
            </td>
            <td className="text-muted-foreground">
              {score.promptVersion}, {score.writer.split('/').at(-1)}
              {score.textsOf && `, same texts as round ${score.textsOf}`}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

type SaveState = 'saved' | 'saving' | 'failed' | null

function RoundView({ round, onScores }: { round: number; onScores: (scores: Score[]) => void }) {
  const [reels, setReels] = useState<EvalReel[] | null>(null)
  const [ratings, setRatings] = useState<Ratings>({})
  const [shownId, setShownId] = useState('')
  const [failed, setFailed] = useState(false)
  const [saveState, setSaveState] = useState<SaveState>(null)
  const top = useRef<HTMLElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  /** One after the other, so an older answer never replaces a newer one. */
  const lastSave = useRef<Promise<void>>(Promise.resolve())

  useEffect(() => {
    askForRound({ data: { round } })
      .then((answer) => {
        if (!answer) return setFailed(true)
        setReels(answer.reels)
        setRatings(answer.ratings)
        setShownId(answer.reels[0]?.id ?? '')
      })
      .catch(() => setFailed(true))
  }, [round])

  function change(id: string, part: Rating) {
    const next = { ...ratings, [id]: { ...ratings[id], ...part } }
    setRatings(next)
    setSaveState('saving')
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      lastSave.current = lastSave.current.then(async () => {
        try {
          onScores(await saveRatings({ data: { round, ratings: next } }))
          setSaveState((state) => (state === 'saving' ? 'saved' : state))
        } catch {
          setSaveState('failed')
        }
      })
    }, SAVE_AFTER)
  }

  if (failed)
    return (
      <p role="alert" className="mt-8 text-sm text-destructive">
        This round could not be loaded.
      </p>
    )
  const position = reels?.findIndex(({ id }) => id === shownId) ?? -1
  const shown = reels?.[position]
  if (!reels || !shown) return <p className="mt-8 text-sm text-muted-foreground">Loading…</p>

  const goTo = (next: number) => {
    setShownId(reels[next].id)
    top.current?.scrollIntoView()
  }

  return (
    <section ref={top} className="mt-8 scroll-mt-6">
      <div className="flex flex-wrap items-center gap-4">
        <h2 className="text-sm font-medium">
          Reel {position + 1} of {reels.length}
        </h2>
        <ToggleGroup
          aria-label="Reel"
          variant="outline"
          spacing={0}
          value={[shownId]}
          onValueChange={([next]) => next && setShownId(next as string)}
        >
          {reels.map(({ id, title }, i) => (
            <ToggleGroupItem
              key={id}
              value={id}
              aria-label={`Reel ${i + 1}: ${title}${isRated(ratings[id]) ? ', rated' : ''}`}
            >
              {i + 1}
              {isRated(ratings[id]) && ' ✓'}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <p role="status" className="text-sm text-muted-foreground">
          {saveState === 'saving' && 'Saving…'}
          {saveState === 'saved' && 'Saved'}
          {saveState === 'failed' && (
            <span className="text-destructive">Not saved. Change something to try again.</span>
          )}
        </p>
      </div>
      <ReelView
        key={shown.id}
        round={round}
        reel={shown}
        rating={ratings[shown.id] ?? {}}
        onChange={(part) => change(shown.id, part)}
      />
      <nav aria-label="Other Reels" className="mt-8 flex justify-between border-t pt-6">
        <Button variant="outline" disabled={position === 0} onClick={() => goTo(position - 1)}>
          <ArrowLeft size={16} /> Previous Reel
        </Button>
        <Button disabled={position === reels.length - 1} onClick={() => goTo(position + 1)}>
          Next Reel <ArrowRight size={16} />
        </Button>
      </nav>
    </section>
  )
}

function ReelView(props: {
  round: number
  reel: EvalReel
  rating: Rating
  onChange: (part: Rating) => void
}) {
  const { round, reel, rating, onChange } = props
  const [player] = useState(() => {
    const store: PlayerStore = new PlayerStore({ onReady: () => store.showMoment(2.5) })
    return store
  })
  const playable = useMemo(
    () => ({
      timedScenes: timeScenes(reel.scenes),
      pictures: reel.pictures,
      music: null,
      caption: reel.caption,
    }),
    [reel],
  )

  return (
    <div className="mt-6 grid gap-10 md:grid-cols-[300px_minmax(0,1fr)]">
      <div>
        <div className="flex h-[534px] flex-col">
          <PhonePreview reel={playable} player={player} hasLabel={false} />
        </div>
        <div className="mt-3 text-center">
          <PlayButton player={player} />
        </div>
        <figure className="mt-6 text-center">
          <div className="relative mx-auto aspect-[3/4] w-28 overflow-hidden rounded-lg">
            <ReelCover cover={reel.cover} pictures={reel.pictures} crop="3:4" />
          </div>
          <figcaption className="mt-2 text-sm text-muted-foreground">
            Cover on the profile
          </figcaption>
        </figure>
      </div>
      <div className="grid content-start gap-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-lg font-semibold">{reel.title}</h3>
            <p className="text-sm text-muted-foreground">Form: {reelForms[reel.form as ReelForm]}</p>
          </div>
          <ArticleDialog round={round} reelId={reel.id} onOpen={() => player.stop()} />
        </div>
        <Choice
          question="Would you keep watching?"
          options={stars}
          value={rating.stars ? String(rating.stars) : undefined}
          onChange={(value) => onChange({ stars: Number(value) })}
        />
        <Choice
          question="Could you publish it?"
          options={usable}
          value={rating.usable}
          onChange={(value) => onChange({ usable: value as Rating['usable'] })}
        />
        <Comment
          question="What did you like?"
          value={rating.good}
          onChange={(good) => onChange({ good })}
        />
        <Comment
          question="What did you not like?"
          value={rating.bad}
          onChange={(bad) => onChange({ bad })}
        />
        <Details title="Texts and what the article says">
          {reel.texts.map(({ text, sources }, i) => (
            <div key={i}>
              <p>
                {i + 1}. {text}
              </p>
              {sources.map((source, n) => (
                <p key={n} className="mt-1 text-muted-foreground">
                  {source}
                </p>
              ))}
            </div>
          ))}
        </Details>
        {/* Closed, and only after the rating, so it does not influence the answer. */}
        {isRated(rating) && (
          <Details title="What the automatic check still found">
            {(reel.problems.length ? reel.problems : ['Nothing']).map((problem, i) => (
              <p key={i}>{problem}</p>
            ))}
          </Details>
        )}
      </div>
    </div>
  )
}

/** The original article, to see if the Reel tells it correctly. */
function ArticleDialog(props: { round: number; reelId: string; onOpen: () => void }) {
  const { round, reelId, onOpen } = props
  const [stored, setStored] = useState<EvalArticle | null>(null)
  const [failed, setFailed] = useState(false)

  function open(isOpen: boolean) {
    if (!isOpen) return
    onOpen()
    if (stored) return
    setFailed(false)
    askForArticle({ data: { round, reel: reelId } })
      .then((answer) => (answer ? setStored(answer) : setFailed(true)))
      .catch(() => setFailed(true))
  }

  return (
    <Dialog onOpenChange={open}>
      <DialogTrigger render={<Button variant="outline" size="sm" />}>
        <FileText size={16} /> Read the article
      </DialogTrigger>
      <DialogContent className="flex h-[85dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
        <DialogTitle className="sr-only">Article</DialogTitle>
        {stored ? (
          <ArticleView {...stored} />
        ) : (
          <p role={failed ? 'alert' : 'status'} className="p-8 text-sm text-muted-foreground">
            {failed ? 'The article could not be loaded.' : 'Loading…'}
          </p>
        )}
      </DialogContent>
    </Dialog>
  )
}

function Choice(props: {
  question: string
  options: Record<string, string>
  value?: string
  onChange: (value: string) => void
}) {
  const { question, options, value, onChange } = props
  return (
    <div>
      <p className="mb-2 text-sm font-medium">{question}</p>
      <ToggleGroup
        aria-label={question}
        variant="outline"
        spacing={0}
        value={value ? [value] : []}
        onValueChange={([next]) => next && onChange(next as string)}
      >
        {Object.entries(options).map(([name, label]) => (
          <ToggleGroupItem key={name} value={name}>
            {label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  )
}

function Comment(props: { question: string; value?: string; onChange: (value: string) => void }) {
  return (
    <label className="grid gap-2 text-sm font-medium">
      {props.question}
      <Textarea
        className="font-normal"
        value={props.value ?? ''}
        onChange={({ target }) => props.onChange(target.value)}
      />
    </label>
  )
}

function Details({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-muted-foreground">{title}</summary>
      <div className="mt-3 grid gap-4">{children}</div>
    </details>
  )
}
