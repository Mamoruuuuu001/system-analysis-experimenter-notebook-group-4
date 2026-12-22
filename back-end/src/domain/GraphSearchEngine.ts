import type { ExperimentNode } from "./ExperimentNode";
import type { NodeStatus, ParamValue } from "./types";

export type CompareOp = ">=" | "<=" | ">" | "<" | "=";
export const COMPARE_OPS: readonly CompareOp[] = [">=", "<=", ">", "<", "="];
export type SearchSort = "newest" | "oldest" | "metric";

export interface SearchQuery {
  q?: string;
  status?: NodeStatus[];
  assignee?: string;
  from?: Date;
  to?: Date;
  metric?: string;
  mop?: CompareOp;
  mvalue?: number;
  param?: string;
  pop?: CompareOp;
  pvalue?: string | number | boolean;
  sort?: SearchSort;
  /** metric used for sort=metric when no `metric` filter is given */
  sortMetric?: string;
}

export interface SearchHit {
  node: ExperimentNode;
  snippet: string;
}

const SNIPPET_RADIUS = 40;

export function compare(a: number | string, op: CompareOp, b: number | string): boolean {
  switch (op) {
    case ">=": return a >= b;
    case "<=": return a <= b;
    case ">": return a > b;
    case "<": return a < b;
    case "=": return a === b;
  }
}

function toNumber(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  return null;
}

function paramMatches(actual: ParamValue | undefined, op: CompareOp, expected: ParamValue): boolean {
  if (actual === undefined) return false;
  const an = toNumber(actual);
  const en = toNumber(expected);
  if (an !== null && en !== null) return compare(an, op, en);
  const as = String(actual).toLowerCase();
  const es = String(expected).toLowerCase();
  return compare(as, op, es);
}

/** Searchable text fragments of a node, in snippet-priority order. */
function textFields(n: ExperimentNode): string[] {
  const out = [n.title, n.notes];
  for (const a of n.attachments) out.push(a.title, a.content);
  for (const t of n.tables) {
    out.push(t.title, ...t.columns);
    for (const row of t.rows) out.push(...row);
  }
  return out.filter((s) => typeof s === "string" && s.length > 0);
}

export function makeSnippet(text: string, index: number, length: number): string {
  const start = Math.max(0, index - SNIPPET_RADIUS);
  const end = Math.min(text.length, index + length + SNIPPET_RADIUS);
  const body = text.slice(start, end).replace(/\s+/g, " ").trim();
  return `${start > 0 ? "…" : ""}${body}${end < text.length ? "…" : ""}`;
}

export class GraphSearchEngine {
  search(nodes: Iterable<ExperimentNode>, query: SearchQuery = {}): SearchHit[] {
    const keyword = query.q?.trim().toLowerCase() ?? "";
    const assignee = query.assignee?.trim().toLowerCase() ?? "";
    const hits: SearchHit[] = [];

    for (const n of nodes) {
      if (query.status?.length && !query.status.includes(n.status)) continue;
      if (assignee && n.assignee.toLowerCase() !== assignee) continue;
      if (query.from && n.createdAt < query.from) continue;
      if (query.to && n.createdAt > query.to) continue;
      if (query.metric && query.mop && query.mvalue !== undefined) {
        const v = n.metrics[query.metric];
        if (typeof v !== "number" || !compare(v, query.mop, query.mvalue)) continue;
      }
      if (query.param && query.pop && query.pvalue !== undefined) {
        if (!paramMatches(n.parameters[query.param], query.pop, query.pvalue)) continue;
      }

      let snippet: string;
      if (keyword) {
        let found: string | null = null;
        for (const field of textFields(n)) {
          const idx = field.toLowerCase().indexOf(keyword);
          if (idx >= 0) {
            found = makeSnippet(field, idx, keyword.length);
            break;
          }
        }
        if (found === null) continue;
        snippet = found;
      } else {
        snippet = n.notes ? makeSnippet(n.notes, 0, 0) : "";
      }
      hits.push({ node: n, snippet });
    }

    const sort = query.sort ?? "newest";
    if (sort === "metric") {
      const m = query.metric ?? query.sortMetric ?? "accuracy";
      const val = (h: SearchHit) => (typeof h.node.metrics[m] === "number" ? h.node.metrics[m] : -Infinity);
      hits.sort((a, b) => val(b) - val(a) || b.node.createdAt.getTime() - a.node.createdAt.getTime());
    } else {
      const dir = sort === "oldest" ? 1 : -1;
      hits.sort((a, b) => dir * (a.node.createdAt.getTime() - b.node.createdAt.getTime()) || a.node.code.localeCompare(b.node.code));
    }
    return hits;
  }
}
