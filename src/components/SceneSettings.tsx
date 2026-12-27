import {
  ArrowDown,
  ArrowUp,
  Check as CheckIcon,
  ImagePlus,
  LoaderCircle,
  Plus,
  Trash2,
  Volume2,
  X,
} from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import {
  backgrounds,
  changeType,
  keywordStyles,
  mainText,
  pictureEffects,
  pictureFrames,
  sceneTypes,
  textEffects,
  textPositions,
  transitions,
  type Scene,
  type SceneOf,
  type SceneType,
  canReadAloud,
  isReadAloud,
  isSpeechScene,
  spokenText,
} from '../reel/format'
import { useRootStore } from '../stores/RootStoreProvider'
import { ReelCover } from './ReelCover'

type TextField = { key: string; label: string; long?: boolean; optional?: boolean }

const long = true
const optional = true
const textFields: Record<SceneType, TextField[]> = {
  opener: [
    { key: 'label', label: 'Topic', optional },
    { key: 'headline', label: 'Headline', long },
  ],
  fact: [{ key: 'text', label: 'Text', long }],
  steps: [
    { key: 'leadIn', label: 'Lead-in', long },
    { key: 'statement', label: 'Statement', long },
    { key: 'explanation', label: 'Explanation', long },
  ],
  number: [
    { key: 'value', label: 'Number' },
    { key: 'unit', label: 'Unit', optional },
    { key: 'explanation', label: 'Explanation', long },
    { key: 'note', label: 'Source on screen', optional },
  ],
  quote: [
    { key: 'label', label: 'Label', optional },
    { key: 'quote', label: 'Quote, exact words', long },
    { key: 'name', label: 'Name' },
    { key: 'role', label: 'Role', optional },
  ],
  'bar-chart': [
    { key: 'title', label: 'Title', long },
    { key: 'unit', label: 'Unit', optional },
    { key: 'note', label: 'Source on screen', optional },
  ],
  'list-item': [
    { key: 'number', label: 'Number' },
    { key: 'title', label: 'Title', long },
    { key: 'text', label: 'Text', long },
  ],
  context: [
    { key: 'label', label: 'Label' },
    { key: 'term', label: 'Term' },
    { key: 'explanation', label: 'Explanation', long },
    { key: 'note', label: 'Source on screen', optional },
  ],
  'two-pictures': [{ key: 'text', label: 'Text between the pictures', long }],
  document: [
    { key: 'title', label: 'Title', long },
    { key: 'passage', label: 'Passage, exact words', long },
    { key: 'marked', label: 'Marked part', long },
    { key: 'note', label: 'Source on screen', optional },
  ],
  'on-camera': [
    { key: 'script', label: 'Script', long },
    { key: 'name', label: 'Name', optional },
    { key: 'role', label: 'Role', optional },
  ],
  soundbite: [
    { key: 'script', label: 'Spoken, exact words', long },
    { key: 'name', label: 'Name', optional },
    { key: 'role', label: 'Role', optional },
  ],
  labels: [
    { key: 'title', label: 'Title', long },
    { key: 'note', label: 'Source on screen', optional },
  ],
  end: [
    { key: 'question', label: 'Question', long },
    { key: 'callToAction', label: 'Where to read more', long },
  ],
}

const pictureLabels: Partial<Record<SceneType, string>> = {
  'two-pictures': 'Upper picture',
  'on-camera': 'Picture behind the person',
}

