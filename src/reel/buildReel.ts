import sansUrl from '@fontsource-variable/outfit/files/outfit-latin-wght-normal.woff2?url'
import serifItalicUrl from '@fontsource-variable/source-serif-4/files/source-serif-4-latin-wght-italic.woff2?url'
import serifUrl from '@fontsource-variable/source-serif-4/files/source-serif-4-latin-wght-normal.woff2?url'
import runtimeUrl from '@hyperframes/core/runtime?url'
import gsapUrl from 'gsap/dist/gsap.min.js?url'
import effectsJs from './effects.js?raw'
import handheldPath from './handheldPath.js?raw'
import { speechOf, type Brand, type PlayableReel } from './format'
import css from './player.css?raw'
import { effect, escapeHtml, overlapOf, sceneHtml } from './sceneHtml'

const fontFace = (family: string, url: string, style = 'normal') =>
  `@font-face { font-family: '${family}'; src: url('${url}') format('woff2'); font-weight: 100 900; font-style: ${style}; }`

/** Part of a scene after which all of its text has appeared. */
export const STILL_MOMENT = 0.85

/** Turns our own Reel format into one HyperFrames page. */
export function buildReel({ timedScenes, pictures, music, brand }: PlayableReel) {
  const total = timedScenes.reduce((sum, { seconds }) => sum + seconds, 0)
  const scenes = timedScenes.map((timed, i) => {
    const next = timedScenes[i + 1]
    return sceneHtml(timed, i, next ? overlapOf(next.scene) : 0, pictures)
  })

  const voices = timedScenes.flatMap(({ scene, start }, i) => {
    const speech = speechOf(scene)
    if (!speech) return []
    return `<audio id="speech-${i}" src="${escapeHtml(speech.url)}" data-start="${start}" data-duration="${speech.seconds}" data-volume="1"></audio>`
  })
  // Music stays in the background while someone speaks.
  const musicVolume = voices.length ? 0.15 : 0.6

  const panels: string[] = []
  const transitions = timedScenes.flatMap(({ scene, start }, i) => {
    if (i === 0) return []
    const from = `#scene-${i - 1}`
    const to = `#scene-${i}`
    if (scene.transition === 'blur') return effect('blurFade', from, to, start)
    if (scene.transition === 'whip') return effect('whip', from, to, start)
    if (scene.transition === 'cut') return []
    panels.push(
      `<div id="wipe-${i}" class="clip wipe-panel" data-start="${start - 0.25}" data-duration="0.5" data-track-index="2"></div>`,
    )
    return effect('colourWipe', `#wipe-${i}`, start)
  })

  return page(
    brand,
    `<script src="${runtimeUrl}"></script>`,
    `<div id="root" data-composition-id="reel" data-start="0" data-duration="${total}" data-width="1080" data-height="1920">${scenes.map(({ html }) => html).join('')}
      ${panels.join('\n      ')}
      ${voices.join('\n      ')}
      ${music ? `<audio id="music" src="${escapeHtml(music)}" data-start="0" data-duration="${total}" data-volume="${musicVolume}" data-fade-out="1.5"></audio>` : ''}
    </div>`,
    `${[...scenes.flatMap(({ effects }) => effects), ...transitions].join('\n      ')}
      window.__timelines = { reel: timeline };`,
  )
}

/**
 * Every scene as a still, side by side in one page. A page per still would be slow with many Reels.
 * Moves through the Reel once and keeps a copy of each scene when all its text has appeared.
 */
export function buildStills(
  { timedScenes, pictures, brand }: PlayableReel,
  { columns, gap }: { columns: number; gap: number },
) {
  const scenes = timedScenes.map((timed, i) => sceneHtml(timed, i, 0, pictures))
  const moments = timedScenes.map(({ start, seconds }) => start + seconds * STILL_MOMENT)

  return page(
    brand,
    `<style>
      body { background: none; overflow: hidden; }
      #stills { display: grid; grid-template-columns: repeat(${columns}, minmax(0, 1fr)); gap: ${gap}px; }
      #stills > div { position: relative; aspect-ratio: 9 / 16; overflow: hidden; border-radius: 12px; }
      .type-on-camera .subtitle { display: none; }
      .script { display: block; position: absolute; left: 60px; right: 60px; top: 390px; margin: 0; padding: 24px 28px; background: rgb(44 0 102 / 0.85); color: white; font: 500 52px/1.35 var(--sans); }
      #stills #root { position: absolute; transform-origin: 0 0; }
    </style>`,
    `<div id="root">${scenes.map(({ html }) => html).join('')}</div><div id="stills"></div>`,
    `${scenes.flatMap(({ effects }) => effects).join('\n      ')}
      const root = document.getElementById('root');
      const stills = document.getElementById('stills');
      ${JSON.stringify(moments)}.forEach((moment, i) => {
        timeline.seek(moment);
        const still = document.createElement('div');
        const frame = root.cloneNode(false);
        frame.append(document.getElementById('scene-' + i).cloneNode(true));
        still.append(frame);
        stills.append(still);
      });
      root.remove();
      const fit = () => {
        for (const { firstChild, clientWidth } of stills.children)
          firstChild.style.transform = 'scale(' + clientWidth / 1080 + ')';
      };
      new ResizeObserver(fit).observe(stills);
      fit();`,
  )
}

function page(brand: Brand | undefined, head: string, body: string, script: string) {
  return `<!doctype html>
<html lang="de">
  <head>
    <meta charset="utf-8">
    <script src="${gsapUrl}"></script>
    <style>
      ${fontFace('Outfit Variable', sansUrl)}
      ${fontFace('Source Serif 4 Variable', serifUrl)}
      ${fontFace('Source Serif 4 Variable', serifItalicUrl, 'italic')}
      ${css}
      ${
        brand
          ? `:root { ${Object.entries(brand.look)
              .map((entry) => entry.join(': '))
              .join('; ')} }`
          : ''
      }
    </style>
    ${head}
  </head>
  <body>
    ${body}
    <script>
      ${handheldPath}
      ${effectsJs}
      ${script}
    </script>
  </body>
</html>`
}
