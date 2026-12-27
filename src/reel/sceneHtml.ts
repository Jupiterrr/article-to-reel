import {
  LABEL_STEP,
  mainText,
  pictureOf,
  isReadAloud,
  isSpeechScene,
  speechOf,
  type Picture,
  type Scene,
  type SceneOf,
  type Speech,
  type TimedScene,
} from './format'

const TEXT_WIDTH = 834 // px between the safe margins
const PICTURE_FADE = 0.3

export const escapeHtml = (text: string) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')

/** A call of one function in effects.js. */
export const effect = (name: string, ...args: (string | number)[]) =>
  `effects.${name}(${args.map((arg) => JSON.stringify(arg).replaceAll('<', '\\u003c')).join(', ')});`

type Rendered = { html: string; effects: string[] }

const wordsOf = (text: string) => text.split(/\s+/).filter(Boolean)
const wordSpans = (text: string) =>
  wordsOf(text)
    .map((word) => `<span class="w">${escapeHtml(word)}</span>`)
    .join(' ')
const longestWord = (text: string) => Math.max(1, ...wordsOf(text).map((word) => word.length))

/** Big for short texts, and never so big that the longest word does not fit. */
function sizeFor(text: string, scale: number) {
  const { length } = text
  const size = length <= 30 ? 104 : length <= 60 ? 88 : length <= 90 ? 74 : length <= 130 ? 64 : 54
  return Math.round(Math.min(size * scale, TEXT_WIDTH / (longestWord(text) * 0.6)))
}

/** The main text with its keyword and entrance effect. */
function mainHtml(
  scene: Scene,
  key: string,
  start: number,
  { at = 0.1, scale = 1 } = {},
): Rendered {
  const text = mainText(scene)
  if (!text) return { html: '', effects: [] }
  const { keyword, textEffect } = scene
  const size = sizeFor(text, scale)
  const index = keyword?.text ? text.indexOf(keyword.text) : -1
  const id = `#${key}`
  const begin = start + at
  const boxed = textEffect === 'typed' || textEffect === 'line-boxes'
  const effects: string[] = []

  let html = wordSpans(text)
  let wordsBefore = 0
  let wordsUntilKeyword = 0
  if (keyword && index >= 0) {
    // Whole words only: "Reform" also takes its quotation marks, and "Energie" all of "Energie-Krise".
    // The keyword often gets a line of its own, and nothing may be torn apart there.
    const before = text.slice(0, index).replace(/\S+$/, '')
    const rest = text.slice(index + keyword.text.length).replace(/^\S+/, '')
    const phrase = text.slice(before.length, text.length - rest.length)
    const isSerif = ['serif', 'serif-underline', 'box'].includes(keyword.style)
    // A short keyword gets as large as fits on its own line. If that is too small, it may wrap.
    const longest = Math.max(phrase.length, keyword.replaces?.length ?? 0)
    const oneLine = TEXT_WIDTH / (longest * 0.5)
    const wrapped = TEXT_WIDTH / (longestWord(phrase) * 0.56)
    const keywordSize =
      isSerif && !boxed && phrase.length <= 35
        ? Math.min(size * 1.6, keyword.replaces || oneLine >= size * 1.1 ? oneLine : wrapped)
        : null
    const words = keyword.replaces
      ? `<span class="swap"><span class="old">${wordSpans(keyword.replaces)}</span><span class="new">${escapeHtml(phrase)}</span></span>`
      : wordSpans(phrase)
    const line =
      keyword.style === 'serif-underline'
        ? '<svg class="underline" viewBox="0 0 400 24" preserveAspectRatio="none"><path pathLength="100" d="M4 14 C 80 4, 140 21, 220 12 S 340 7, 396 14"/></svg>'
        : ''
    wordsBefore = wordsOf(before).length
    wordsUntilKeyword = wordsBefore + wordsOf(phrase).length
    html = `${wordSpans(before)} <em class="${keyword.style}"${keywordSize ? ` style="font-size: ${Math.round(keywordSize)}px"` : ''}>${words}${line}</em> ${wordSpans(rest)}`
  }

  const gap = Math.min(0.25, 1.6 / Math.max(1, wordsOf(text).length))
  let keywordAt = begin + 0.5
  switch (textEffect) {
    case 'word-build':
      effects.push(effect('wordBuild', `${id} .main .w`, begin, gap))
      keywordAt = begin + wordsUntilKeyword * gap
      // Its box must not appear before its first word.
      if (keyword?.style === 'box' && index >= 0)
        effects.push(effect('show', `${id} em.box`, begin + wordsBefore * gap))
      break
    case 'wipe':
    case 'line-boxes':
      effects.push(effect('wipeIn', `${id} .main`, begin))
      break
    case 'rise':
      effects.push(effect('rise', `${id} .main`, begin))
      break
    case 'typed':
      effects.push(effect('typeWords', `${id} .main .w`, begin))
      keywordAt = begin + 0.7
      break
    case 'line-and-box':
      effects.push(effect('lineAndBox', `${id} .rule`, `${id} .paper`, `${id} .main`, begin))
      break
    case 'spread':
      effects.push(effect('spread', `${id} .main .w`, begin))
      break
    // The card is there from the first frame.
    case 'card':
      break
  }
  if (keyword && index >= 0) {
    if (keyword.style === 'serif-underline')
      effects.push(effect('drawLine', `${id} .underline path`, keywordAt + 0.4))
    if (keyword.style === 'marker')
      effects.push(effect('marker', `${id} em.marker`, keywordAt + 0.2, '#1f1f1f'))
    if (keyword.replaces) {
      effects.push(effect('hide', `${id} .old`, start + 2))
      effects.push(effect('wipeIn', `${id} .new`, start + 2, 0.4))
    }
  }

  if (textEffect === 'line-boxes') html = `<span class="lines">${html}</span>`
  const classes = [
    'main',
    textEffect,
    boxed ? '' : 'own-line',
    index >= 0 && keyword?.style === 'bold' ? 'lighter' : '',
  ].join(' ')
  html = `<p class="${classes}" style="font-size: ${size}px">${html}</p>`
  if (textEffect === 'line-and-box')
    html = `<div class="boxed"><div class="paper"></div>${html}<div class="rule"></div></div>`
  if (textEffect === 'card') html = `<div class="headline-card">${html}</div>`
  return { html, effects }
}