export const SceneSettings = observer(function SceneSettings() {
  const { reelStore, uiStore, playerStore } = useRootStore()
  const scene = uiStore.selectedScene
  if (!scene) return <ReelSettings />

  const { picture, keyword, review } = scene
  const { id: sceneId } = scene
  // A picture arrives after its upload. Until then the scene may have changed, so it is read again.
  const update = (change: object | ((current: Scene) => object), key?: string) => {
    const current = reelStore.scenes.find(({ id }) => id === sceneId)
    if (!current) return
    const values = typeof change === 'function' ? change(current) : change
    reelStore.updateScene({ ...current, ...values } as Scene, key)
  }
  // Here the words run along as subtitles, without keyword and text effect.
  const isSpeech = isSpeechScene(scene)

  return (
    <section
      aria-label="Scene settings"
      className="grid content-start gap-4 overflow-y-auto border-l p-4"
    >
      {review && <Review text={review} onDone={() => update({ review: undefined })} />}
      <Choice
        label="Scene type"
        options={sceneTypes}
        value={scene.type}
        onChange={(type) => reelStore.updateScene(changeType(scene, type))}
      />

      {textFields[scene.type].map(({ key, label, long, optional }) => {
        const Field = long ? Textarea : Input
        return (
          <Labelled key={key} label={label}>
            <Field
              value={(scene as unknown as Record<string, string | null>)[key] ?? ''}
              onFocus={() => playerStore.stop()}
              onChange={(event: { target: { value: string } }) => {
                const { value } = event.target
                update({ [key]: optional && !value ? null : value, changed: true }, key)
              }}
            />
          </Labelled>
        )
      })}
      {spokenText(scene) && <Voice />}
      {scene.type === 'bar-chart' && <Bars scene={scene} />}
      {scene.type === 'labels' && <Labels scene={scene} />}
      <SourceNote scene={scene} />

      {!isSpeech && (
        <>
          <Labelled label="Keyword">
            <Input
              value={keyword?.text ?? ''}
              placeholder="A phrase from the text"
              onFocus={() => playerStore.stop()}
              onChange={({ target: { value } }) =>
                update(
                  {
                    keyword: value
                      ? { style: 'serif-underline', replaces: null, ...keyword, text: value }
                      : null,
                  },
                  'keyword',
                )
              }
            />
          </Labelled>
          {keyword && !mainText(scene).includes(keyword.text) && (
            <p className="text-sm text-amber-800">This phrase is not in the text.</p>
          )}
          {keyword && (
            <Choice
              label="Keyword style"
              options={keywordStyles.labels}
              value={keyword.style}
              onChange={(style) => update({ keyword: { ...keyword, style } })}
            />
          )}
          <Choice
            label="Text effect"
            options={textEffects.labels}
            value={scene.textEffect}
            onChange={(textEffect) => update({ textEffect })}
          />
        </>
      )}

      <PicturePicker
        label={pictureLabels[scene.type] ?? 'Picture'}
        value={picture?.id ?? null}
        onChange={(id) =>
          update((current) => ({
            picture: id && { frame: 'full', effect: 'settle', ...current.picture, id, focus: null },
          }))
        }
      />
      {picture && scene.type !== 'labels' && (
        <>
          <FocusPicker
            label="Important spot"
            url={reelStore.pictures.find(({ id }) => id === picture.id)?.url}
            focus={picture.focus}
            onChange={(focus) => update({ picture: { ...picture, focus } })}
          />
          {scene.type !== 'two-pictures' && scene.type !== 'on-camera' && (
            <Choice
              label="Picture frame"
              options={pictureFrames.labels}
              value={picture.frame}
              onChange={(frame) => update({ picture: { ...picture, frame } })}
            />
          )}
          <Choice
            label="Picture effect"
            options={pictureEffects.labels}
            value={picture.effect}
            onChange={(effect) => update({ picture: { ...picture, effect } })}
          />
        </>
      )}
      {scene.type === 'two-pictures' && (
        <PicturePicker
          label="Lower picture"
          value={scene.secondPictureId || null}
          onChange={(id) => update({ secondPictureId: id ?? '' })}
        />
      )}
      <Extras scene={scene} canSpeak={!isSpeech} />
      <Choice
        label="Text position"
        options={textPositions.labels}
        value={scene.textPosition}
        onChange={(textPosition) => update({ textPosition })}
      />
      <Choice
        label="Background"
        options={backgrounds.labels}
        value={scene.background}
        onChange={(background) => update({ background })}
      />
      {uiStore.selectedIndex > 0 && (
        <Choice
          label="Transition into this scene"
          options={transitions.labels}
          value={scene.transition}
          onChange={(transition) => update({ transition })}
        />
      )}

      <div className="flex gap-2 border-t pt-4">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Move scene up"
          disabled={uiStore.selectedIndex === 0}
          onClick={() => reelStore.moveScene(scene.id, -1)}
        >
          <ArrowUp size={16} />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Move scene down"
          disabled={uiStore.selectedIndex === reelStore.scenes.length - 1}
          onClick={() => reelStore.moveScene(scene.id, 1)}
        >
          <ArrowDown size={16} />
        </Button>
        <Button
          variant="destructive"
          className="ml-auto"
          onClick={() => reelStore.removeScene(scene.id)}
        >
          <Trash2 size={16} /> Delete
        </Button>
      </div>
    </section>
  )
})

