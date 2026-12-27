import type { ReactNode } from 'react'
import './effectIcon.css'

// Tiny drawings of a phone screen, 36 by 48. At rest each one shows a telling moment of its effect.
// The "move-…" classes play the movement while the mouse is over the menu entry.

const ground = '#5a1cb0'
const white = '#fff'
const ice = '#b9dcff'
const ink = '#1c1c22'
const red = '#ff4d5e'

type Move = { move?: string }

function Photo({ move, night }: Move & { night?: boolean }) {
  return (
    <g className={move}>
      <rect width="36" height="48" fill={night ? '#33245c' : '#c9b6f2'} />
      <circle cx="26" cy="11" r="4" fill={night ? '#e9e2ff' : '#fff3c4'} />
      <path d="M0 32 11 19l9 11 6-6 10 9v15H0Z" fill={night ? '#20153f' : '#9474d8'} />
    </g>
  )
}

/** Lines of text. Later lines move a little later. */
function Lines(props: Move & { x?: number; y: number; widths?: number[]; fill?: string }) {
  const { move, x = 5, y, widths = [24, 16], fill = white } = props
  return widths.map((width, i) => (
    <rect
      key={i}
      className={move}
      style={{ animationDelay: `${i * 0.2}s` }}
      x={x}
      y={y + i * 6}
      width={width}
      height="3.5"
      rx="1"
      fill={fill}
    />
  ))
}

function Person(props: Move & { x: number; y: number; size?: number; fill?: string }) {
  const { move, x, y, size = 1, fill = white } = props
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <g className={move} fill={fill}>
        <circle cy="-7" r="4.5" />
        <path d="M-9 8c0-6 4-9 9-9s9 3 9 9Z" />
      </g>
    </g>
  )
}

function Word(props: { children: string; x?: number; y?: number; size?: number } & SerifProps) {
  const { children, x = 18, y = 30, size = 18, serif, weight = 700, fill = white, move } = props
  return (
    <text
      className={move}
      x={x}
      y={y}
      textAnchor="middle"
      fontSize={size}
      fontWeight={weight}
      fontFamily={serif ? 'Georgia, serif' : undefined}
      fontStyle={serif ? 'italic' : undefined}
      fill={fill}
    >
      {children}
    </text>
  )
}
type SerifProps = Move & { serif?: boolean; weight?: number; fill?: string }

const underline = (y: number) => (
  <path className="move-draw" pathLength="100" d={`M7 ${y}q6-2 11 0t11 0`} {...stroke(ice)} />
)
const stroke = (color: string, width = 1.6) => ({
  fill: 'none',
  stroke: color,
  strokeWidth: width,
  strokeLinecap: 'round' as const,
})
const quoteMark = (y: number) => (
  <Word x={9} y={y} size={20} serif>
    {'“'}
  </Word>
)
const subtitle = (
  <g>
    <rect x="5" y="37" width="26" height="5" rx="1" fill="#0009" />
    <rect className="move-along" x="7" y="38.2" width="7" height="2.6" rx="0.6" fill={white} />
  </g>
)
const arrow = (d: string) => <path d={d} {...stroke(white, 1.8)} strokeLinejoin="round" />