/** The picture behind or next to the text. */
function photoHtml(scene: Scene, key: string, start: number, seconds: number, picture: Picture) {
  const { frame, effect: name, focus } = scene.picture!
  const id = `#${key}`
  const src = escapeHtml(picture.url)
  const position = focus ? ` style="object-position: ${focus.x}% ${focus.y}%"` : ''
  const effects: string[] = []
  const photo = `${id} .photo:not(.second)`
  const image = `${photo} img`
  switch (name) {
    case 'settle':
      effects.push(effect('settle', photo, image, start))
      break
    case 'slow-zoom':
      effects.push(effect('slowZoom', image, start, seconds + PICTURE_FADE))
      break
    case 'punch-in':
      effects.push(effect('punchIn', image, start + seconds * 0.45))
      break
    case 'handheld':
      effects.push(effect('handheld', image, start, seconds + PICTURE_FADE))
      break
    case 'slide-in':
      effects.push(effect('slideIn', photo, start + 0.1))
      break
    case 'circle':
      effects.push(effect('drawLine', `${id} .ring circle`, start + 1, 0.4))
      break
  }
  const x = focus?.x ?? 50
  const y = focus?.y ?? 40
  const ring =
    name === 'circle'
      ? `<svg class="ring" style="left: ${x}%; top: ${y}%" viewBox="0 0 300 300"><circle cx="150" cy="150" r="140" pathLength="100"/></svg>`
      : ''
  return {
    html: `${frame === 'card' && scene.background !== 'black' ? `<img class="behind" src="${src}" alt="">` : ''}
      <div class="photo"><img src="${src}" alt=""${position}>${ring}${frame === 'full' && mainText(scene) ? '<div class="shade"></div>' : ''}</div>
      ${creditHtml(picture)}`,
    effects,
  }
}

