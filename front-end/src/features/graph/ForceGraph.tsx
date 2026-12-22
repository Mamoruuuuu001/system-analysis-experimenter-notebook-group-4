import * as React from 'react'
import {
  forceCenter, forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY,
  type Simulation, type SimulationLinkDatum, type SimulationNodeDatum,
} from 'd3-force'
import { LocateFixed, Maximize, Minus, Plus, Search, SlidersHorizontal, X } from 'lucide-react'
import type { Experiment } from '@/lib/types'
import { STATUS, STATUS_ORDER } from '@/lib/status'
import { cn, fmtDate, fmtMetric, metricLabel } from '@/lib/utils'
import { usePrimaryHex } from '@/lib/theme'
import { similarPairs } from './layout'

/**
 * Obsidian-style graph view: a live force simulation drawn on a canvas.
 * Drag nodes, scroll or pinch to zoom, drag the background to pan, hover to
 * highlight a node's neighbours. Labels get more detailed as you zoom in and never overlap.
 */

interface GNode extends SimulationNodeDatum {
  id: string
  exp: Experiment
  r: number
  color: string
  degree: number
  childCount: number
}
interface GLink extends SimulationLinkDatum<GNode> {
  kind: 'parent' | 'similar'
  source: GNode | string
  target: GNode | string
}

export interface ForceGraphProps {
  experiments: Experiment[]
  metric: string
  selectedId?: string | null
  bestId?: string | null
  visibleIds?: Set<string> | null
  onSelect: (id: string | null) => void
  className?: string
}

interface Forces { center: number; repel: number; link: number; distance: number }
const DEFAULT_FORCES: Forces = { center: 0.06, repel: 260, link: 0.7, distance: 70 }

interface Palette { pathLine: string; flow: string; badge: string; bg: string; line: string; lineHi: string; similar: string; label: string; labelDim: string; ring: string; hoverFill: string; planned: string; pill: string; pillBorder: string }

const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

/** Canvas colours from the Appearance settings: light or dark mode, theme colour, high contrast. */
function makePalette(dark: boolean, hc: boolean, primary: string): Palette {
  return dark
    ? {
        flow: 'rgba(255,255,255,0.85)',
        pathLine: rgba(primary, 0.35),
        badge: primary,
        bg: '#1e1e22',
        line: hc ? 'rgba(200,200,215,0.6)' : 'rgba(170,170,185,0.32)',
        lineHi: primary,
        similar: rgba(primary, hc ? 0.6 : 0.4),
        label: hc ? '#ffffff' : '#dcddde',
        labelDim: hc ? 'rgba(255,255,255,0.8)' : 'rgba(220,221,222,0.65)',
        ring: '#ffffff',
        hoverFill: primary,
        planned: '#1e1e22',
        pill: 'rgba(30,30,34,0.92)',
        pillBorder: 'rgba(255,255,255,0.12)',
      }
    : {
        flow: 'rgba(255,255,255,0.95)',
        pathLine: rgba(primary, 0.3),
        badge: primary,
        bg: '#f8f9fb',
        line: hc ? 'rgba(40,48,64,0.55)' : 'rgba(90,100,120,0.32)',
        lineHi: primary,
        similar: rgba(primary, hc ? 0.6 : 0.38),
        label: hc ? '#000000' : '#1f2937',
        labelDim: hc ? 'rgba(0,0,0,0.75)' : 'rgba(75,85,99,0.9)',
        ring: '#111827',
        hoverFill: primary,
        planned: '#f8f9fb',
        pill: 'rgba(255,255,255,0.94)',
        pillBorder: 'rgba(15,23,42,0.10)',
      }
}

/** Follows the classes the theme puts on <html> (dark, hc), so Auto mode works too. */
function useThemeClasses() {
  const read = () => ({ dark: document.documentElement.classList.contains('dark'), hc: document.documentElement.classList.contains('hc') })
  const [t, setT] = React.useState(read)
  React.useEffect(() => {
    const mo = new MutationObserver(() => setT((prev) => { const n = read(); return n.dark === prev.dark && n.hc === prev.hc ? prev : n }))
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => mo.disconnect()
  }, [])
  return t
}

/** The part of a title before " · " (grid runs add their parameters there), cut to max characters. */
function shortTitle(title: string, max: number) {
  const t = title.split(' · ')[0].trim() || title
  return t.length > max ? t.slice(0, max - 1).trimEnd() + '…' : t
}

const ns = (l: GLink) => l.source as GNode

/** Filled arrowhead with its tip at (x, y), pointing along (ux, uy). Used for the static and the moving arrows. */
function arrowHead(ctx: CanvasRenderingContext2D, x: number, y: number, ux: number, uy: number, size: number) {
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x - ux * size - uy * size * 0.55, y - uy * size + ux * size * 0.55)
  ctx.lineTo(x - ux * size + uy * size * 0.55, y - uy * size - ux * size * 0.55)
  ctx.closePath()
  ctx.fill()
}
const nt = (l: GLink) => l.target as GNode

