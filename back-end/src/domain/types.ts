export const NODE_STATUSES = ["PLANNED", "IN_PROGRESS", "COMPLETED", "PAUSED", "ABANDONED"] as const;
export type NodeStatus = (typeof NODE_STATUSES)[number];

export type ParamValue = string | number | boolean;
export type Parameters = Record<string, ParamValue>;
export type Metrics = Record<string, number>;

export interface ResultTable {
  id: string;
  title: string;
  columns: string[];
  rows: string[][];
}

export interface TextAttachment {
  id: string;
  title: string;
  content: string;
}

export interface ExperimentNodeProps {
  id: string;
  code: string;
  title: string;
  status: NodeStatus;
  algorithm: string;
  version: string;
  seed: number | null;
  assignee: string;
  createdAt: Date;
  executedAt: Date | null;
  completedAt: Date | null;
  progress: number | null;
  notes: string;
  parameters: Parameters;
  metrics: Metrics;
  interim: boolean;
  tables: ResultTable[];
  attachments: TextAttachment[];
  parentIds: string[];
  childIds: string[];
}

export function isNodeStatus(v: unknown): v is NodeStatus {
  return typeof v === "string" && (NODE_STATUSES as readonly string[]).includes(v);
}
