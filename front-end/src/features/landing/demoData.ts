/**
 * Isolated mock data + timeline for the landing-page product demo.
 * Nothing here touches the API or real project data.
 */
import type { NodeStatus } from '@/lib/types'

/** Design canvas the demo is laid out on; it is scaled to fit its container. */
export const CANVAS_W = 960
export const CANVAS_H = 560
/** One loop, in seconds. */
export const LOOP = 14.6

export const CHAPTERS = [
  { label: 'Create a project', start: 0, end: 3.1 },
  { label: 'Plan & run', start: 3.1, end: 7.0 },
  { label: 'Branch', start: 7.0, end: 10.3 },
  { label: 'Compare', start: 10.3, end: LOOP },
] as const

export const DEMO_PROJECTS = [
  { name: 'CNN-CIFAR10', color: '#0b5cad', desc: 'Image classification with ResNet.', done: 5, total: 10, best: 0.88 },
  { name: 'YOLO-Helm', color: '#d9730d', desc: 'Helmet detection in CCTV.', done: 3, total: 7, best: 0.71 },
]
export const NEW_PROJECT = { name: 'ViT-Flowers', color: '#7c3aed', desc: 'Fine-tune a ViT on Oxford Flowers.' }

export const RUNS = {
  base: { id: 'b', code: 'exp-001', title: 'Baseline', params: 'lr 0.05 · batch 32', acc: 0.82, f1: 0.8, auc: 0.89, loss: 0.54 },
  lr: { id: 'c1', code: 'exp-002', title: 'LR 0.01', params: 'lr 0.01 · batch 32', acc: 0.88, f1: 0.87, auc: 0.93, loss: 0.37 },
  batch: { id: 'c2', code: 'exp-003', title: 'Batch 64', params: 'lr 0.05 · batch 64', acc: 0.85, f1: 0.83, auc: 0.91, loss: 0.44 },
}

/** Cursor path in canvas px: [time, x, y]. */
export const CURSOR: [number, number, number][] = [
  [0, 640, 470], [0.9, 878, 70], [1.25, 878, 70], [2.3, 716, 230], [2.85, 716, 230],
  [3.35, 760, 150], [3.85, 872, 70], [4.15, 872, 70], [6.6, 720, 300],
  [7.3, 382, 170], [7.75, 382, 170], [8.3, 828, 520], [8.75, 828, 520],
  [10.0, 560, 330], [10.55, 28, 167], [10.9, 28, 167], [13.6, 460, 420], [LOOP, 640, 470],
]
/** Moments the cursor clicks. */
export const CLICKS = [1.05, 2.7, 3.95, 7.55, 8.55, 10.7]

export interface DemoSnapshot {
  scene: 'projects' | 'tree' | 'compare'
  typed: number
  newCard: boolean
  baseline: NodeStatus | null
  inspector: boolean
  children: number
  lrStatus: NodeStatus
  batchStatus: NodeStatus
  best: boolean
  compare: number
}

/** Discrete UI state for a moment in the loop (continuous motion is derived separately). */
export function snapshotAt(t: number): DemoSnapshot {
  const scene = t < 3.0 ? 'projects' : t < 10.75 ? 'tree' : 'compare'
  return {
    scene,
    newCard: t >= 1.1,
    typed: t < 1.2 ? 0 : Math.min(NEW_PROJECT.name.length, Math.floor((t - 1.2) / 0.07)),
    baseline: t < 4.0 ? null : t < 4.5 ? 'PLANNED' : t < 6.0 ? 'IN_PROGRESS' : 'COMPLETED',
    inspector: t >= 7.6 && t < 10.75,
    children: t < 8.75 ? 0 : t < 8.95 ? 1 : 2,
    lrStatus: t < 9.1 ? 'PLANNED' : t < 9.95 ? 'IN_PROGRESS' : 'COMPLETED',
    batchStatus: t < 9.3 ? 'PLANNED' : 'IN_PROGRESS',
    best: t >= 10.0,
    compare: t < 11.0 ? 0 : t < 12.2 ? 1 : 2,
  }
}

export const sameSnapshot = (a: DemoSnapshot, b: DemoSnapshot) =>
  (Object.keys(a) as (keyof DemoSnapshot)[]).every((k) => a[k] === b[k])