const creditHtml = ({ credit }: Picture) =>
  credit ? `<p class="credit">© ${escapeHtml(credit)}</p>` : ''

const smallHtml = (name: 'lead' | 'last', text: string) =>
  text ? `<p class="small ${name}">${escapeHtml(text)}</p>` : ''

const noteHtml = (note: string | null) =>
  note ? `<p class="note">Quelle: ${escapeHtml(note)}</p>` : ''

function numberHtml(scene: SceneOf<'number'>, key: string, start: number): Rendered {
  const { value, unit, note } = scene
  const { length } = value + (unit && unit.length > 2 ? unit : '')
  const size = length <= 2 ? 460 : length <= 4 ? 340 : length <= 7 ? 230 : length <= 10 ? 160 : 110
  const main = mainHtml(scene, key, start, { at: 0.6 })
  return {
    html: `<div class="text"><p class="value" style="font-size: ${size}px">${escapeHtml(value)}${unit ? `<small>${escapeHtml(unit)}</small>` : ''}</p>${main.html}</div>${noteHtml(note)}`,
    effects: [effect('show', `#${key} .value`, start + 0.1), ...main.effects],
  }
}

function quoteHtml(scene: SceneOf<'quote'>, key: string, start: number): Rendered {
  const { label, name, role, quote } = scene
  const isCover = scene.picture?.frame === 'half' && scene.textPosition === 'top'
  const main = mainHtml(scene, key, start, { at: 0.3, scale: isCover ? 0.85 : 1 })
  const done = scene.textEffect === 'word-build' ? Math.min(1.6, wordsOf(quote).length * 0.25) : 0.6
  return {
    html: `<div class="text">${label ? `<p class="label">${escapeHtml(label)}</p>` : ''}<div class="mark">“</div>${main.html}<p class="name">${escapeHtml(name)}${role ? `<span>, ${escapeHtml(role)}</span>` : ''}</p></div>`,
    effects: [
      effect('show', `#${key} .mark`, start + 0.1),
      ...main.effects,
      effect('rise', `#${key} .name`, start + 0.7 + done),
    ],
  }
}

function chartHtml(scene: SceneOf<'bar-chart'>, key: string, start: number): Rendered {
  const { bars, unit, note } = scene
  // Bars start at zero. Negative ones go to the left, so zero moves to the right to make room.
  const highest = Math.max(...bars.map(({ value }) => value), 0)
  const lowest = Math.min(...bars.map(({ value }) => value), 0)
  const range = Math.max(highest - lowest, Number.MIN_VALUE)
  const zero = (-lowest / range) * 100
  const main = mainHtml(scene, key, start, { scale: 0.75 })
  const rows = bars.map(({ label, value, highlight }) => {
    const width = Math.max(1, (Math.abs(value) / range) * 100)
    const isNegative = value < 0
    const left = isNegative ? Math.max(0, zero - width) : Math.min(zero, 100 - width)
    const end = left + width
    // The amount is inside a long bar, at its tip. Next to a short bar it is where more room is.
    const isInside = width > 35
    const isBefore = isInside ? !isNegative : left > 100 - end
    const at = (isInside ? isNegative : isBefore) ? left : end
    const amount = `${value.toLocaleString('de-DE')}${unit ? ` ${unit}` : ''}`
    return `<div><p>${escapeHtml(label)}</p><div class="row"><div class="bar${highlight ? ' highlight' : ''}" style="margin-left: ${left}%; width: ${width}%; transform-origin: ${isNegative ? 'right' : 'left'}"></div><span class="amount${isInside ? ' inside' : ''}${isBefore ? ' before' : ''}" style="left: ${at}%">${escapeHtml(amount)}</span></div></div>`
  })
  return {
    html: `<div class="text">${main.html}<div class="bars${bars.length > 6 ? ' many' : ''}">${rows.join('')}</div></div>${noteHtml(note)}`,
    effects: [
      ...main.effects,
      effect('growBars', `#${key} .bar`, start + 0.8),
      effect('staggerShow', `#${key} .amount`, start + 1.1, 0.5),
    ],
  }
}