const icons: Record<string, ReactNode> = {
  // Scene types
  opener: (
    <>
      <Photo />
      <Lines y={30} widths={[26, 18]} move="move-show" />
    </>
  ),
  'opener-half': (
    <>
      <svg y="24" width="36" height="24" viewBox="0 10 36 24" preserveAspectRatio="xMidYMid slice">
        <Photo />
      </svg>
      <Lines y={8} widths={[26, 18]} move="move-show" />
    </>
  ),
  fact: (
    <>
      <Photo />
      <Lines y={35} widths={[22]} move="move-wipe" />
    </>
  ),
  steps: (
    <>
      <Lines y={9} widths={[15]} fill={ice} move="move-show" />
      <rect className="move-show" x="5" y="19" width="26" height="6" rx="1" fill={white} />
      <Lines y={31} widths={[18, 13]} fill={ice} move="move-show" />
    </>
  ),
  number: (
    <>
      <Word y={27} size={19} serif move="move-pop">
        18
      </Word>
      <Lines x={8} y={33} widths={[20]} fill={ice} />
    </>
  ),
  quote: (
    <>
      <svg width="36" height="20" viewBox="0 8 36 20" preserveAspectRatio="xMidYMid slice">
        <Photo />
      </svg>
      {quoteMark(38)}
      <Lines y={31} widths={[24, 14]} move="move-show" />
    </>
  ),
  'quote-full': (
    <>
      <Photo night />
      {quoteMark(31)}
      <Lines y={25} widths={[24, 14]} move="move-show" />
    </>
  ),
  'bar-chart': (
    <>
      <rect width="36" height="48" fill="#f1eafb" />
      {[26, 20, 14, 7].map((width, i) => (
        <rect
          key={width}
          className="move-grow"
          style={{ animationDelay: `${i * 0.2}s` }}
          x="5"
          y={10 + i * 8}
          width={width}
          height="5"
          rx="1"
          fill={i === 3 ? red : '#a873ff'}
        />
      ))}
    </>
  ),
  'list-item': (
    <>
      <Word x={11} y={25} size={24}>
        1
      </Word>
      <Lines y={31} widths={[25, 17]} move="move-show" />
    </>
  ),
  context: (
    <>
      <Photo night />
      <rect x="4" y="14" width="28" height="22" rx="2" fill={ground} />
      <rect x="7" y="17" width="9" height="3" rx="0.6" fill={red} />
      <Lines x={7} y={23} widths={[21, 14]} move="move-wipe" />
    </>
  ),
  'two-pictures': (
    <>
      <svg width="36" height="24" viewBox="0 9 36 24" preserveAspectRatio="xMidYMid slice">
        <Photo night />
      </svg>
      <svg y="24" width="36" height="24" viewBox="0 9 36 24" preserveAspectRatio="xMidYMid slice">
        <Photo />
      </svg>
      <rect className="move-wipe" x="7" y="20.5" width="22" height="7" rx="1" fill={white} />
    </>
  ),
  document: (
    <>
      <Photo night />
      <rect x="6" y="9" width="24" height="30" rx="1" fill={white} />
      <rect className="move-grow" x="8" y="20" width="19" height="5" fill="#8fc4ff" />
      <Lines x={9} y={14} widths={[12, 17, 15, 17]} fill="#777" />
    </>
  ),
  'on-camera': (
    <>
      <Person x={18} y={32} size={1.5} move="move-talk" />
      <circle className="move-blink" cx="6" cy="6" r="2.2" fill={red} />
      {subtitle}
    </>
  ),
  soundbite: (
    <>
      <rect width="36" height="48" fill="#9474d8" />
      <Person x={18} y={36} size={2} fill="#e9e2ff" />
      {subtitle}
    </>
  ),
  'soundbite-round': (
    <>
      <circle cx="18" cy="19" r="10.5" fill="#9474d8" stroke={white} />
      <Person x={18} y={22} size={0.85} />
      {subtitle}
    </>
  ),
  labels: (
    <>
      <Photo />
      <path className="move-draw" pathLength="100" d="M9 30Q12 15 19 15" {...stroke(ground)} />
      <rect className="move-pop" x="18" y="11" width="14" height="7" rx="1" fill={ground} />
      <path className="move-draw" pathLength="100" d="M12 38Q14 31 19 31" {...stroke(ground)} />
      <rect className="move-pop" x="18" y="27" width="14" height="7" rx="1" fill={ground} />
    </>
  ),
  'format-ident': (
    <>
      <rect className="move-wipe" y="17" width="36" height="14" fill={white} />
      <Lines x={7} y={20} widths={[22, 13]} fill={ground} />
    </>
  ),
  'on-camera-corner': (
    <>
      <Photo />
      <Person x={11} y={41} size={1.2} fill={ground} move="move-talk" />
    </>
  ),
  end: (
    <>
      <Word y={27} size={22} move="move-pop">
        ?
      </Word>
      <rect x="8" y="34" width="20" height="6" rx="3" fill={ice} />
    </>
  ),

  // Text effects
  'text-word-build': (
    <>
      {[0, 1, 2, 3].map((i) => (
        <rect
          key={i}
          className="move-show"
          style={{ animationDelay: `${i * 0.2}s` }}
          x={i % 2 ? 19 : 5}
          y={i < 2 ? 18 : 26}
          width="12"
          height="4.5"
          rx="1"
          fill={white}
          opacity={1 - i * 0.26}
        />
      ))}
    </>
  ),
  'text-wipe': (
    <>
      <Lines y={18} widths={[26, 26]} fill="#8d5bd6" />
      <g className="move-wipe">
        <Lines y={18} widths={[15, 15]} />
        <path d="M22.5 14v16" {...stroke(ice)} />
      </g>
    </>
  ),
  'text-rise': (
    <>
      <Lines y={12} widths={[26, 18]} move="move-rise" />
      {arrow('M18 40V28m-4 4 4-4 4 4')}
    </>
  ),
  'text-typed': (
    <>
      <rect className="move-wipe" x="4" y="16" width="25" height="8" fill={white} />
      <rect className="move-wipe" x="4" y="24" width="15" height="8" fill={white} />
      <Lines x={6} y={18.2} widths={[21]} fill={ink} />
      <Lines x={6} y={26.2} widths={[11]} fill={ink} />
      <path className="move-blink" d="M22 25v6" {...stroke(white)} />
    </>
  ),
  'text-line-boxes': (
    <>
      <Photo />
      <rect className="move-wipe" x="4" y="24" width="27" height="7.5" fill={ground} />
      <rect className="move-wipe" x="4" y="32.5" width="18" height="7.5" fill={ground} />
      <Lines x={6} y={26} widths={[23]} />
      <Lines x={6} y={34.5} widths={[14]} />
    </>
  ),
  'text-line-and-box': (
    <>
      <rect className="move-rise" x="5" y="14" width="26" height="17" fill={white} />
      <Lines x={8} y={17.5} widths={[20, 13]} fill={ink} />
      <rect className="move-grow" x="5" y="32" width="26" height="2.5" fill={red} />
    </>
  ),
  'text-spread': (
    <>
      <Lines x={9} y={14} widths={[18]} move="move-spread" />
      {arrow('M4 30h9m-3-3 3 3-3 3M32 30h-9m3-3-3 3 3 3')}
    </>
  ),
  'text-card': (
    <>
      <Photo />
      <rect x="4" y="21" width="28" height="19" rx="2.5" fill={white} />
      <Lines x={8} y={25.5} widths={[20, 13]} fill={ink} />
    </>
  ),

  // Keywords
  'keyword-serif-underline': (
    <>
      <Word serif>Aa</Word>
      {underline(36)}
    </>
  ),
  'keyword-serif': <Word serif>Aa</Word>,
  'keyword-box': (
    <>
      <rect className="move-wipe" x="4" y="14" width="28" height="21" fill={white} />
      <Word serif fill={ground}>
        Aa
      </Word>
    </>
  ),
  'keyword-marker': (
    <>
      <rect className="move-grow" x="4" y="18" width="28" height="15" fill={ice} />
      <Word fill={ink}>Aa</Word>
    </>
  ),
  'keyword-bold': (
    <>
      <Word x={10} weight={200}>
        A
      </Word>
      <Word x={25} weight={900}>
        A
      </Word>
    </>
  ),
  'keyword-colour': (
    <>
      <Word x={10}>A</Word>
      <Word x={25} fill="#6fc3ff" move="move-blink">
        A
      </Word>
    </>
  ),
  'keyword-swap': (
    <>
      <Lines x={7} y={12} widths={[22]} fill="#a98be0" />
      <path d="M5 13.8h26" {...stroke(red)} />
      {arrow('M18 19v7m-3-3 3 3 3-3')}
      <rect className="move-pop" x="6" y="30" width="24" height="7" rx="1" fill={white} />
    </>
  ),

  // Pictures
  'picture-settle': (
    <>
      <Photo move="move-settle" />
      <rect x="3" y="4" width="30" height="40" {...stroke(white, 1)} opacity="0.5" />
      <rect x="8" y="11" width="20" height="26" {...stroke(white, 1.6)} />
    </>
  ),
  'picture-still': <Photo />,
  'picture-slow-zoom': (
    <>
      <Photo move="move-zoom" />
      {arrow('M14 20 7 11m0 6v-6h6M22 28l7 9m0-6v6h-6')}
    </>
  ),
  'picture-punch-in': (
    <>
      <Photo move="move-punch" />
      {arrow('M9 17v-6h6M27 17v-6h-6M9 31v6h6M27 31v6h-6')}
    </>
  ),
  'picture-circle': (
    <>
      <Photo />
      <circle className="move-draw" pathLength="100" cx="26" cy="11" r="7.5" {...stroke(red, 2)} />
    </>
  ),
  'picture-handheld': (
    <>
      <rect width="36" height="48" fill="#33245c" />
      <g transform="rotate(-7 18 24) translate(3.6 4.8) scale(0.8)">
        <Photo move="move-shake" />
      </g>
    </>
  ),
  'picture-card': (
    <>
      <rect width="36" height="48" fill="#8a70c0" />
      <svg x="4" y="10" width="28" height="17" viewBox="0 6 36 24" preserveAspectRatio="none">
        <Photo />
      </svg>
      <Lines y={32} widths={[23, 15]} />
    </>
  ),
  'picture-round': (
    <>
      <circle cx="18" cy="19" r="11" fill="#9474d8" stroke={white} strokeWidth="1.4" />
      <Person x={18} y={22} size={0.9} />
      <Lines x={9} y={36} widths={[18]} />
    </>
  ),
  'picture-black': (
    <>
      <rect width="36" height="48" fill="#0a0a0a" />
      <svg x="4" y="10" width="28" height="17" viewBox="0 6 36 24" preserveAspectRatio="none">
        <Photo />
      </svg>
      <Lines y={32} widths={[23, 15]} />
    </>
  ),
  'picture-cut-out': (
    <>
      <Lines y={6} widths={[24, 15]} />
      <Person x={18} y={34} size={1.8} fill={ice} move="move-slide" />
      <path d="M2 27h5M1 33h4" {...stroke(white, 1.2)} />
    </>
  ),

  // Extras for any scene
  'extra-place': (
    <>
      <Photo />
      <path
        className="move-pop"
        d="M12 6a6 6 0 0 0-6 6c0 5 6 11 6 11s6-6 6-11a6 6 0 0 0-6-6Z"
        fill={red}
      />
      <circle cx="12" cy="12" r="2.2" fill={white} />
    </>
  ),
  'extra-spoken': (
    <>
      {[5, 11, 16, 8, 13].map((height, i) => (
        <rect
          key={i}
          className="move-talk"
          style={{ animationDelay: `${i * -0.35}s` }}
          x={7 + i * 5}
          y={19 - height / 2}
          width="2.6"
          height={height}
          rx="1.3"
          fill={ice}
        />
      ))}
      {subtitle}
    </>
  ),
  'extra-stickers': (
    <>
      <rect width="36" height="48" fill="#0a0a0a" />
      <circle className="move-pop" cx="11" cy="17" r="6" fill={red} stroke={white} />
      <rect
        className="move-pop"
        style={{ animationDelay: '0.3s' }}
        x="19"
        y="11"
        width="12"
        height="12"
        rx="2.5"
        fill="#6fc3ff"
        stroke={white}
      />
      <Lines y={32} widths={[24, 15]} />
    </>
  ),
  'extra-text-leaves': (
    <>
      <Lines y={14} widths={[26, 26]} fill="#8d5bd6" />
      <g className="move-leave">
        <Lines x={17} y={14} widths={[14, 14]} />
      </g>
      {arrow('M9 35h18m-4-4 4 4-4 4')}
    </>
  ),

  // Transitions: from the night picture to the morning picture
  'transition-cut': (
    <>
      <Photo night />
      <g className="next move-cut">
        <Photo />
      </g>
      <path d="M18 0v48" {...stroke(white, 1.2)} />
    </>
  ),
  'transition-colour-wipe': (
    <>
      <Photo night />
      <g className="next move-reveal">
        <Photo />
      </g>
      <rect className="move-panel" x="12" width="12" height="48" fill="#852dff" />
    </>
  ),
  'transition-blur': (
    <>
      <Photo night />
      <g className="next move-blur">
        <Photo />
      </g>
      <rect x="11" y="-6" width="14" height="60" fill="#8d78bd" style={{ filter: 'blur(4px)' }} />
    </>
  ),
  'transition-whip': (
    <>
      <Photo night />
      <g className="next move-whip">
        <Photo />
      </g>
      <path d="M8 13h20M4 21h23M10 29h22M6 37h18" {...stroke(white)} />
    </>
  ),
}

/** A small moving drawing of a scene type or effect. Nothing if there is none for this ID. */
export function EffectIcon({ id }: { id: string }) {
  if (!icons[id]) return null
  return (
    <svg
      viewBox="0 0 36 48"
      aria-hidden="true"
      className="effect-icon h-12 w-9 shrink-0 overflow-hidden rounded-md"
    >
      <rect width="36" height="48" fill={ground} />
      {icons[id]}
    </svg>
  )
}
