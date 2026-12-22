import { CycleDetectedError, NodeNotFoundError } from "./errors";
import type { ExperimentNode } from "./ExperimentNode";

/** DAG of the experiments of one project. Edges are kept in node.parentIds / node.childIds. */
export class ExperimentGraph {
  private readonly nodes = new Map<string, ExperimentNode>();

  constructor(nodes: Iterable<ExperimentNode> = []) {
    const list = [...nodes];
    for (const n of list) this.nodes.set(n.id, n);
    // Reconcile edges from parentIds (source of truth) so childIds are consistent.
    for (const n of list) n.childIds = [];
    for (const n of list) {
      n.parentIds = n.parentIds.filter((p) => this.nodes.has(p) && p !== n.id);
      for (const p of n.parentIds) {
        const parent = this.nodes.get(p)!;
        if (!parent.childIds.includes(n.id)) parent.childIds.push(n.id);
      }
    }
  }

  get size(): number {
    return this.nodes.size;
  }

  all(): ExperimentNode[] {
    return [...this.nodes.values()];
  }

  has(id: string): boolean {
    return this.nodes.has(id);
  }

  get(id: string): ExperimentNode {
    const n = this.nodes.get(id);
    if (!n) throw new NodeNotFoundError(id);
    return n;
  }

  find(id: string): ExperimentNode | undefined {
    return this.nodes.get(id);
  }

  /** Add a node; its parentIds that exist in the graph are linked (with cycle checks). */
  addNode(node: ExperimentNode): ExperimentNode {
    const parents = [...node.parentIds];
    node.parentIds = [];
    node.childIds = node.childIds.filter((c) => this.nodes.has(c));
    this.nodes.set(node.id, node);
    for (const c of node.childIds) {
      const child = this.nodes.get(c)!;
      if (!child.parentIds.includes(node.id)) child.parentIds.push(node.id);
    }
    for (const p of parents) {
      if (this.nodes.has(p)) this.link(p, node.id);
    }
    return node;
  }

  /** True if adding parent -> child would create a cycle (incl. self-link). */
  wouldCreateCycle(parentId: string, childId: string): boolean {
    if (parentId === childId) return true;
    // cycle iff parent is reachable from child
    return this.descendants(childId).some((d) => d.id === parentId);
  }

  link(parentId: string, childId: string): void {
    if (parentId === childId) {
      throw new CycleDetectedError(parentId, childId, "An experiment cannot be linked to itself");
    }
    const parent = this.get(parentId);
    const child = this.get(childId);
    if (child.parentIds.includes(parentId)) return; // idempotent
    if (this.wouldCreateCycle(parentId, childId)) throw new CycleDetectedError(parentId, childId);
    child.parentIds.push(parentId);
    if (!parent.childIds.includes(childId)) parent.childIds.push(childId);
  }

  unlink(parentId: string, childId: string): void {
    const parent = this.get(parentId);
    const child = this.get(childId);
    child.parentIds = child.parentIds.filter((p) => p !== parentId);
    parent.childIds = parent.childIds.filter((c) => c !== childId);
  }

  /** Remove a node and every edge touching it. Children become unlinked from it (they may become roots). */
  removeNode(id: string): ExperimentNode {
    const node = this.get(id);
    for (const p of node.parentIds) {
      const parent = this.nodes.get(p);
      if (parent) parent.childIds = parent.childIds.filter((c) => c !== id);
    }
    for (const c of node.childIds) {
      const child = this.nodes.get(c);
      if (child) child.parentIds = child.parentIds.filter((p) => p !== id);
    }
    this.nodes.delete(id);
    node.parentIds = [];
    node.childIds = [];
    return node;
  }

  descendants(id: string): ExperimentNode[] {
    return this.walk(id, (n) => n.childIds);
  }

  ancestors(id: string): ExperimentNode[] {
    return this.walk(id, (n) => n.parentIds);
  }

  roots(): ExperimentNode[] {
    return this.all().filter((n) => n.parentIds.length === 0);
  }

  /** First parent (primary lineage), if any. */
  primaryParent(id: string): ExperimentNode | undefined {
    const first = this.get(id).parentIds[0];
    return first ? this.nodes.get(first) : undefined;
  }

  private walk(startId: string, next: (n: ExperimentNode) => string[]): ExperimentNode[] {
    const start = this.get(startId);
    const seen = new Set<string>([startId]);
    const out: ExperimentNode[] = [];
    const queue = [...next(start)];
    while (queue.length) {
      const nid = queue.shift()!;
      if (seen.has(nid)) continue;
      seen.add(nid);
      const n = this.nodes.get(nid);
      if (!n) continue;
      out.push(n);
      queue.push(...next(n));
    }
    return out;
  }
}