/** What belongs to the whole Reel and not to one scene. */
const ReelSettings = observer(function ReelSettings() {
  const { reelStore } = useRootStore()

  return (
    <section
      aria-label="Reel settings"
      className="grid content-start gap-4 overflow-y-auto border-l p-4"
    >
      {reelStore.problems.length > 0 && (
        <Review text={reelStore.problems.join(' ')} onDone={() => reelStore.clearProblems()} />
      )}
      {reelStore.scenes.some(spokenText) && <Voice />}
      <CoverSettings />
      <Labelled label="Caption">
        <Textarea
          value={reelStore.caption}
          onChange={({ target }) => reelStore.setCaption(target.value)}
        />
      </Labelled>
    </section>
  )
})

/** The still picture on the profile page. The profile next to it shows every change. */
const CoverSettings = observer(function CoverSettings() {
  const { reelStore } = useRootStore()
  const { cover, pictures } = reelStore
  const { headline, keyword, picture, changed } = cover
  const isMissing = !!keyword && !headline.includes(keyword)

  return (
    <fieldset className="grid gap-3 border-b pb-4">
      <legend className="mb-2 text-sm font-medium">Cover on the profile</legend>
      <div className="relative w-32 overflow-hidden rounded-lg">
        <ReelCover cover={cover} pictures={pictures} />
        {/* The profile page cuts off what is outside. */}
        <div className="absolute inset-x-0 top-0 h-[12.5%] border-b border-dashed border-white bg-black/50" />
        <div className="absolute inset-x-0 bottom-0 h-[12.5%] border-t border-dashed border-white bg-black/50" />
      </div>
      <Labelled label="Headline">
        <Textarea
          lang="de"
          value={headline}
          onChange={({ target }) =>
            reelStore.updateCover({ headline: target.value, changed: true }, 'headline')
          }
        />
      </Labelled>
      {changed && (
        <p className="rounded-lg bg-amber-100 px-3 py-2 text-sm text-amber-900">
          Headline changed. Check it against the article.
        </p>
      )}
      <Labelled label="Words that stand out">
        <Input
          lang="de"
          value={keyword ?? ''}
          onChange={({ target }) =>
            reelStore.updateCover({ keyword: target.value || null }, 'keyword')
          }
        />
      </Labelled>
      {isMissing && (
        <p className="text-sm text-muted-foreground">These words are not in the headline.</p>
      )}
      <PicturePicker
        label="Picture"
        value={picture?.id ?? null}
        onChange={(id) => reelStore.updateCover({ picture: id ? { id, focus: null } : null })}
      />
      {picture && (
        <FocusPicker
          label="Always visible"
          url={pictures.find(({ id }) => id === picture.id)?.url}
          focus={picture.focus}
          onChange={(focus) => reelStore.updateCover({ picture: { ...picture, focus } })}
        />
      )}
    </fieldset>
  )
})

