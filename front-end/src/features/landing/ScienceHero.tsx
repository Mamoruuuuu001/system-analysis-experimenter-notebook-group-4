import * as React from 'react'

/**
 * One black-and-white hero animation showing that the notebook is for any lab:
 * a neural network (AI) on the left, a turning DNA double helix (biology) in the
 * middle, and a benzene ring over a bubbling flask (chemistry) on the right, all
 * moving together. Mostly SVG + SMIL; the helix is drawn with
 * requestAnimationFrame writing straight to the SVG, so React does not
 * re-render per frame. With prefers-reduced-motion it shows a still frame.
 */

const W = 420
const H = 260
const PERIOD = 3.2 // seconds per forward pass
const INK = '#0a0a0a'
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace'

const kt = (t: number) => (t / PERIOD).toFixed(3)

function useReducedMotion() {
  const [reduce, setReduce] = React.useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  React.useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const on = () => setReduce(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return reduce
}

/* ---------------- AI: neural network (left) ---------------- */

const LAYERS = [3, 4, 4, 2]
const STEP = 0.55
const netNodes = LAYERS.map((n, li) => {
  const x = 18 + li * 33
  const top = 135 - ((n - 1) * 42) / 2
  return Array.from({ length: n }, (_, i) => ({ x, y: top + i * 42 }))
})
const netEdges = netNodes.slice(0, -1).flatMap((col, li) =>
  col.flatMap((a, ai) => netNodes[li + 1].map((b, bi) => ({ a, b, layer: li, pulse: (ai * 5 + bi * 3 + li) % 3 === 0 }))),
)

function Neural({ animate }: { animate: boolean }) {
  return (
    <g>
      <g stroke={INK} strokeOpacity={0.28}>
        {netEdges.map((e, i) => <line key={i} x1={e.a.x} y1={e.a.y} x2={e.b.x} y2={e.b.y} />)}
      </g>
      {animate &&
        netEdges.filter((e) => e.pulse).map((e, i) => {
          const t0 = e.layer * STEP
          const t1 = t0 + STEP
          return (
            <circle key={i} r={2.2} fill={INK} opacity={0}>
              <animateMotion dur={`${PERIOD}s`} repeatCount="indefinite" path={`M${e.a.x},${e.a.y} L${e.b.x},${e.b.y}`}
                keyPoints="0;0;1;1" keyTimes={`0;${kt(t0)};${kt(t1)};1`} calcMode="linear" />
              <animate attributeName="opacity" dur={`${PERIOD}s`} repeatCount="indefinite" values="0;0;1;1;0;0"
                keyTimes={`0;${kt(t0)};${kt(t0 + 0.05)};${kt(t1 - 0.05)};${kt(t1)};1`} />
            </circle>
          )
        })}
      {netNodes.map((col, li) =>
        col.map((p, i) => {
          const t = li * STEP
          return (
            <g key={`${li}-${i}`}>
              <circle cx={p.x} cy={p.y} r={8} fill="#fff" stroke={INK} strokeWidth={1.4} />
              <circle cx={p.x} cy={p.y} r={4} fill={INK} opacity={animate ? 0.12 : li === LAYERS.length - 1 ? 0.9 : 0.35}>
                {animate && (
                  <animate attributeName="opacity" dur={`${PERIOD}s`} repeatCount="indefinite" values="0.12;0.12;0.95;0.25;0.12"
                    keyTimes={`0;${kt(t)};${kt(t + 0.12)};${kt(Math.min(t + 0.9, PERIOD - 0.1))};1`} />
                )}
              </circle>
            </g>
          )
        }),
      )}
    </g>
  )
}

/* ---------------- Biology: vertical DNA double helix (middle) ---------------- */

const DNA_CX = 210
const DNA_Y0 = 30
const DNA_Y1 = 240
const DNA_AMP = 36
const DNA_K = 0.045 // radians per px
const RUNGS = 16

function helixPath(t: number, shift: number) {
  let d = ''
  for (let y = DNA_Y0; y <= DNA_Y1; y += 4) {
    const x = DNA_CX + DNA_AMP * Math.sin(y * DNA_K + t + shift)
    d += `${d ? 'L' : 'M'}${x.toFixed(1)},${y}`
  }
  return d
}
const rungY = (i: number) => DNA_Y0 + 7 + (i * (DNA_Y1 - DNA_Y0 - 14)) / (RUNGS - 1)

function Dna({ animate }: { animate: boolean }) {
  const a = React.useRef<SVGPathElement>(null)
  const b = React.useRef<SVGPathElement>(null)
  const rungs = React.useRef<SVGGElement>(null)

  const draw = React.useCallback((t: number) => {
    a.current?.setAttribute('d', helixPath(t, 0))
    b.current?.setAttribute('d', helixPath(t, Math.PI))
    const g = rungs.current
    if (!g) return
    Array.from(g.children).forEach((el, i) => {
      const ph = rungY(i) * DNA_K + t
      const x1 = DNA_CX + DNA_AMP * Math.sin(ph)
      const x2 = DNA_CX - DNA_AMP * Math.sin(ph)
      const depth = (Math.cos(ph) + 1) / 2 // 0 = back, 1 = front
      const [line, c1, c2] = Array.from(el.children) as SVGElement[]
      line.setAttribute('x1', x1.toFixed(1))
      line.setAttribute('x2', x2.toFixed(1))
      line.setAttribute('stroke-opacity', (0.15 + 0.5 * depth).toFixed(2))
      c1.setAttribute('cx', x1.toFixed(1))
      c1.setAttribute('r', (1.8 + 2 * depth).toFixed(1))
      c2.setAttribute('cx', x2.toFixed(1))
      c2.setAttribute('r', (1.8 + 2 * (1 - depth)).toFixed(1))
    })
  }, [])

  React.useEffect(() => {
    draw(0.6)
    if (!animate) return
    let raf = 0
    const start = performance.now()
    const tick = (now: number) => {
      draw(0.6 + ((now - start) / 1000) * 1.1)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [animate, draw])

  return (
    <g>
      <g ref={rungs} stroke={INK} strokeWidth={1.3}>
        {Array.from({ length: RUNGS }, (_, i) => (
          <g key={i}>
            <line x1={DNA_CX} x2={DNA_CX} y1={rungY(i)} y2={rungY(i)} />
            <circle cx={DNA_CX} cy={rungY(i)} r={3} fill={INK} stroke="none" />
            <circle cx={DNA_CX} cy={rungY(i)} r={3} fill="#fff" stroke={INK} strokeWidth={1.1} />
          </g>
        ))}
      </g>
      <path ref={a} fill="none" stroke={INK} strokeWidth={2.2} strokeLinecap="round" />
      <path ref={b} fill="none" stroke={INK} strokeOpacity={0.5} strokeWidth={2.2} strokeLinecap="round" />
    </g>
  )
}

/* ---------------- Chemistry: benzene ring over a flask (right) ---------------- */

const CHEM_CX = 355
const RING = { x: CHEM_CX, y: 62, r: 21 }
const ringPts = Array.from({ length: 6 }, (_, i) => {
  const ang = (Math.PI / 3) * i - Math.PI / 2
  return { x: RING.x + RING.r * Math.cos(ang), y: RING.y + RING.r * Math.sin(ang) }
})
/** Inner line of a double bond between vertices i and i+1, pulled toward the centre. */
function innerBond(i: number) {
  const k = 0.74
  const s = 0.14
  const ix = (v: { x: number; y: number }) => ({ x: RING.x + (v.x - RING.x) * k, y: RING.y + (v.y - RING.y) * k })
  const p = ix(ringPts[i])
  const q = ix(ringPts[(i + 1) % 6])
  return { x1: p.x + (q.x - p.x) * s, y1: p.y + (q.y - p.y) * s, x2: q.x - (q.x - p.x) * s, y2: q.y - (q.y - p.y) * s }
}
// flask drawn in its own 0..100 × 0..120 box, placed under the ring
const FLASK = 'M38,0 L38,34 L6,104 Q2,116 16,116 L84,116 Q98,116 94,104 L62,34 L62,0'
const FLASK_AT = `translate(${CHEM_CX - 50}, 112)`
const BUBBLES = [
  { x: 44, r: 3, delay: 0 },
  { x: 56, r: 2.2, delay: 0.7 },
  { x: 50, r: 3.4, delay: 1.4 },
  { x: 62, r: 1.8, delay: 2.1 },
  { x: 38, r: 2.2, delay: 2.6 },
]

function Chem({ animate }: { animate: boolean }) {
  const swap = (from: string, to: string) =>
    animate ? <animate attributeName="opacity" dur={`${PERIOD}s`} repeatCount="indefinite" values={`${from};${from};${to};${to};${from}`} keyTimes="0;0.4;0.5;0.9;1" /> : null
  return (
    <g>
      {/* benzene resonance: the double bonds swap places */}
      <polygon points={ringPts.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={INK} strokeWidth={1.8} strokeLinejoin="round" />
      <g stroke={INK} strokeWidth={1.8} strokeLinecap="round">
        {[0, 2, 4].map((i) => <line key={`a${i}`} {...innerBond(i)}>{swap('1', '0')}</line>)}
        {[1, 3, 5].map((i) => <line key={`b${i}`} {...innerBond(i)} opacity={0}>{swap('0', '1')}</line>)}
      </g>
      <line x1={ringPts[0].x} y1={ringPts[0].y} x2={ringPts[0].x} y2={ringPts[0].y - 14} stroke={INK} strokeWidth={1.8} />
      <text x={ringPts[0].x} y={ringPts[0].y - 18} fill={INK} fontSize={10} fontFamily={MONO} textAnchor="middle">OH</text>
      {ringPts.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={3} fill="#fff" stroke={INK} strokeWidth={1.3}>
          {animate && <animate attributeName="r" dur={`${PERIOD}s`} begin={`${(i * PERIOD) / 6}s`} repeatCount="indefinite" values="3;4.4;3" />}
        </circle>
      ))}

      {/* erlenmeyer flask with rising bubbles */}
      <g transform={FLASK_AT}>
        <defs>
          <clipPath id="hero-flask-inside"><path d={`${FLASK} Z`} /></clipPath>
        </defs>
        <rect x={0} y={66} width={100} height={60} fill={INK} fillOpacity={0.1} clipPath="url(#hero-flask-inside)">
          {animate && <animate attributeName="y" dur={`${PERIOD * 2}s`} repeatCount="indefinite" values="66;62;66" />}
        </rect>
        <g clipPath="url(#hero-flask-inside)">
          {BUBBLES.map((bb, i) => (
            <circle key={i} cx={bb.x} cy={animate ? 110 : 100 - i * 8} r={bb.r} fill="none" stroke={INK} strokeWidth={1.1} opacity={animate ? 0 : 0.6}>
              {animate && (
                <>
                  <animate attributeName="cy" dur="2.6s" begin={`${bb.delay}s`} repeatCount="indefinite" values="110;66" />
                  <animate attributeName="opacity" dur="2.6s" begin={`${bb.delay}s`} repeatCount="indefinite" values="0;0.8;0.8;0" keyTimes="0;0.15;0.8;1" />
                </>
              )}
            </circle>
          ))}
        </g>
        <path d={FLASK} fill="none" stroke={INK} strokeWidth={1.8} strokeLinejoin="round" />
        <line x1={33} y1={0} x2={67} y2={0} stroke={INK} strokeWidth={1.8} strokeLinecap="round" />
        <g stroke={INK} strokeOpacity={0.35}>
          {[78, 92].map((y) => <line key={y} x1={18} y1={y} x2={26} y2={y} />)}
        </g>
      </g>
    </g>
  )
}

/* ---------------- the whole picture ---------------- */

export function ScienceHero({ className }: { className?: string }) {
  const animate = !useReducedMotion()
  return (
    <figure className={className} aria-label="Animation of experiments in AI, biology and chemistry: a neural network, a DNA double helix and a chemical reaction">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" aria-hidden>
        <Neural animate={animate} />
        <Dna animate={animate} />
        <Chem animate={animate} />
      </svg>
    </figure>
  )
}