function documentHtml(scene: SceneOf<'document'>, key: string, start: number): Rendered {
  const { title, passage, marked, note } = scene
  const index = marked ? passage.indexOf(marked) : -1
  const text =
    index < 0
      ? escapeHtml(passage)
      : `${escapeHtml(passage.slice(0, index))}<em class="marker">${escapeHtml(marked)}</em>${escapeHtml(passage.slice(index + marked.length))}`
  return {
    html: `<div class="sheet"><h2>${escapeHtml(title)}</h2><p>${text}</p></div>${noteHtml(note)}`,
    effects: [
      effect('fade', `#${key} .sheet`, start + 0.1),
      ...(index < 0 ? [] : [effect('marker', `#${key} em.marker`, start + 1.2, '#1f1f1f')]),
    ],
  }
}

/** One line at a time, at speaking speed, with the spoken word marked. */
function subtitlesHtml(
  text: string,
  key: string,
  start: number,
  seconds: number,
  speech: Speech | null = null,
): Rendered {
  const words = wordsOf(text)
  const lines: string[][] = []
  for (const word of words) {
    const line = lines.at(-1)
    if (line && [...line, word].join(' ').length <= 28) line.push(word)
    else lines.push([word])
  }
  // With a voice, the words follow it. Without one, they are spread evenly.
  const pace = seconds / Math.max(1, words.length)
  const hasTimes = speech?.wordStarts.length === words.length
  const startOf = (word: number) =>
    start + (hasTimes ? (speech.wordStarts[word] ?? speech.seconds) : word * pace)
  const effects: string[] = []
  let spoken = 0
  const html = lines.map((line, i) => {
    const id = `${key}-line-${i}`
    effects.push(effect('show', `#${id}`, startOf(spoken)))
    const spans = line.map((word, n) => {
      const box = `#${id} .w:nth-child(${n + 1}) .spoken`
      effects.push(effect('show', box, startOf(spoken)))
      spoken += 1
      if (spoken < words.length) effects.push(effect('hide', box, startOf(spoken)))
      return `<span class="w"><span class="spoken"></span><b>${escapeHtml(word)}</b></span>`
    })
    if (i < lines.length - 1) effects.push(effect('hide', `#${id}`, startOf(spoken)))
    return `<p class="subtitle" id="${id}">${spans.join('')}</p>`
  })
  return { html: html.join(''), effects }
}

/** Stands in for the recording of a person. */
const presenter = `<svg class="presenter" viewBox="0 0 600 760">
      <g class="body"><path d="M10 760c0-230 90-340 290-340s290 110 290 340z" fill="#491296"/><path d="M215 425l85 130 85-130-40-15h-90z" fill="#f9edfe"/></g>
      <g class="head"><path d="M250 330h100v95c0 50-100 50-100 0z" fill="#a56bea"/><ellipse cx="300" cy="215" rx="125" ry="155" fill="#bd85ff"/><path d="M172 225C150 60 235 25 310 30c105 5 145 85 118 195-18-60-50-92-88-104-62 28-132 14-150 44-10 16-14 34-18 60z" fill="#2c0066"/><circle cx="256" cy="215" r="10" fill="#2c0066"/><circle cx="344" cy="215" r="10" fill="#2c0066"/><ellipse class="mouth" cx="300" cy="295" rx="26" ry="4" fill="#2c0066"/></g>
    </svg>`