/** Reads aloud what is said in the Reel. */
const Voice = observer(function Voice() {
  const { reelStore } = useRootStore()
  const { missesVoice, isCreatingVoice, voiceFailure } = reelStore
  if (!missesVoice) return <p className="text-sm text-muted-foreground">The voice is up to date.</p>

  return (
    <div className="grid justify-items-start gap-2 text-sm">
      <Button
        variant="outline"
        disabled={isCreatingVoice}
        onClick={() => void reelStore.createVoice()}
      >
        {isCreatingVoice ? <LoaderCircle size={16} className="animate-spin" /> : <Volume2 size={16} />}
        {isCreatingVoice ? 'Creating voice…' : 'Create voice'}
      </Button>
      {voiceFailure ? (
        <p role="alert" className="text-destructive">
          {voiceFailure}
        </p>
      ) : (
        <p className="text-muted-foreground">For everything spoken in this Reel that is new or has changed.</p>
      )}
    </div>
  )
})

/** What the QA agent could not get right. The editor decides. */
function Review({ text, onDone }: { text: string; onDone: () => void }) {
  return (
    <div className="rounded-lg bg-amber-100 px-3 py-2 text-sm text-amber-950">
      <p className="font-medium">Needs review</p>
      <p lang="de" className="mt-0.5">
        {text}
      </p>
      <Button variant="outline" size="sm" className="mt-2" onClick={onDone}>
        <CheckIcon size={16} /> Checked
      </Button>
    </div>
  )
}

function SourceNote({ scene: { sources, changed } }: { scene: Scene }) {
  if (!sources.length)
    return <p className="text-sm text-muted-foreground">Not linked to the article.</p>
  if (!changed)
    return <p className="text-sm text-muted-foreground">Based on {sources.join(', ')}.</p>
  return (
    <p className="rounded-lg bg-amber-100 px-3 py-2 text-sm text-amber-900">
      Text changed. Check it against {sources.join(', ')}.
    </p>
  )
}

const Bars = observer(function Bars({ scene }: { scene: SceneOf<'bar-chart'> }) {
  const { reelStore } = useRootStore()
  const { bars } = scene
  const setBars = (next: typeof bars, key?: string) =>
    reelStore.updateScene({ ...scene, bars: next, changed: true }, key)
  const change = (index: number, values: Partial<(typeof bars)[number]>, key?: string) =>
    setBars(
      bars.map((bar, i) => (i === index ? { ...bar, ...values } : bar)),
      key,
    )

  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 text-sm font-medium">Bars</legend>
      {bars.map((bar, i) => (
        <div key={i} className="flex items-center gap-1">
          <input
            type="radio"
            name="highlight"
            aria-label={`Highlight ${bar.label || `bar ${i + 1}`}`}
            title="Highlight"
            checked={bar.highlight}
            onChange={() => setBars(bars.map((b, n) => ({ ...b, highlight: n === i })))}
          />
          <Input
            aria-label="Label"
            value={bar.label}
            onChange={({ target }) => change(i, { label: target.value }, `bar-label-${i}`)}
          />
          <NumberInput
            label="Value"
            value={bar.value}
            onChange={(value) => change(i, { value }, `bar-value-${i}`)}
          />
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Remove bar"
            onClick={() => setBars(bars.filter((_, n) => n !== i))}
          >
            <X size={14} />
          </Button>
        </div>
      ))}
      {bars.length < 6 && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => setBars([...bars, { label: '', value: 0, highlight: false }])}
        >
          <Plus size={14} /> Add bar
        </Button>
      )}
    </fieldset>
  )
})

/** Always shows the stored number, except while someone types something like "1." or nothing. */
function NumberInput(props: { label: string; value: number; onChange: (value: number) => void }) {
  const { label, value, onChange } = props
  const [typed, setTyped] = useState<{ text: string; value: number } | null>(null)

  return (
    <Input
      aria-label={label}
      type="number"
      step="any"
      className="w-20"
      value={typed?.value === value ? typed.text : String(value)}
      onChange={({ target }) => {
        const number = target.valueAsNumber
        const isNumber = Number.isFinite(number)
        setTyped({ text: target.value, value: isNumber ? number : value })
        if (isNumber) onChange(number)
      }}
      onBlur={() => setTyped(null)}
    />
  )
}

