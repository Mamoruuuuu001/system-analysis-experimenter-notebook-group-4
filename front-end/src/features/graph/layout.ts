import * as dagre from '@dagrejs/dagre'
import type { Experiment } from '@/lib/types'

export const NODE_W = 184
export const NODE_H = 88

export function treeLayout(exps: Experiment[], dir: 'TB' | 'LR' = 'TB') {
  const g = new dagre.graphlib.Graph()
  g.setGraph({ rankdir: dir, nodesep: dir === 'LR' ? 16 : 28, ranksep: dir === 'LR' ? 40 : 56, marginx: 16, marginy: 16 })
  g.setDefaultEdgeLabel(() => ({}))
  const ids = new Set(exps.map((e) => e.id))
  exps.forEach((e) => g.setNode(e.id, { width: NODE_W, height: NODE_H }))
  exps.forEach((e) => e.parentIds.forEach((p) => ids.has(p) && g.setEdge(p, e.id)))
  dagre.layout(g)
  const pos: Record<string, { x: number; y: number }> = {}
  exps.forEach((e) => {
    const n = g.node(e.id)
    pos[e.id] = { x: n.x - NODE_W / 2, y: n.y - NODE_H / 2 }
  })
  return pos
}

/** Jaccard similarity of key=value parameter pairs. */
export function paramSimilarity(a: Experiment, b: Experiment) {
  const A = new Set(Object.entries(a.parameters).map(([k, v]) => `${k}=${v}`))
  const B = new Set(Object.entries(b.parameters).map(([k, v]) => `${k}=${v}`))
  if (!A.size || !B.size) return 0
  let inter = 0
  A.forEach((x) => B.has(x) && inter++)
  return inter / (A.size + B.size - inter)
}

export function similarPairs(exps: Experiment[], threshold = 0.6) {
  const linked = new Set<string>()
  exps.forEach((e) => e.parentIds.forEach((p) => { linked.add(`${p}|${e.id}`); linked.add(`${e.id}|${p}`) }))
  const out: { a: string; b: string; score: number }[] = []
  for (let i = 0; i < exps.length; i++)
    for (let j = i + 1; j < exps.length; j++) {
      const a = exps[i], b = exps[j]
      if (linked.has(`${a.id}|${b.id}`)) continue
      const s = paramSimilarity(a, b)
      if (s >= threshold) out.push({ a: a.id, b: b.id, score: s })
    }
  return out
}