/**
 * R9, R16 "open a node": the selected experiment, every ancestor up to the root
 * (how this run came to be) and its direct children (what was tried next).
 */
function branchOf(id: string | null | undefined, links: GLink[]) {
  const out = new Set<string>()
  if (!id) return out
  out.add(id)
  const parents = links.filter((l) => l.kind === 'parent')
  for (const l of parents) if (ns(l).id === id) out.add(nt(l).id)
  const stack = [id]
  while (stack.length) {
    const cur = stack.pop()!
    for (const l of parents) {
      const p = ns(l).id
      if (nt(l).id === cur && !out.has(p)) { out.add(p); stack.push(p) }
    }
  }
  return out
}

export default function ForceGraph({ experiments, metric, selectedId, bestId, visibleIds, onSelect, className }: ForceGraphProps) {
  const wrapRef = React.useRef<HTMLDivElement>(null)
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const simRef = React.useRef<Simulation<GNode, GLink> | null>(null)
  const nodesRef = React.useRef<GNode[]>([])
  const linksRef = React.useRef<GLink[]>([])
  const view = React.useRef({ x: 0, y: 0, k: 1 })
  const size = React.useRef({ w: 0, h: 0, dpr: 1 })
  const hoverRef = React.useRef<GNode | null>(null)
  const frame = React.useRef(0)
  const bornAt = React.useRef(performance.now())
  /** set when a branch is focused while the layout is still settling */
  const refocus = React.useRef(false)
  const fitted = React.useRef(false)
  /** true once the user pans, zooms or drags; stops the automatic re-fit */
  const touched = React.useRef(false)

  const [zoom, setZoom] = React.useState(1)
  const [panel, setPanel] = React.useState(false)
  const [forces, setForces] = React.useState<Forces>(DEFAULT_FORCES)
  const [showSimilar, setShowSimilar] = React.useState(false)
  const [showLabels, setShowLabels] = React.useState(true)
  const [hoverId, setHoverId] = React.useState<string | null>(null)
  const reduced = React.useMemo(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])

  const { dark, hc } = useThemeClasses()
  const primary = usePrimaryHex()
  const palette = React.useMemo(() => makePalette(dark, hc, primary), [dark, hc, primary])
  const pal = React.useRef(palette)
  pal.current = palette

  // keep latest props for the draw loop without restarting the simulation
  const live = React.useRef({ selectedId, bestId, visibleIds, showSimilar, showLabels })
  live.current = { selectedId, bestId, visibleIds, showSimilar, showLabels }

  /* ---------- drawing ---------- */
  const draw = React.useCallback(() => {
    frame.current = 0
    const cv = canvasRef.current
    if (!cv) return
    const ctx = cv.getContext('2d')!
    const { w, h, dpr } = size.current
    const { x, y, k } = view.current
    const { selectedId, bestId, visibleIds, showSimilar, showLabels } = live.current
    const C = pal.current
    const hover = hoverRef.current
    const now = performance.now()
    // nodes grow in when the graph first opens
    const grow = reduced ? 1 : Math.min(1, (now - bornAt.current) / 650)
    const growE = 1 - Math.pow(1 - grow, 3)
    const focus = hover ?? nodesRef.current.find((n) => n.id === selectedId) ?? null
    const near = new Set<string>()
    if (focus) {
      near.add(focus.id)
      for (const l of linksRef.current) {
        if (l.kind === 'similar' && !showSimilar) continue
        if (ns(l).id === focus.id) near.add(nt(l).id)
        if (nt(l).id === focus.id) near.add(ns(l).id)
      }
    }
    const branch = branchOf(selectedId, linksRef.current)
    // hovering inside the selected branch keeps the branch view (and its animation);
    // hovering outside it previews that node's neighbours instead
    const outside = hover && !branch.has(hover.id) ? hover : null
    if (!outside) branch.forEach((id) => near.add(id))
    const dimmed = (n: GNode) =>
      (!!visibleIds && !visibleIds.has(n.id)) || (!!outside && !near.has(n.id)) || (!outside && branch.size > 0 && !branch.has(n.id))

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.fillStyle = C.bg
    ctx.fillRect(0, 0, w, h)
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * x, dpr * y)

    // links
    ctx.lineCap = 'round'
    for (const l of linksRef.current) {
      if (l.kind === 'similar' && !showSimilar) continue
      const a = ns(l), b = nt(l)
      const hi = !!focus && (a.id === focus.id || b.id === focus.id)
      const faded = outside ? !hi : branch.size > 0 ? !(branch.has(a.id) && branch.has(b.id)) : !!hover && !hi
      ctx.globalAlpha = faded ? 0.12 : 1
      const onPath = !outside && l.kind === 'parent' && branch.has(a.id) && branch.has(b.id)
      ctx.strokeStyle = onPath && !reduced ? C.pathLine : hi || onPath ? C.lineHi : l.kind === 'similar' ? C.similar : C.line
      ctx.lineWidth = (hi || onPath ? 1.8 : 1) / Math.sqrt(k)
      ctx.setLineDash(l.kind === 'similar' ? [4 / k, 4 / k] : [])
      ctx.beginPath()
      ctx.moveTo(a.x!, a.y!)
      ctx.lineTo(b.x!, b.y!)
      ctx.stroke()
      if (l.kind === 'parent') {
        // arrowhead at the child: lines point from parent to child (R9)
        const dx = b.x! - a.x!, dy = b.y! - a.y!, len = Math.hypot(dx, dy) || 1
        const ux = dx / len, uy = dy / len
        const size = (hi || onPath ? 9 : 6.5) / Math.sqrt(k)
        const tipX = b.x! - ux * (b.r + 2 / k), tipY = b.y! - uy * (b.r + 2 / k)
        if (len > b.r + size * 2) {
          ctx.fillStyle = onPath ? C.lineHi : (ctx.strokeStyle as string)
          arrowHead(ctx, tipX, tipY, ux, uy, size)
        }
      }
      if (onPath && !reduced) {
        // parameters flow from parent to child (R9): arrowheads moving along the line
        const dx = b.x! - a.x!, dy = b.y! - a.y!, len = Math.hypot(dx, dy) || 1
        const ux = dx / len, uy = dy / len
        const gapW = 26 / k, sz = 7.5 / Math.sqrt(k)
        const from = a.r + 4 / k + sz, to = len - b.r - 4 / k - sz * 2.2
        const shift = ((now / 1000) * 34 / k) % gapW
        ctx.fillStyle = C.lineHi
        for (let d = from + shift; d < to; d += gapW) {
          // same arrowhead as the one at the child; fades in at the start and out at the end
          ctx.globalAlpha = Math.max(0, Math.min(1, (d - from) / (gapW * 0.8), (to - d) / (gapW * 0.8)))
          arrowHead(ctx, a.x! + ux * d, a.y! + uy * d, ux, uy, sz)
        }
        ctx.globalAlpha = 1
      }
    }
    ctx.setLineDash([])

    // nodes
    for (const n of nodesRef.current) {
      const isFocus = focus?.id === n.id
      ctx.globalAlpha = dimmed(n) ? 0.18 : 1
      ctx.beginPath()
      ctx.arc(n.x!, n.y!, Math.max(0.1, n.r * growE), 0, Math.PI * 2)
      ctx.fillStyle = isFocus && hover ? C.hoverFill : n.color
      ctx.fill()
      if (n.exp.status === 'PLANNED') {
        ctx.fillStyle = C.planned
        ctx.beginPath()
        ctx.arc(n.x!, n.y!, Math.max(0.1, n.r * 0.55 * growE), 0, Math.PI * 2)
        ctx.fill()
      }
      if (n.id === selectedId && !reduced) {
        // a soft pulse draws the eye to the selected run
        const ph = (now % 1600) / 1600
        ctx.save()
        ctx.globalAlpha = (1 - ph) * 0.45
        ctx.strokeStyle = C.lineHi
        ctx.lineWidth = 2 / k
        ctx.beginPath()
        ctx.arc(n.x!, n.y!, n.r + (4 + ph * 14) / k, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      }
      if (n.id === selectedId) {
        ctx.strokeStyle = C.ring
        ctx.lineWidth = 2 / k
        ctx.beginPath()
        ctx.arc(n.x!, n.y!, n.r + 3.5 / k, 0, Math.PI * 2)
        ctx.stroke()
      }
      if (n.childCount > 0) {
        // number of branches, so it is clear which nodes open into more runs
        const br = 7 / k, bx = n.x! + n.r * 0.75 + br * 0.4, by = n.y! - n.r * 0.75 - br * 0.4
        ctx.fillStyle = C.badge
        ctx.beginPath()
        ctx.arc(bx, by, br, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#ffffff'
        ctx.font = `700 ${9 / k}px "Inter Variable", Inter, system-ui, sans-serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(String(n.childCount), bx, by + 0.5 / k)
      }
      if (n.id === bestId) {
        ctx.strokeStyle = '#fbbf24'
        ctx.lineWidth = 1.5 / k
        ctx.beginPath()
        ctx.arc(n.x!, n.y!, n.r + (n.id === selectedId ? 7 : 3.5) / k, 0, Math.PI * 2)
        ctx.stroke()
      }
    }

    // labels (R16: title and date), more detail the closer you zoom in:
    //   zoomed out  -> code only            ("exp-012")
    //   medium      -> code and title       ("exp-012 · Transfer learning ResNet-18")
    //   zoomed in   -> title, code and date (two lines)
    // A label that has no room drops to a shorter level, and is hidden only if even
    // the code does not fit. The focused node, its neighbours, the selected and the
    // best run are placed first, so they get the full label wherever there is room.
    const zoomLevel = k >= 1.3 ? 3 : k >= 0.8 ? 2 : 1
    const order = [...nodesRef.current].sort((a, b) => labelRank(b) - labelRank(a))
    function labelRank(n: GNode) {
      if (focus?.id === n.id) return 5
      if (n.id === selectedId) return 4
      if (near.has(n.id)) return 3
      if (n.id === bestId) return 2
      return 1 + n.degree / 1000
    }
    const placed: { x0: number; y0: number; x1: number; y1: number }[] = []
    const fs = 11.5 / k, fs2 = 10 / k, padX = 6 / k, padY = 3 / k, gap = 2 / k
    const font = (weight: number, size: number) => `${weight} ${size}px "Inter Variable", Inter, system-ui, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    for (const n of order) {
      if (!showLabels && !(near.has(n.id) || n.id === selectedId)) continue
      const on = near.has(n.id) || n.id === selectedId
      const date = fmtDate(n.exp.completedAt ?? n.exp.executedAt ?? n.exp.createdAt)
      // candidate lines per level: [main line, small second line?]
      const levels: Record<number, [string, string | null]> = {
        3: [shortTitle(n.exp.title, on ? 48 : 30), `${n.exp.code} · ${date}`],
        2: [`${n.exp.code} · ${shortTitle(n.exp.title, 22)}`, null],
        1: [n.exp.code, null],
      }
      const top = n.y! + n.r + 4 / k
      let chosen: { lines: [string, string | null]; box: { x0: number; y0: number; x1: number; y1: number }; bw: number; bh: number } | null = null
      for (let lv = on ? 3 : zoomLevel; lv >= 1; lv--) {
        const lines = levels[lv]
        ctx.font = font(600, fs)
        let bw = ctx.measureText(lines[0]).width
        if (lines[1]) { ctx.font = font(500, fs2); bw = Math.max(bw, ctx.measureText(lines[1]).width) }
        bw += padX * 2
        const bh = fs + (lines[1] ? gap + fs2 : 0) + padY * 2
        const box = { x0: n.x! - bw / 2, y0: top, x1: n.x! + bw / 2, y1: top + bh }
        const free = !placed.some((p) => box.x0 < p.x1 && box.x1 > p.x0 && box.y0 < p.y1 && box.y1 > p.y0)
        // the selected node always keeps at least its code, even where it is crowded
        const must = n.id === selectedId || focus?.id === n.id
        if (free || (must && lv === 1)) { chosen = { lines, box, bw, bh }; break }
      }
      if (!chosen) continue
      const { lines, box, bw, bh } = chosen
      placed.push(box)
      ctx.globalAlpha = dimmed(n) && !on ? 0.2 : 1
      ctx.fillStyle = C.pill
      ctx.strokeStyle = on ? C.lineHi : C.pillBorder
      ctx.lineWidth = 1 / k
      ctx.beginPath()
      ctx.roundRect(box.x0, box.y0, bw, bh, 6 / k)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = C.label
      ctx.font = font(600, fs)
      ctx.fillText(lines[0], n.x!, box.y0 + padY)
      if (lines[1]) {
        ctx.fillStyle = C.labelDim
        ctx.font = font(500, fs2)
        ctx.fillText(lines[1], n.x!, box.y0 + padY + fs + gap)
      }
    }
    ctx.globalAlpha = 1
    // keep the frame loop going while the branch flows or nodes are still growing
    if (!reduced && (selectedId || grow < 1)) frame.current = requestAnimationFrame(draw)
  }, [])

  const requestDraw = React.useCallback(() => {
    if (!frame.current) frame.current = requestAnimationFrame(draw)
  }, [draw])

  /* ---------- fit ---------- */
  const fit = React.useCallback((animate = true, only?: Set<string>) => {
    const ns_ = only && only.size ? nodesRef.current.filter((n) => only.has(n.id)) : nodesRef.current
    const { w, h } = size.current
    if (!ns_.length || !w) return
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (const n of ns_) {
      x0 = Math.min(x0, n.x! - n.r); y0 = Math.min(y0, n.y! - n.r)
      x1 = Math.max(x1, n.x! + n.r); y1 = Math.max(y1, n.y! + n.r + 18)
    }
    // leave room for full labels when focusing a branch
    const pad = only ? 120 : 40
    const k = Math.min(only ? 2.6 : 2, Math.max(0.2, Math.min((w - pad * 2) / (x1 - x0 || 1), (h - pad * 2) / (y1 - y0 || 1))))
    const target = { k, x: w / 2 - ((x0 + x1) / 2) * k, y: h / 2 - ((y0 + y1) / 2) * k }
    if (!animate || reduced) {
      view.current = target
      setZoom(k)
      return requestDraw()
    }
    const from = { ...view.current }
    const t0 = performance.now()
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / 350)
      const e = 1 - Math.pow(1 - p, 3)
      view.current = { x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e, k: from.k + (target.k - from.k) * e }
      setZoom(view.current.k)
      draw()
      if (p < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }, [draw, requestDraw, reduced])

  /* ---------- build simulation when the experiments or metric change ---------- */
  const structureKey = experiments.map((e) => `${e.id}:${e.parentIds.join(',')}:${e.status}:${e.metrics?.[metric] ?? ''}`).join('|') + metric
  React.useEffect(() => {
    const prev = new Map(nodesRef.current.map((n) => [n.id, n]))
    const vals = experiments.map((e) => e.metrics?.[metric]).filter((v): v is number => v !== undefined)
    const min = Math.min(...vals), max = Math.max(...vals)
    const ids = new Set(experiments.map((e) => e.id))
    const degree = new Map<string, number>()
    const children = new Map<string, number>()
    const links: GLink[] = []
    for (const e of experiments)
      for (const p of e.parentIds)
        if (ids.has(p)) {
          links.push({ source: p, target: e.id, kind: 'parent' })
          degree.set(p, (degree.get(p) ?? 0) + 1)
          degree.set(e.id, (degree.get(e.id) ?? 0) + 1)
          children.set(p, (children.get(p) ?? 0) + 1)
        }
    for (const { a, b } of similarPairs(experiments)) links.push({ source: a, target: b, kind: 'similar' })

    const nodes: GNode[] = experiments.map((e, i) => {
      const v = e.metrics?.[metric]
      const m = v === undefined ? 0 : max > min ? (v - min) / (max - min) : 0.5
      const old = prev.get(e.id)
      const a = (i / Math.max(experiments.length, 1)) * Math.PI * 2
      return {
        id: e.id, exp: e, degree: degree.get(e.id) ?? 0, childCount: children.get(e.id) ?? 0,
        r: 4 + Math.sqrt(degree.get(e.id) ?? 0) * 1.6 + m * 5,
        color: STATUS[e.status].color,
        x: old?.x ?? Math.cos(a) * 80, y: old?.y ?? Math.sin(a) * 80, vx: old?.vx, vy: old?.vy,
      }
    })
    nodesRef.current = nodes
    linksRef.current = links

    simRef.current?.stop()
    const sim = forceSimulation<GNode, GLink>(nodes)
      .force('link', forceLink<GNode, GLink>(links).id((d) => d.id))
      .force('charge', forceManyBody<GNode>())
      .force('center', forceCenter(0, 0))
      .force('x', forceX<GNode>(0))
      .force('y', forceY<GNode>(0))
      .force('collide', forceCollide<GNode>((d) => d.r + 6))
      .alphaDecay(0.025)
      .on('tick', requestDraw)
      .on('end', () => {
        // the layout kept moving after a branch was focused: centre that branch again
        const sel = live.current.selectedId
        if (refocus.current && sel) fit(true, branchOf(sel, linksRef.current))
        else if (!touched.current) fit()
        refocus.current = false
      })
    simRef.current = sim
    applyForces(sim, forces)
    if (reduced) {
      sim.stop()
      sim.tick(300)
    }
    if (!fitted.current || reduced) {
      // let the layout spread out before the first fit
      if (!reduced) sim.tick(120)
      // opened with a node already selected (e.g. a shared link): start on its branch
      const sel = live.current.selectedId
      if (sel && nodes.some((n) => n.id === sel)) { touched.current = true; refocus.current = true; fit(false, branchOf(sel, links)) }
      else fit(false)
      fitted.current = true
    }
    requestDraw()
    return () => { sim.stop() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [structureKey])

  // live force sliders
  React.useEffect(() => {
    const sim = simRef.current
    if (!sim) return
    applyForces(sim, forces)
    if (!reduced) sim.alpha(0.5).restart()
    else { sim.tick(200); requestDraw() }
  }, [forces, reduced, requestDraw])

  // click a node: zoom to its branch (ancestors to the root and children);
  // clear the selection (empty space or Esc): back to the whole graph
  const focusedOnce = React.useRef(false)
  React.useEffect(() => {
    if (!size.current.w || !nodesRef.current.length) return
    if (selectedId && nodesRef.current.some((n) => n.id === selectedId)) {
      touched.current = true
      focusedOnce.current = true
      refocus.current = (simRef.current?.alpha() ?? 0) > 0.02
      fit(true, branchOf(selectedId, linksRef.current))
    } else if (!selectedId && focusedOnce.current) {
      focusedOnce.current = false
      fit(true)
    }
    requestDraw()
  }, [selectedId, fit, requestDraw])

  // Esc leaves the focused branch (unless a dialog is open)
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !selectedId || document.querySelector('[role="dialog"]')) return
      onSelect(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedId, onSelect])

  // redraw on visual-only changes
  React.useEffect(requestDraw, [selectedId, bestId, visibleIds, showSimilar, showLabels, palette, requestDraw])

  /* ---------- canvas sizing ---------- */
  React.useEffect(() => {
    const wrap = wrapRef.current, cv = canvasRef.current
    if (!wrap || !cv) return
    const ro = new ResizeObserver(([e]) => {
      const w = e.contentRect.width, h = e.contentRect.height
      if (!w || !h) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const first = size.current.w === 0
      const dx = (w - size.current.w) / 2, dy = (h - size.current.h) / 2
      size.current = { w, h, dpr }
      cv.width = Math.round(w * dpr)
      cv.height = Math.round(h * dpr)
      cv.style.width = `${w}px`
      cv.style.height = `${h}px`
      if (first) {
        const sel = live.current.selectedId
        if (sel && nodesRef.current.some((n) => n.id === sel)) { touched.current = true; refocus.current = (simRef.current?.alpha() ?? 0) > 0.02; fit(false, branchOf(sel, linksRef.current)) }
        else fit(false)
      }
      else { view.current.x += dx; view.current.y += dy }
      draw()
    })
    ro.observe(wrap)
    return () => ro.disconnect()
  }, [draw, fit])

  React.useEffect(() => () => cancelAnimationFrame(frame.current), [])

  /* ---------- interaction ---------- */
  const toWorld = (cx: number, cy: number) => {
    const r = canvasRef.current!.getBoundingClientRect()
    const { x, y, k } = view.current
    return { x: (cx - r.left - x) / k, y: (cy - r.top - y) / k }
  }
  const hit = (cx: number, cy: number) => {
    const p = toWorld(cx, cy)
    const k = view.current.k
    let best: GNode | null = null, bd = Infinity
    for (const n of nodesRef.current) {
      const d = Math.hypot(n.x! - p.x, n.y! - p.y)
      if (d < Math.max(n.r + 4 / k, 10 / k) && d < bd) { best = n; bd = d }
    }
    return best
  }
  const zoomAt = (cx: number, cy: number, factor: number) => {
    const r = canvasRef.current!.getBoundingClientRect()
    const { x, y, k } = view.current
    const nk = Math.min(4, Math.max(0.15, k * factor))
    touched.current = true
    const px = cx - r.left, py = cy - r.top
    view.current = { k: nk, x: px - ((px - x) / k) * nk, y: py - ((py - y) / k) * nk }
    setZoom(nk)
    requestDraw()
  }
  const zoomCenter = (factor: number) => {
    const r = canvasRef.current!.getBoundingClientRect()
    zoomAt(r.left + r.width / 2, r.top + r.height / 2, factor)
  }

  // wheel must be non-passive to prevent page scroll
  React.useEffect(() => {
    const cv = canvasRef.current
    if (!cv) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018)))
    }
    cv.addEventListener('wheel', onWheel, { passive: false })
    return () => cv.removeEventListener('wheel', onWheel)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const pointers = React.useRef(new Map<number, { x: number; y: number }>())
  const gesture = React.useRef<{ node: GNode | null; moved: boolean; pinch?: number; last?: { x: number; y: number } }>({ node: null, moved: false })

  const onPointerDown = (e: React.PointerEvent) => {
    canvasRef.current!.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      gesture.current = { node: null, moved: true, pinch: Math.hypot(a.x - b.x, a.y - b.y) }
      return
    }
    const node = hit(e.clientX, e.clientY)
    gesture.current = { node, moved: false, last: { x: e.clientX, y: e.clientY } }
    if (node) {
      node.fx = node.x; node.fy = node.y
      if (!reduced) simRef.current?.alphaTarget(0.25).restart()
    }
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const g = gesture.current
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 2 && g.pinch) {
      const [a, b] = [...pointers.current.values()]
      const d = Math.hypot(a.x - b.x, a.y - b.y)
      zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, d / g.pinch)
      g.pinch = d
      return
    }
    if (pointers.current.size === 0) {
      // hover
      const n = hit(e.clientX, e.clientY)
      if (n !== hoverRef.current) {
        hoverRef.current = n
        setHoverId(n?.id ?? null)
        canvasRef.current!.style.cursor = n ? 'pointer' : 'grab'
        requestDraw()
      }
      return
    }
    if (!g.last) return
    const dx = e.clientX - g.last.x, dy = e.clientY - g.last.y
    if (Math.abs(dx) + Math.abs(dy) > 2) { g.moved = true; touched.current = true }
    g.last = { x: e.clientX, y: e.clientY }
    if (g.node) {
      const p = toWorld(e.clientX, e.clientY)
      g.node.fx = p.x; g.node.fy = p.y
      if (reduced) { g.node.x = p.x; g.node.y = p.y }
      requestDraw()
    } else {
      view.current.x += dx
      view.current.y += dy
      canvasRef.current!.style.cursor = 'grabbing'
      requestDraw()
    }
  }
  const onPointerUp = (e: React.PointerEvent) => {
    // only a press that started on the graph counts (e.g. not the mouse-up after
    // picking a result from the search list that lay over the graph)
    if (!pointers.current.has(e.pointerId)) return
    pointers.current.delete(e.pointerId)
    const g = gesture.current
    if (pointers.current.size > 0) return
    if (g.node) {
      g.node.fx = null; g.node.fy = null
      simRef.current?.alphaTarget(0)
    }
    if (!g.moved) onSelect(g.node?.id ?? null)
    gesture.current = { node: null, moved: false }
    canvasRef.current!.style.cursor = hoverRef.current ? 'pointer' : 'grab'
  }
  const onLeave = () => {
    if (hoverRef.current) { hoverRef.current = null; setHoverId(null); requestDraw() }
  }

  // Focus button: open the branch of the running experiment; pressing again steps to the next one
  const focusRunning = () => {
    const runs = experiments
      .filter((e) => e.status === 'IN_PROGRESS')
      .sort((a, b) => (b.executedAt ?? b.createdAt).localeCompare(a.executedAt ?? a.createdAt))
    if (!runs.length) { fit(); return }
    const at = runs.findIndex((e) => e.id === selectedId)
    const next = runs[(at + 1) % runs.length]
    if (next.id === selectedId) { touched.current = true; fit(true, branchOf(next.id, linksRef.current)) }
    else onSelect(next.id)
  }

  const hovered = hoverId ? experiments.find((e) => e.id === hoverId) : null
  const hv = hovered?.metrics?.[metric]

  return (
    <div className={cn('flex flex-col', className)}>
      <div className="flex items-center justify-between gap-3 pb-3">
        <GraphSearch
          experiments={experiments}
          onPick={(id) => {
            if (id === selectedId) { touched.current = true; fit(true, branchOf(id, linksRef.current)) }
            else onSelect(id)
          }}
        />
        <div className="flex items-center gap-1.5">
          <button className="grid size-8 place-items-center rounded-md border bg-card text-primary hover:bg-muted" onClick={() => zoomCenter(1 / 1.25)} aria-label="Zoom out"><Minus className="size-4" /></button>
          <span className="w-12 text-center text-sm font-medium tabular">{Math.round(zoom * 100)}%</span>
          <button className="grid size-8 place-items-center rounded-md border bg-card text-primary hover:bg-muted" onClick={() => zoomCenter(1.25)} aria-label="Zoom in"><Plus className="size-4" /></button>
          <button className="grid size-8 place-items-center rounded-md border bg-card text-primary hover:bg-muted" onClick={focusRunning} aria-label="Focus on the running experiment" title="Focus on the running experiment"><LocateFixed className="size-4" /></button>
          <button className="flex h-8 items-center gap-1 rounded-md border bg-card px-2.5 text-sm font-medium text-primary hover:bg-muted" onClick={() => fit()} aria-label="Fit to screen">
            <Maximize className="size-3.5 sm:hidden" /><span className="hidden sm:inline">Fit</span>
          </button>
        </div>
      </div>
      <div ref={wrapRef} className="relative min-h-0 flex-1 overflow-hidden rounded-lg border" style={{ background: palette.bg }}>
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`Graph of ${experiments.length} experiments. Use the list below the graph to select one with the keyboard.`}
          className="absolute inset-0 touch-none select-none"
          style={{ cursor: 'grab' }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onPointerLeave={onLeave}
        />

        {/* hover card */}
        {hovered && (
          <div className="pointer-events-none absolute left-3 top-3 max-w-[240px] rounded-lg border bg-card/95 px-3 py-2 text-xs text-foreground shadow-lg backdrop-blur">
            <p className="flex items-center gap-1.5 font-semibold">
              <span className="size-2 rounded-full" style={{ background: STATUS[hovered.status].color }} />
              {hovered.code} · {STATUS[hovered.status].label} · {fmtDate(hovered.completedAt ?? hovered.executedAt ?? hovered.createdAt)}
            </p>
            <p className="mt-0.5 truncate text-sm">{hovered.title}</p>
            <p className="mt-0.5 text-muted-foreground">{metricLabel(metric)} {hv !== undefined ? fmtMetric(hv) : '–'}{hovered.id === bestId ? ' · best' : ''}</p>
          </div>
        )}

        {/* Obsidian-like settings panel */}
        <div className="absolute right-3 top-3 text-foreground">
          {!panel ? (
            <button onClick={() => setPanel(true)} className="grid size-8 place-items-center rounded-md border bg-card/80 hover:bg-muted" aria-label="Graph settings">
              <SlidersHorizontal className="size-4" />
            </button>
          ) : (
            <div className="w-56 rounded-lg border bg-card/95 p-3 text-xs shadow-xl backdrop-blur">
              <div className="mb-2 flex items-center justify-between">
                <p className="font-semibold">Graph settings</p>
                <button onClick={() => setPanel(false)} aria-label="Close graph settings" className="grid size-6 place-items-center rounded hover:bg-muted"><X className="size-3.5" /></button>
              </div>
              <Toggle label="Similar-parameter links" checked={showSimilar} onChange={setShowSimilar} />
              <Toggle label="Labels" checked={showLabels} onChange={setShowLabels} />
              <p className="mb-1 mt-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Forces</p>
              <Slider label="Center force" min={0} max={0.3} step={0.01} value={forces.center} onChange={(v) => setForces((f) => ({ ...f, center: v }))} />
              <Slider label="Repel force" min={20} max={800} step={10} value={forces.repel} onChange={(v) => setForces((f) => ({ ...f, repel: v }))} />
              <Slider label="Link force" min={0} max={1} step={0.05} value={forces.link} onChange={(v) => setForces((f) => ({ ...f, link: v }))} />
              <Slider label="Link distance" min={20} max={200} step={5} value={forces.distance} onChange={(v) => setForces((f) => ({ ...f, distance: v }))} />
              <button onClick={() => setForces(DEFAULT_FORCES)} className="mt-2 w-full rounded-md bg-muted py-1.5 font-medium hover:bg-primary-soft hover:text-primary">Reset forces</button>
            </div>
          )}
        </div>

        {/* legend */}
        <div className="pointer-events-none absolute bottom-2 left-3 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
          {STATUS_ORDER.map((s) => (
            <span key={s} className="inline-flex items-center gap-1"><span className="size-2 rounded-full" style={{ background: STATUS[s].color }} />{STATUS[s].label}</span>
          ))}
          <span className="inline-flex items-center gap-1"><span className="size-2 rounded-full ring-1 ring-amber-400" />Best</span>
        </div>
      </div>
      {/* keyboard / screen-reader access to the nodes */}
      <ul className="sr-only">
        {experiments.map((e) => (
          <li key={e.id}><button onClick={() => onSelect(e.id)}>{e.code} {e.title}, {STATUS[e.status].label}</button></li>
        ))}
      </ul>
    </div>
  )
}