const Labels = observer(function Labels({ scene }: { scene: SceneOf<'labels'> }) {
  const { reelStore } = useRootStore()
  const { labels } = scene
  const url = reelStore.pictures.find(({ id }) => id === scene.picture?.id)?.url
  const setLabels = (next: typeof labels, key?: string) =>
    reelStore.updateScene({ ...scene, labels: next, changed: true }, key)
  const change = (index: number, values: Partial<(typeof labels)[number]>, key?: string) =>
    setLabels(
      labels.map((label, i) => (i === index ? { ...label, ...values } : label)),
      key,
    )

  return (
    <fieldset className="grid gap-3">
      <legend className="mb-2 text-sm font-medium">Labels</legend>
      {labels.map(({ text, detail, x, y }, i) => (
        <div key={i} className="grid gap-2">
          <div className="flex items-center gap-1">
            <Input
              aria-label="Label"
              value={text}
              onChange={({ target }) => change(i, { text: target.value }, `label-text-${i}`)}
            />
            <Input
              aria-label="Second line"
              value={detail ?? ''}
              onChange={({ target }) =>
                change(i, { detail: target.value || null }, `label-detail-${i}`)
              }
            />
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Remove label"
              onClick={() => setLabels(labels.filter((_, n) => n !== i))}
            >
              <X size={14} />
            </Button>
          </div>
          <FocusPicker
            label="Spot on the picture"
            url={url}
            focus={{ x, y }}
            onChange={(spot) => change(i, spot)}
          />
        </div>
      ))}
      {labels.length < 5 && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => setLabels([...labels, { text: '', detail: null, x: 50, y: 50 }])}
        >
          <Plus size={14} /> Add label
        </Button>
      )}
    </fieldset>
  )
})

/** Parts any scene can have, folded away because most scenes need none of them. */
const Extras = observer(function Extras({ scene, canSpeak }: { scene: Scene; canSpeak: boolean }) {
  const { reelStore } = useRootStore()
  const { place, stickers, spoken, textLeaves } = scene
  const update = (change: Partial<Scene>, key?: string) =>
    reelStore.updateScene({ ...scene, ...change } as Scene, key)
  const setPlace = (change: Partial<NonNullable<typeof place>>, key?: string) => {
    const next = { text: '', detail: null, pin: false, ...place, ...change }
    update({ place: next.text || next.detail ? next : null, changed: true }, key)
  }

  return (
    <details className="grid gap-4">
      <summary className="cursor-pointer text-sm font-medium">Place, voice-over, stickers</summary>
      <div className="mt-4 grid gap-4">
        <Labelled label="Place or date">
          <Input
            value={place?.text ?? ''}
            onChange={({ target }) => setPlace({ text: target.value }, 'place')}
          />
        </Labelled>
        {place && (
          <>
            <Labelled label="Second line">
              <Input
                value={place.detail ?? ''}
                onChange={({ target }) =>
                  setPlace({ detail: target.value || null }, 'place-detail')
                }
              />
            </Labelled>
            <Check label="Map pin" checked={place.pin} onChange={(pin) => setPlace({ pin })} />
          </>
        )}
        {canReadAloud(scene) && (
          <Check
            label="Read the text aloud"
            checked={!!scene.readAloud}
            onChange={(readAloud) => update({ readAloud, spoken: null })}
          />
        )}
        {canSpeak && !isReadAloud(scene) && (
          <Labelled label="Voice-over, shown as subtitles">
            <Textarea
              value={spoken ?? ''}
              onChange={({ target }) =>
                update({ spoken: target.value || null, changed: true }, 'spoken')
              }
            />
          </Labelled>
        )}
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Stickers, up to three</legend>
          <div className="flex flex-wrap gap-2">
            {reelStore.pictures.map(({ id, name, url }) => {
              const isOn = stickers.includes(id)
              return (
                <button
                  key={id}
                  type="button"
                  title={name}
                  aria-pressed={isOn}
                  disabled={!isOn && stickers.length >= 3}
                  onClick={() =>
                    update({
                      stickers: isOn ? stickers.filter((s) => s !== id) : [...stickers, id],
                    })
                  }
                  className="size-10 overflow-hidden rounded-md border border-input disabled:opacity-40 aria-pressed:ring-2 aria-pressed:ring-primary aria-pressed:ring-offset-2"
                >
                  <img src={url} alt={name} className="size-full object-contain" />
                </button>
              )
            })}
          </div>
        </fieldset>
        <Check
          label="Text leaves before the scene ends"
          checked={textLeaves}
          onChange={(value) => update({ textLeaves: value })}
        />
      </div>
    </details>
  )
})

