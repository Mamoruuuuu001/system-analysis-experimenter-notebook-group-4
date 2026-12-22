import { cn } from '@/lib/utils'

/** Small circular spinner for tight spots: an arc that grows and shrinks while the ring turns. */
export function Spinner({ className, size = 40 }: { className?: string; size?: number }) {
  return (
    <svg viewBox="0 0 50 50" width={size} height={size} className={cn('en-spin text-primary', className)} aria-hidden>
      <circle cx="25" cy="25" r="20" fill="none" strokeWidth="4" className="stroke-primary/15" />
      <circle cx="25" cy="25" r="20" fill="none" strokeWidth="4" strokeLinecap="round" stroke="currentColor" className="en-spin-arc" />
    </svg>
  )
}

// Network icon: a hexagon of points around a centre point, with spokes, sides and two crossing triangles.
// While loading it is drawn from nothing, one piece at a time going round (a line draws, then the hollow point it reaches appears), holds, fades, repeats.
const C = { x: 50, y: 50 }
const OUTER = [0, 1, 2, 3, 4, 5].map((i) => {
  const a = (Math.PI / 3) * i - Math.PI / 2
  return { x: +(50 + 40 * Math.cos(a)).toFixed(2), y: +(50 + 40 * Math.sin(a)).toFixed(2) }
})
type Piece = { kind: 'node'; x: number; y: number } | { kind: 'line'; x1: number; y1: number; x2: number; y2: number }
const line = (p: { x: number; y: number }, q: { x: number; y: number }): Piece => ({ kind: 'line', x1: p.x, y1: p.y, x2: q.x, y2: q.y })
// Build order, going round: the top point, then each side and the point it reaches, clockwise back to the top;
// then the spokes into the centre, the centre point and the two crossing triangles.
const PIECES: Piece[] = [
  { kind: 'node', ...OUTER[0] },
  ...OUTER.slice(1).flatMap((p, i): Piece[] => [line(OUTER[i], p), { kind: 'node', ...p }]),
  line(OUTER[5], OUTER[0]),
  ...OUTER.map((p) => line(p, C)),
  { kind: 'node', ...C },
  ...[0, 2, 4, 1, 3, 5].map((i) => line(OUTER[i], OUTER[(i + 2) % 6])),
]
// One cycle (build, hold, fade) lasts 1 s: see .en-hex-line / .en-hex-node in index.css.
const BUILD = 55 // % of the cycle spent building
// One keyframe set per piece, so every piece appears at its own moment but all fade out together.
const KEYFRAMES = PIECES.map((p, k) => {
  const t = +((k / PIECES.length) * BUILD).toFixed(2)
  const on = +(t + 4).toFixed(2)
  return p.kind === 'line'
    ? `@keyframes en-hex-${k}{0%,${t}%{stroke-dashoffset:100;opacity:1}${on}%,85%{stroke-dashoffset:0;opacity:1}95%,100%{stroke-dashoffset:0;opacity:0}}`
    : `@keyframes en-hex-${k}{0%,${t}%{opacity:0;transform:scale(.4)}${on}%{opacity:1;transform:scale(1.25)}${+(on + 3).toFixed(2)}%,85%{opacity:1;transform:scale(1)}95%,100%{opacity:0;transform:scale(1)}}`
}).join('')

/** Loader: a network icon that fills in point by point and line by line. */
export function NeuralLoader({ className, width = 60 }: { className?: string; width?: number }) {
  return (
    <svg viewBox="-2 -2 104 104" width={width} height={width} className={cn('overflow-visible text-primary', className)} aria-hidden>
      <style>{KEYFRAMES}</style>
      {PIECES.map((p, k) => p.kind === 'line' && (
        <line key={`l${k}`} x1={p.x1} y1={p.y1} x2={p.x2} y2={p.y2} pathLength={100} className="en-hex-line" style={{ animationName: `en-hex-${k}` }} />
      ))}
      {PIECES.map((p, k) => p.kind === 'node' && (
        <circle key={`n${k}`} cx={p.x} cy={p.y} r={8.5} className="en-hex-node" style={{ animationName: `en-hex-${k}` }} />
      ))}
    </svg>
  )
}

/** Area shown while data loads: the network loader (or a ring when small) with a short label. Keeps its height so the page does not jump. */
export function LoadingState({ label = 'Loading…', className, size }: { label?: string; className?: string; size?: number }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className={cn('flex flex-col items-center justify-center gap-3 text-sm text-muted-foreground', className)}>
      {size && size < 40 ? <Spinner size={size} /> : <NeuralLoader />}
      <span className="en-loading-label">{label}</span>
    </div>
  )
}