/** Moving people instead of the ones in the original. With two pictures, there is one in each half. */
function standInHtml({ scene, start, seconds }: TimedScene, key: string): Rendered {
  const count = scene.type === 'two-pictures' ? 2 : 1
  const people = Array.from({ length: count }, (_, i) => `person-${i}`)
  return {
    html: people
      .map((name) =>
        count === 1
          ? `<div class="${name}">${presenter}</div>`
          : `<div class="person-half ${name}">${presenter}</div>`,
      )
      .join(''),
    effects: people.map((name) => effect('talk', `#${key} .${name}`, start, seconds)),
  }
}

/** Someone speaks: their name and the words as subtitles. A part still to be filmed gets a placeholder. */
function speakerHtml(
  scene: SceneOf<'on-camera'> | SceneOf<'soundbite'>,
  key: string,
  start: number,
  seconds: number,
): Rendered {
  const { type, script, name, role } = scene
  const speech = speechOf(scene)
  const subtitles = subtitlesHtml(script, key, start, seconds, speech)
  const isOnCamera = type === 'on-camera'
  const placeholder =
    // The whole script is only visible in stills, where the subtitles would show a few words of it.
    isOnCamera
      ? `${presenter}<p class="record">To be recorded, ${seconds} s</p><p class="script">${escapeHtml(script)}</p>`
      : ''
  return {
    html: `${placeholder}${name ? `<div class="name-tag"><p>${escapeHtml(name)}</p>${role ? `<p>${escapeHtml(role)}</p>` : ''}</div>` : ''}${subtitles.html}`,
    effects: [
      ...subtitles.effects,
      ...(isOnCamera ? [effect('talk', `#${key} .presenter`, start, speech?.seconds ?? seconds)] : []),
      ...(name ? [effect('rise', `#${key} .name-tag`, start + 0.6)] : []),
    ],
  }
}

/** The labels stand in a column on the right. A line leads from each one to its spot. */
function labelsHtml(
  scene: SceneOf<'labels'>,
  key: string,
  start: number,
  picture?: Picture,
): Rendered {
  const { labels, note } = scene
  const main = mainHtml(scene, key, start, { scale: 0.75 })
  const column = labels.map((_, i) => i).sort((a, b) => labels[a].y - labels[b].y)
  const id = `#${key}`
  const effects = [...main.effects]
  const html = labels.map(({ text, detail, x, y }, i) => {
    const row = ((column.indexOf(i) + 0.5) / labels.length) * 100
    const at = start + 0.8 + i * LABEL_STEP
    effects.push(effect('drawLine', `${id} .lead-${i} path`, at, 0.35))
    effects.push(effect('fade', `${id} .label-${i}`, at + 0.25, 0.25))
    return `<svg class="lead-${i}" viewBox="0 0 100 100" preserveAspectRatio="none"><path pathLength="100" d="M${x} ${y} Q ${(x + 78) / 2} ${row} 78 ${row}"/></svg>
      <p class="spot-label label-${i}" style="top: ${row}%"><b>${escapeHtml(text)}</b>${detail ? `<span>${escapeHtml(detail)}</span>` : ''}</p>`
  })
  return {
    html: `<div class="text">${main.html}</div><div class="labelled">${picture ? `<img src="${escapeHtml(picture.url)}" alt="">${creditHtml(picture)}` : ''}${html.join('')}</div>${noteHtml(note)}`,
    effects,
  }
}

/** Scenes that speak their own text have no voice-over. Older drafts may still contain one. */
const hasVoiceOver = (scene: Scene) =>
  !!scene.spoken && !isReadAloud(scene) && !isSpeechScene(scene)