function Check(props: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input
        type="checkbox"
        checked={props.checked}
        onChange={({ target }) => props.onChange(target.checked)}
      />
      {props.label}
    </label>
  )
}

const PicturePicker = observer(function PicturePicker(props: {
  label: string
  value: string | null
  onChange: (id: string | null) => void
}) {
  const { label, value, onChange } = props
  const { reelStore } = useRootStore()
  const tile =
    'grid h-16 w-10 cursor-pointer place-items-center overflow-hidden rounded-md border border-input text-xs aria-pressed:ring-2 aria-pressed:ring-primary aria-pressed:ring-offset-2'

  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        <button type="button" aria-pressed={!value} onClick={() => onChange(null)} className={tile}>
          None
        </button>
        {reelStore.pictures.map(({ id, name, url }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === value}
            onClick={() => onChange(id)}
            className={tile}
            title={name}
          >
            <img src={url} alt={name} className="size-full object-cover" />
          </button>
        ))}
        <label className={`${tile} border-dashed focus-within:ring-2`} title="Add picture">
          <ImagePlus size={16} aria-hidden="true" />
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
            aria-label="Add picture"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) void reelStore.addPicture(file).then((id) => id && onChange(id))
            }}
          />
        </label>
      </div>
    </fieldset>
  )
})

/** Article photos are wide and get cropped. A click marks the spot that must stay visible. */
function FocusPicker(props: {
  label: string
  url: string | undefined
  focus: { x: number; y: number } | null
  onChange: (focus: { x: number; y: number }) => void
}) {
  const { label, url, onChange } = props
  const focus = props.focus ?? { x: 50, y: 50 }
  if (!url) return null

  return (
    <div className="grid gap-2">
      <p className="text-sm font-medium">{label}</p>
      <button
        type="button"
        aria-label={`${label}: click to set it`}
        className="relative w-fit cursor-crosshair overflow-hidden rounded-md"
        onClick={(event) => {
          const box = event.currentTarget.getBoundingClientRect()
          onChange({
            x: Math.round(((event.clientX - box.left) / box.width) * 100),
            y: Math.round(((event.clientY - box.top) / box.height) * 100),
          })
        }}
      >
        <img src={url} alt="" className="h-28 w-auto max-w-none" />
        <span
          className="absolute size-4 -translate-1/2 rounded-full border-2 border-white bg-primary shadow"
          style={{ left: `${focus.x}%`, top: `${focus.y}%` }}
        />
      </button>
    </div>
  )
}

function Choice<Key extends string>(props: {
  label: string
  options: Record<Key, string>
  value: Key
  onChange: (value: Key) => void
}) {
  return (
    <Labelled label={props.label}>
      <Select
        items={props.options}
        value={props.value}
        onValueChange={(value) => value && props.onChange(value as Key)}
      >
        <SelectTrigger size="sm" className="w-full" aria-label={props.label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false} align="start">
          {(Object.entries(props.options) as [Key, string][]).map(([value, label]) => (
            <SelectItem key={value} value={value}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Labelled>
  )
}

function Labelled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-2 text-sm font-medium">
      {label}
      {children}
    </label>
  )
}
