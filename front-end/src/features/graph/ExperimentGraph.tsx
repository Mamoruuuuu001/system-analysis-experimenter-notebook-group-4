import * as React from 'react'
import {
  Background, BackgroundVariant, Handle, MarkerType, Position, ReactFlow, ReactFlowProvider, getSmoothStepPath,
  useReactFlow, useViewport, type Edge, type EdgeProps, type Node, type NodeProps,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { LocateFixed, Maximize, Minus, Plus } from 'lucide-react'
import type { Experiment } from '@/lib/types'
import { STATUS } from '@/lib/status'
import { cn, fmtMetric, metricLabel } from '@/lib/utils'
import { NODE_H, NODE_W, treeLayout } from './layout'
import { usePrimaryHex } from '@/lib/theme'

type ExpData = { exp: Experiment; metric: string; best: boolean; selected: boolean; dim: boolean; lr?: boolean; reduced?: boolean }
type ExpNodeT = Node<ExpData, 'exp'>
type FlowEdgeT = Edge<{ active: boolean; onPath: boolean; depth: number; reduced: boolean; primary: string }, 'flow'>

function metricShort(m: string) {
  return m === 'accuracy' ? 'Acc' : metricLabel(m)
}

const shortDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })

function ExpCard({ data }: NodeProps<ExpNodeT>) {
  const { exp, metric, best, selected, dim, lr, reduced } = data
  const s = STATUS[exp.status]
  const running = exp.status === 'IN_PROGRESS'
  const showProgress = (running || exp.status === 'PAUSED') && exp.progress != null
  const Icon = s.icon
  const v = exp.metrics?.[metric]
  const interim = exp.interim && exp.status !== 'COMPLETED'
  return (
    <div
      style={{ width: NODE_W, height: NODE_H }}
      className={cn(
        'relative flex flex-col justify-between rounded-lg border bg-card px-3 py-2.5 text-left shadow-sm transition-[box-shadow,opacity,border-color]',
        s.node,
        running && !reduced && 'en-running',
        selected && 'border-primary ring-2 ring-primary ring-offset-2',
        dim && 'opacity-35',
      )}
    >
      <Handle type="target" position={lr ? Position.Left : Position.Top} isConnectable={false} />
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="inline-flex items-center gap-1 font-medium" style={{ color: s.color }}>
          <Icon className="size-3" strokeWidth={2.5} /> {s.label}
        </span>
        <span className="text-muted-foreground">{exp.code}</span>
      </div>
      <p className="truncate text-[14px] font-semibold leading-tight">{exp.title}</p>
      <div className="flex items-center justify-between text-[12px] text-muted-foreground">
        <span>
          {metricShort(metric)} <span className="font-semibold text-foreground tabular">{v !== undefined ? fmtMetric(v) : '–'}{interim && v !== undefined ? '*' : ''}</span>
        </span>
        <span className="flex items-center gap-1.5">
          <span title="Date of the run (completed, started or created)">{shortDate.format(new Date(exp.completedAt ?? exp.executedAt ?? exp.createdAt))}</span>
          {best && <span className="rounded bg-primary px-1.5 py-px text-[10px] font-semibold text-white">Best</span>}
        </span>
      </div>
      {showProgress && (
        <div className="absolute inset-x-0 bottom-0 h-1 overflow-hidden rounded-b-lg bg-orange-100" aria-label={`${exp.progress}% done`}>
          <div className={cn('h-full', running ? 'bg-[#d9730d]' : 'bg-[#7c3aed]', running && !reduced && 'en-stripes')} style={{ width: `${Math.max(4, Math.min(100, exp.progress ?? 0))}%` }} />
        </div>
      )}
      <Handle type="source" position={lr ? Position.Right : Position.Bottom} isConnectable={false} />
    </div>
  )
}

/**
 * Animated edge: a dashed "current" flows from parent to child. Edges into a running
 * experiment use marching dashes; the path to the selected node is highlighted.
 * Edges draw themselves in, level by level, when the tree first appears.
 */