function applyForces(sim: Simulation<GNode, GLink>, f: Forces) {
  const link = sim.force('link') as ReturnType<typeof forceLink<GNode, GLink>>
  link.distance((l) => (l.kind === 'similar' ? f.distance * 1.6 : f.distance)).strength((l) => (l.kind === 'similar' ? f.link * 0.08 : f.link))
  ;(sim.force('charge') as ReturnType<typeof forceManyBody<GNode>>).strength(-f.repel).distanceMax(600)
  ;(sim.force('x') as ReturnType<typeof forceX<GNode>>).strength(f.center)
  ;(sim.force('y') as ReturnType<typeof forceY<GNode>>).strength(f.center)
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between py-1">
      <span>{label}</span>
      <button
        type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
        className={cn('relative h-4 w-7 rounded-full transition-colors', checked ? 'bg-primary' : 'bg-foreground/20')}
      >
        <span className={cn('absolute top-0.5 size-3 rounded-full bg-[#fff] shadow-sm transition-transform', checked ? 'translate-x-3.5' : 'translate-x-0.5')} />
      </button>
    </label>
  )
}

function Slider({ label, value, onChange, min, max, step }: { label: string; value: number; onChange: (v: number) => void; min: number; max: number; step: number }) {
  return (
    <label className="block py-1">
      <span className="block text-foreground/80">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-1 w-full" style={{ accentColor: 'hsl(var(--primary))' }} />
    </label>
  )
}

