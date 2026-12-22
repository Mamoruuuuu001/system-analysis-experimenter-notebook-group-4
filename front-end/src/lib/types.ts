export type NodeStatus = 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'PAUSED' | 'ABANDONED'
export type ParamValue = string | number | boolean
export type ParamSource = 'inherited' | 'changed' | 'new'

export interface ProjectSummary {
  id: string
  slug: string
  name: string
  description?: string | null
  color?: string | null
  dueDate?: string | null
  coverUrl?: string | null
  createdAt: string
  counts: Record<NodeStatus, number> & { total: number }
  best: { metric: string; value: number; experimentId: string; code: string; title: string } | null
}

export interface ResultTable {
  id: string
  title: string
  columns: string[]
  rows: string[][]
}

export interface TextAttachment {
  id: string
  title: string
  content: string
}

export interface Experiment {
  id: string
  code: string
  projectId: string
  title: string
  status: NodeStatus
  algorithm?: string | null
  version?: string | null
  seed?: number | null
  assignee?: string | null
  progress?: number | null
  createdAt: string
  executedAt?: string | null
  completedAt?: string | null
  notes?: string | null
  parameters: Record<string, ParamValue>
  parameterSources?: Record<string, ParamSource>
  metrics: Record<string, number>
  interim?: boolean
  tables: ResultTable[]
  attachments: TextAttachment[]
  parentIds: string[]
  childIds: string[]
}

export interface SearchResult {
  experiment: Experiment
  snippet?: string | null
}

