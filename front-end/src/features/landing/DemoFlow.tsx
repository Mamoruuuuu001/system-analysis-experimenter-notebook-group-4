import * as React from 'react'
import { Background, BackgroundVariant, Handle, Position, ReactFlow, getSmoothStepPath, type Edge, type EdgeProps, type Node, type NodeProps } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { motion, useTransform, type MotionValue } from 'motion/react'
import { STATUS } from '@/lib/status'
import type { NodeStatus } from '@/lib/types'
import { cn } from '@/lib/utils'
import { RUNS, type DemoSnapshot } from './demoData'

export const DemoTime = React.createContext<MotionValue<number> | null>(null)

type Run = (typeof RUNS)[keyof typeof RUNS]
type DemoNodeData = { run: Run; status: NodeStatus; best: boolean; selected: boolean; progress: [number, number, number] }

const W = 170
const H = 78

function DemoNode({ data }: NodeProps<Node<DemoNodeData>>) {
  const time = React.useContext(DemoTime)!
  const { run, status, best, selected, progress: [from, to, max] } = data
  const s = STATUS[status]
  const Icon = s.icon
  const p = useTransform(time, [from, to], [0, max], { clamp: true })
  const width = useTransform(p, (v) => `${v * 100}%`)
  const acc = useTransform(p, (v) => (status === 'COMPLETED' ? run.acc : 0.5 + v * (run.acc - 0.5)).toFixed(2))
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.85, y: -6 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 380, damping: 28 }}
      style={{ width: W, height: H }}
      className={cn(
        'relative flex flex-col justify-between overflow-hidden rounded-lg border bg-white px-3 py-2 shadow-sm transition-[border-color,box-shadow] duration-300',
        s.node,
        selected && 'border-primary ring-2 ring-primary ring-offset-1',
      )}
    >
      <Handle type="target" position={Position.Top} isConnectable={false} />
      <div className="flex items-center justify-between text-[10px]">
        <motion.span key={status} initial={{ opacity: 0, y: 3 }} animate={{ opacity: 1, y: 0 }} className="inline-flex items-center gap-1 font-medium" style={{ color: s.color }}>
          <Icon className="size-3" strokeWidth={2.5} /> {s.label}
        </motion.span>
        <span className="text-gray-400">{run.code}</span>
      </div>
      <p className="truncate text-[13px] font-semibold leading-tight">{run.title}</p>
      <div className="flex items-center justify-between text-[11px] text-gray-500">
        <span>Acc <motion.span className="font-semibold text-gray-900 tabular">{status === 'PLANNED' ? '–' : acc}</motion.span>{status === 'IN_PROGRESS' && '*'}</span>
        {best && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="rounded bg-primary px-1.5 py-px text-[9px] font-semibold text-white">Best</motion.span>}
      </div>
      {status === 'IN_PROGRESS' && (
        <div className="absolute inset-x-0 bottom-0 h-[3px] bg-orange-100">
          <motion.div className="h-full bg-orange-500" style={{ width }} />
        </div>
      )}
      <Handle type="source" position={Position.Bottom} isConnectable={false} />
    </motion.div>
  )
}

function DrawEdge({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition }: EdgeProps) {
  const [path] = getSmoothStepPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, borderRadius: 8 })
  return (
    <motion.path
      d={path} fill="none" stroke="#aab1bc" strokeWidth={1.5}
      initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, ease: 'easeOut' }}
    />
  )
}

const nodeTypes = { demo: DemoNode }
const edgeTypes = { draw: DrawEdge }

export default function DemoFlow({ snap }: { snap: DemoSnapshot }) {
  const { nodes, edges } = React.useMemo(() => {
    const nodes: Node<DemoNodeData>[] = []
    const edges: Edge[] = []
    if (snap.baseline) {
      nodes.push({
        id: 'b', type: 'demo', position: { x: 225, y: 27 },
        data: { run: RUNS.base, status: snap.baseline, best: !snap.best && snap.baseline === 'COMPLETED', selected: snap.inspector, progress: [4.5, 6.0, 1] },
      })
    }
    if (snap.children >= 1) {
      nodes.push({ id: 'c1', type: 'demo', position: { x: 125, y: 191 }, data: { run: RUNS.lr, status: snap.lrStatus, best: snap.best, selected: false, progress: [9.1, 9.95, 1] } })
      edges.push({ id: 'e1', source: 'b', target: 'c1', type: 'draw' })
    }
    if (snap.children >= 2) {
      nodes.push({ id: 'c2', type: 'demo', position: { x: 325, y: 191 }, data: { run: RUNS.batch, status: snap.batchStatus, best: false, selected: false, progress: [9.3, 10.75, 0.6] } })
      edges.push({ id: 'e2', source: 'b', target: 'c2', type: 'draw' })
    }
    return { nodes, edges }
  }, [snap.baseline, snap.children, snap.lrStatus, snap.batchStatus, snap.best, snap.inspector])

  return (
    <ReactFlow
      nodes={nodes} edges={edges} nodeTypes={nodeTypes} edgeTypes={edgeTypes}
      defaultViewport={{ x: 0, y: 0, zoom: 1 }}
      nodesDraggable={false} nodesConnectable={false} elementsSelectable={false}
      panOnDrag={false} zoomOnScroll={false} zoomOnPinch={false} zoomOnDoubleClick={false} preventScrolling={false}
      proOptions={{ hideAttribution: true }}
    >
      <Background variant={BackgroundVariant.Dots} gap={16} size={1} color="hsl(var(--dots))" />
    </ReactFlow>
  )
}