/** Parts any scene can have: place, stickers and a voice-over. */
function extrasHtml(
  { scene, start, seconds }: TimedScene,
  key: string,
  pictures: Picture[],
): Rendered {
  const { place, stickers, spoken, textLeaves } = scene
  const html: string[] = []
  const effects: string[] = []
  if (place) {
    html.push(
      `<div class="place">${place.pin ? '<svg viewBox="0 0 24 24"><path d="M12 1a8 8 0 0 0-8 8c0 6 8 14 8 14s8-8 8-14a8 8 0 0 0-8-8Zm0 11a3 3 0 1 1 0-6 3 3 0 0 1 0 6Z"/></svg>' : ''}<p><b>${escapeHtml(place.text)}</b>${place.detail ? `<span>${escapeHtml(place.detail)}</span>` : ''}</p></div>`,
    )
    effects.push(effect('wipeIn', `#${key} .place`, start + 0.1, 0.35))
  }
  const found = stickers.flatMap((id) => pictures.find((picture) => picture.id === id) ?? [])
  if (found.length) {
    html.push(
      `<div class="stickers">${found.map(({ url }) => `<img src="${escapeHtml(url)}" alt="">`).join('')}</div>`,
    )
    effects.push(effect('pop', `#${key} .stickers img`, start + 0.2, 0.25))
  }
  if (spoken && hasVoiceOver(scene)) {
    const subtitles = subtitlesHtml(spoken, key, start, seconds, speechOf(scene))
    html.push(subtitles.html)
    effects.push(...subtitles.effects)
  }
  if (textLeaves) effects.push(effect('wipeOut', `#${key} .text`, start + seconds - 0.4))
  return { html: html.join(''), effects }
}

function contentHtml(
  { scene, start, seconds }: TimedScene,
  key: string,
  at: number,
  picture?: Picture,
): Rendered {
  const id = `#${key}`
  switch (scene.type) {
    case 'number':
      return numberHtml(scene, key, start)
    case 'quote':
      return quoteHtml(scene, key, start)
    case 'bar-chart':
      return chartHtml(scene, key, start)
    case 'document':
      return documentHtml(scene, key, start)
    case 'on-camera':
    case 'soundbite':
      return speakerHtml(scene, key, start, seconds)
    case 'labels':
      return labelsHtml(scene, key, start, picture)
    case 'opener':
    case 'fact':
    case 'two-pictures': {
      const main = mainHtml(scene, key, start, {
        at,
        scale: scene.type === 'two-pictures' ? 0.75 : 1,
      })
      const label = scene.type === 'opener' ? scene.label : null
      if (!main.html && !label) return main
      return {
        html: `<div class="text">${label ? `<p class="label">${escapeHtml(label)}</p>` : ''}${main.html}</div>`,
        effects: [...(label ? [effect('show', `${id} .label`, start + at)] : []), ...main.effects],
      }
    }
    case 'steps': {
      const isHalf = scene.picture?.frame === 'half'
      const main = mainHtml(scene, key, start, { at: 0.7, scale: isHalf ? 0.75 : 1 })
      return {
        html: `<div class="text">${smallHtml('lead', scene.leadIn)}${main.html}${smallHtml('last', scene.explanation)}</div>`,
        effects: [
          ...(scene.leadIn ? [effect('rise', `${id} .lead`, start + 0.1)] : []),
          ...main.effects,
          ...(scene.explanation ? [effect('rise', `${id} .last`, start + 2)] : []),
        ],
      }
    }
    case 'list-item': {
      const main = mainHtml(scene, key, start, { at: 0.3 })
      return {
        html: `<p class="digit">${escapeHtml(scene.number)}</p><div class="text">${main.html}${smallHtml('last', scene.text)}</div>`,
        effects: [
          effect('show', `${id} .digit`, start + 0.05),
          ...main.effects,
          ...(scene.text ? [effect('rise', `${id} .last`, start + 1.4)] : []),
        ],
      }
    }
    case 'context': {
      const main = mainHtml(scene, key, start, { at: 0.4, scale: 0.7 })
      return {
        html: `<div class="text"><p class="label">${escapeHtml(scene.label)}</p>${main.html}<p class="small last">${escapeHtml(scene.explanation)}</p>${noteHtml(scene.note)}</div>`,
        effects: [
          effect('fade', `${id} .text`, start + 0.1),
          ...main.effects,
          effect('rise', `${id} .last`, start + 1.2),
        ],
      }
    }
    case 'end': {
      const main = mainHtml(scene, key, start)
      return {
        html: `<div class="text">${main.html}<p class="small last">${escapeHtml(scene.callToAction)}</p></div><p class="logo"><i>The</i>Pioneer</p>`,
        effects: [...main.effects, effect('rise', `${id} .last`, start + 1.6)],
      }
    }
  }
}