function FlowEdge({ id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, markerEnd, data }: EdgeProps<FlowEdgeT>) {
  const [d] = getSmoothStepPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, borderRadius: 10 })
  const { active = false, onPath = false, depth = 0, reduced = false, primary = '#0b5cad' } = data ?? {}
  const color = onPath ? primary : active ? '#d9730d' : '#b6bcc6'
  return (
    <>
      <path
        id={id}
        d={d}
        fill="none"
        markerEnd={markerEnd}
        pathLength={reduced || (active && !onPath) ? undefined : 1}
        className={cn('react-flow__edge-path', !reduced && (active && !onPath ? 'en-edge-ants' : 'en-edge-draw'))}
        style={{ stroke: color, strokeWidth: onPath || active ? 2 : 1.5, animationDelay: active && !onPath ? undefined : `${depth * 0.18}s`, transition: 'stroke 200ms' }}
      />
      {!reduced && !(active && !onPath) && (
        <path d={d} fill="none" className="en-edge-flow" style={{ stroke: color, strokeWidth: onPath ? 2.2 : 1.5, opacity: onPath || active ? 0.9 : 0.55 }} />
      )}
    </>
  )
}

const edgeTypes = { flow: FlowEdge }

const nodeTypes = { exp: ExpCard }

function ZoomBar({ onFocus }: { onFocus: () => void }) {
  const rf = useReactFlow()
  const { zoom } = useViewport()
  const btn = 'grid size-8 place-items-center rounded-md border bg-card text-primary hover:bg-muted'
  return (
    <div className="flex items-center gap-1.5">
      <button className={btn} onClick={() => rf.zoomOut({ duration: 200 })} aria-label="Zoom out"><Minus className="size-4" /></button>
      <span className="w-12 text-center text-sm font-medium tabular">{Math.round(zoom * 100)}%</span>
      <button className={btn} onClick={() => rf.zoomIn({ duration: 200 })} aria-label="Zoom in"><Plus className="size-4" /></button>
      <button className={btn} onClick={onFocus} aria-label="Focus on the running experiment" title="Focus on the running experiment"><LocateFixed className="size-4" /></button>
      <button className={cn(btn, 'w-auto gap-1 px-2.5 text-sm font-medium')} onClick={() => rf.fitView({ duration: 300, padding: 0.15 })} aria-label="Fit to screen">
        <Maximize className="size-3.5 sm:hidden" /><span className="hidden sm:inline">Fit</span>
      </button>
    </div>
  )
}

export interface GraphProps {
  experiments: Experiment[]
  metric: string
  selectedId?: string | null
  bestId?: string | null
  visibleIds?: Set<string> | null
  onSelect: (id: string | null) => void
  /** Tree direction: top-to-bottom, or left-to-right (better on narrow screens) */
  direction?: 'TB' | 'LR'
  hint?: string
  className?: string
}