/** R17 in the graph: find a run by number ("29"), code ("exp-029") or title, then focus it like a click. */
function GraphSearch({ experiments, onPick }: { experiments: Experiment[]; onPick: (id: string) => void }) {
  const [q, setQ] = React.useState('')
  const [open, setOpen] = React.useState(false)
  const [active, setActive] = React.useState(0)
  const results = React.useMemo(() => {
    const t = q.trim().toLowerCase()
    if (!t) return []
    const num = /^(exp-?)?0*(\d+)$/.exec(t)?.[2]
    const scored = experiments
      .map((e) => {
        const code = e.code.toLowerCase()
        const n = /(\d+)$/.exec(code)?.[1]?.replace(/^0+/, '')
        const score = num !== undefined && n === num ? 0 : code.includes(t) ? 1 : e.title.toLowerCase().includes(t) ? 2 : -1
        return { e, score }
      })
      .filter((r) => r.score >= 0)
      .sort((a, b) => a.score - b.score || a.e.code.localeCompare(b.e.code))
    return scored.slice(0, 8).map((r) => r.e)
  }, [q, experiments])
  React.useEffect(() => setActive(0), [q])

  const pick = (e?: Experiment) => {
    if (!e) return
    onPick(e.id)
    setQ('')
    setOpen(false)
  }

  return (
    <div className="relative w-full max-w-xs">
      <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <input
        value={q}
        onChange={(ev) => { setQ(ev.target.value); setOpen(true) }}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 120)}
        onKeyDown={(ev) => {
          if (ev.key === 'ArrowDown') { ev.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)) }
          else if (ev.key === 'ArrowUp') { ev.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
          else if (ev.key === 'Enter') { ev.preventDefault(); pick(results[active]) }
          else if (ev.key === 'Escape') { ev.stopPropagation(); setQ(''); setOpen(false) }
        }}
        placeholder="Find in graph: 29, exp-029 or a title"
        aria-label="Find an experiment in the graph"
        className="h-8 w-full rounded-md border bg-card pl-8 pr-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
      />
      {open && q.trim() && (
        <ul className="absolute left-0 right-0 top-9 z-20 max-h-72 overflow-auto rounded-lg border bg-card py-1 text-sm shadow-xl" role="listbox">
          {results.length === 0 && <li className="px-3 py-2 text-muted-foreground">No experiment found</li>}
          {results.map((e, i) => (
            <li key={e.id} role="option" aria-selected={i === active}>
              <button
                type="button"
                onMouseDown={(ev) => { ev.preventDefault(); pick(e) }}
                onMouseEnter={() => setActive(i)}
                className={cn('flex w-full items-center gap-2 px-3 py-1.5 text-left', i === active && 'bg-muted')}
              >
                <span className="size-2 shrink-0 rounded-full" style={{ background: STATUS[e.status].color }} />
                <span className="shrink-0 font-semibold tabular">{e.code}</span>
                <span className="min-w-0 truncate text-muted-foreground">{e.title}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