const dimmedTypes: Scene['type'][] = [
  'steps',
  'number',
  'quote',
  'bar-chart',
  'list-item',
  'context',
  'document',
  'end',
]

const hasPerson = ({ type, standIn }: Scene) => type === 'on-camera' || !!standIn

/** The person stands in front of a full picture or below a half one. No picture means a large person. */
function withPersonPicture(scene: Scene, pictures: Picture[]): Scene {
  if (!hasPerson(scene) || !scene.picture) return scene
  const isHalf = scene.type === 'on-camera' && scene.picture.frame === 'half'
  const frame = isHalf ? ('half' as const) : ('full' as const)
  const picture = pictureOf(scene, pictures) ? { ...scene.picture, frame } : null
  return { ...scene, picture }
}

/** How long the scene before must stay visible underneath this one. */
export const overlapOf = ({ picture, transition }: Scene) =>
  transition === 'blur'
    ? 0.15
    : transition === 'whip'
      ? 0.2
      : picture?.effect === 'settle'
        ? PICTURE_FADE
        : 0

export function sceneHtml(timed: TimedScene, index: number, tail: number, pictures: Picture[]) {
  const { start, seconds } = timed
  const scene = withPersonPicture(timed.scene, pictures)
  const key = `scene-${index}`
  const picture = pictureOf(scene, pictures)
  // Labels are placed on their picture, so that scene draws it itself.
  const photo = picture && scene.type !== 'labels' && photoHtml(scene, key, start, seconds, picture)
  // Text of a picture that fades in waits until the picture before is gone.
  const waits = index > 0 && photo && scene.picture?.effect === 'settle'
  const content = contentHtml({ scene, start, seconds }, key, waits ? PICTURE_FADE : 0.1, picture)
  const extras = extrasHtml(timed, key, pictures)
  const standIn = scene.standIn ? standInHtml(timed, key) : { html: '', effects: [] }
  const effects = [
    ...(photo ? photo.effects : []),
    ...standIn.effects,
    ...content.effects,
    ...extras.effects,
  ]
  const frame = photo ? scene.picture!.frame : ''

  let second = ''
  if (scene.type === 'two-pictures') {
    const lower = pictures.find(({ id }) => id === scene.secondPictureId)
    if (lower)
      second = `<div class="photo second"><img src="${escapeHtml(lower.url)}" alt="">${creditHtml(lower)}</div>`
    if (scene.grey) {
      const greyed = scene.grey === 'second' ? '.photo.second' : '.photo:not(.second)'
      effects.push(effect('greyOut', `#${key} ${greyed} img`, start + seconds * 0.5))
    }
  }

  const classes = [
    'clip',
    `type-${scene.type}`,
    hasPerson(scene) ? 'has-person' : '',
    `text-${scene.textPosition}`,
    scene.background,
    frame,
    frame === 'full' ? '' : 'on-colour',
    hasVoiceOver(scene) ? 'spoken-over' : '',
    scene.stickers.length ? 'has-stickers' : '',
    scene.textLeaves ? 'leaves' : '',
    scene.place ? 'has-place' : '',
    frame === 'full' && dimmedTypes.includes(scene.type) ? 'dimmed' : '',
  ]
    .filter(Boolean)
    .join(' ')
  // A full picture covers the ground. Leaving it out lets the scene before shine through the fade.
  const ground = frame === 'full' ? '' : '<div class="ground"></div>'
  return {
    html: `
    <section id="${key}" class="${classes}" data-start="${start}" data-duration="${seconds + tail}" data-track-index="${index % 2}">
      ${ground}${photo ? photo.html : ''}${second}${standIn.html}${content.html}${extras.html}
    </section>`,
    effects,
  }
}
