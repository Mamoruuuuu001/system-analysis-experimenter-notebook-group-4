import { CheckCircle2, Circle, CirclePause, CirclePlay, CircleX, type LucideIcon } from 'lucide-react'
import type { NodeStatus } from './types'

export interface StatusMeta {
  label: string
  short: string
  icon: LucideIcon
  color: string
  /** Tailwind classes for a soft badge */
  badge: string
  /** Tailwind classes for node border / tint */
  node: string
}

export const STATUS: Record<NodeStatus, StatusMeta> = {
  PLANNED: {
    label: 'Planned',
    short: 'Planned',
    icon: Circle,
    color: '#6b7280',
    badge: 'border-gray-300 bg-gray-50 text-gray-700',
    node: 'border-dashed border-gray-300',
  },
  IN_PROGRESS: {
    label: 'In progress',
    short: 'Running',
    icon: CirclePlay,
    color: '#d9730d',
    badge: 'border-orange-300 bg-orange-50 text-orange-700',
    node: 'border-orange-300',
  },
  COMPLETED: {
    label: 'Completed',
    short: 'Done',
    icon: CheckCircle2,
    color: '#16a34a',
    badge: 'border-green-300 bg-green-50 text-green-700',
    node: 'border-green-200',
  },
  PAUSED: {
    label: 'Paused',
    short: 'Paused',
    icon: CirclePause,
    color: '#7c3aed',
    badge: 'border-violet-300 bg-violet-50 text-violet-700',
    node: 'border-violet-300',
  },
  ABANDONED: {
    label: 'Abandoned',
    short: 'Abandoned',
    icon: CircleX,
    color: '#dc2626',
    badge: 'border-red-300 bg-red-50 text-red-700',
    node: 'border-red-200',
  },
}

export const STATUS_ORDER: NodeStatus[] = ['COMPLETED', 'IN_PROGRESS', 'PLANNED', 'PAUSED', 'ABANDONED']

/** Mirrors the back-end state machine (SPEC.md). */
export const TRANSITIONS: Record<NodeStatus, NodeStatus[]> = {
  PLANNED: ['IN_PROGRESS', 'ABANDONED'],
  IN_PROGRESS: ['COMPLETED', 'PAUSED', 'ABANDONED'],
  PAUSED: ['IN_PROGRESS', 'ABANDONED'],
  ABANDONED: ['IN_PROGRESS'],
  COMPLETED: [],
}

export const TRANSITION_LABEL: Partial<Record<NodeStatus, string>> = {
  IN_PROGRESS: 'Start run',
  COMPLETED: 'Mark completed',
  PAUSED: 'Pause',
  ABANDONED: 'Abandon',
}