function GraphInner({ experiments, metric, selectedId, bestId, visibleIds, onSelect, hint, className, direction = 'TB' }: GraphProps) {
  const rf = useReactFlow()
  const primary = usePrimaryHex()
  const reduced = React.useMemo(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const { nodes, edges } = React.useMemo(() => {
    const dim = (id: string) => !!visibleIds && !visibleIds.has(id)
    const byId = new Map(experiments.map((e) => [e.id, e]))
    // ancestors of the selected node = the path that is highlighted
    const path = new Set<string>()
    const walk = (id: string) => { if (path.has(id)) return; path.add(id); byId.get(id)?.parentIds.forEach(walk) }
    if (selectedId && byId.has(selectedId)) walk(selectedId)
    const depthOf = new Map<string, number>()
    const depth = (id: string, seen = new Set<string>()): number => {
      if (depthOf.has(id)) return depthOf.get(id)!
      if (seen.has(id)) return 0
      seen.add(id)
      const ps = byId.get(id)?.parentIds.filter((p) => byId.has(p)) ?? []
      const d = ps.length ? 1 + Math.max(...ps.map((p) => depth(p, seen))) : 0
      depthOf.set(id, d)
      return d
    }
    const pos = treeLayout(experiments, direction)
    const nodes: ExpNodeT[] = experiments.map((e) => ({
      id: e.id, type: 'exp', position: pos[e.id], draggable: false,
      data: { exp: e, metric, best: e.id === bestId, selected: e.id === selectedId, dim: dim(e.id), lr: direction === 'LR', reduced },
    }))
    const edges: FlowEdgeT[] = experiments.flatMap((e) =>
      e.parentIds.filter((p) => byId.has(p)).map((p) => {
        const onPath = path.has(p) && path.has(e.id)
        const active = e.status === 'IN_PROGRESS'
        const color = onPath ? primary : active ? '#d9730d' : '#b6bcc6'
        return {
          id: `${p}-${e.id}`, source: p, target: e.id, type: 'flow' as const,
          zIndex: onPath ? 1 : 0,
          data: { active, onPath, depth: depth(p), reduced, primary },
          markerEnd: { type: MarkerType.ArrowClosed, color, width: 14, height: 14 },
        }
      }),
    )
    return { nodes: nodes as Node[], edges: edges as Edge[] }
  }, [experiments, metric, selectedId, bestId, visibleIds, direction, reduced, primary])

  // First view: centre the running experiment at 100% zoom; with none running, fit the whole tree.
  const expsRef = React.useRef(experiments)
  expsRef.current = experiments
  const focusIdx = React.useRef(0)
  /** true right after the Focus button was used, so the next press moves to the next running run */
  const focused = React.useRef(false)
  const focusView = React.useCallback((duration = 0, next = false) => {
    const runs = expsRef.current
      .filter((e) => e.status === 'IN_PROGRESS')
      .sort((a, b) => (b.executedAt ?? b.createdAt).localeCompare(a.executedAt ?? a.createdAt))
    // the Focus button steps through the running experiments, most recent first
    focusIdx.current = next && runs.length ? (focusIdx.current + 1) % runs.length : 0
    const running = runs[focusIdx.current]
    const n = running && rf.getNode(running.id)
    if (n) rf.setCenter(n.position.x + NODE_W / 2, n.position.y + NODE_H / 2, { zoom: 1, duration })
    else rf.fitView({ padding: 0.12, duration, maxZoom: 1 })
  }, [rf])

  // Re-focus when the structure or mode changes (not on selection)
  const structureKey = `${direction}:${experiments.map((e) => e.id + e.parentIds.join()).join('|')}`
  React.useEffect(() => {
    const t = setTimeout(() => focusView(250), 30)
    return () => clearTimeout(t)
  }, [structureKey, focusView])

  // Re-fit whenever the canvas itself changes size (rotation, side panel, window resize)
  const boxRef = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    const el = boxRef.current
    if (!el) return
    let t: ReturnType<typeof setTimeout> | undefined
    let last = ''
    const ro = new ResizeObserver(([e]) => {
      const key = `${Math.round(e.contentRect.width)}x${Math.round(e.contentRect.height)}`
      if (key === last || e.contentRect.width === 0) return
      last = key
      clearTimeout(t)
      t = setTimeout(() => focusView(200), 80)
    })
    ro.observe(el)
    return () => { ro.disconnect(); clearTimeout(t) }
  }, [focusView])

  // Keep selected node in view (e.g. when navigating with prev/next)
  React.useEffect(() => {
    if (!selectedId) return
    const n = rf.getNode(selectedId)
    if (!n) return
    const { x, y, zoom } = rf.getViewport()
    const el = document.querySelector('.en-flow') as HTMLElement | null
    if (!el) return
    const sx = n.position.x * zoom + x, sy = n.position.y * zoom + y
    if (sx < 0 || sy < 0 || sx > el.clientWidth - 60 || sy > el.clientHeight - 60) {
      rf.setCenter(n.position.x + NODE_W / 2, n.position.y + NODE_H / 2, { zoom, duration: 300 })
    }
  }, [selectedId, rf])

  return (
    <div className={cn('flex flex-col', className)}>
      <div className="flex items-center justify-between gap-3 pb-3">
        <p className="hidden text-[13px] text-muted-foreground sm:block">{hint ?? 'Click a node to see its details beside the tree.'}</p>
        <p className="text-[13px] text-muted-foreground sm:hidden">Tap a node for details</p>
        <ZoomBar onFocus={() => { focusView(400, focused.current); focused.current = true }} />
      </div>
      <div ref={boxRef} className="en-flow relative min-h-0 flex-1 overflow-hidden rounded-lg border bg-muted/40">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodeClick={(_, n) => onSelect(n.id)}
          onPaneClick={() => onSelect(null)}
          nodesConnectable={false}
          elementsSelectable={false}
          minZoom={0.2}
          maxZoom={2}
          fitView
          fitViewOptions={{ padding: 0.12, maxZoom: 1 }}
          onInit={() => setTimeout(() => focusView(), 50)}
          panOnScroll={false}
          zoomOnScroll
          proOptions={{ hideAttribution: true }}
        >
          <Background variant={BackgroundVariant.Dots} gap={16} size={1} color="hsl(var(--dots))" />
        </ReactFlow>
      </div>
    </div>
  )
}

export default function ExperimentGraph(props: GraphProps) {
  return (
    <ReactFlowProvider>
      <GraphInner {...props} />
    </ReactFlowProvider>
  )
}

