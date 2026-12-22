import {
  DomainValidationError,
  ExperimentGraph,
  ExperimentNode,
  GraphSearchEngine,
  formatCode,
  newId,
  type NodePatch,
  type NodeStatus,
  type Parameters,
  type SearchQuery,
  type TransitionNotice,
} from "../domain";
import { config } from "../config";
import { notFound, unprocessable } from "../lib/httpErrors";
import { prisma } from "../lib/prisma";
import { graphStore, type ExperimentJSON } from "./graphStore";
import { projectService } from "./projectService";

function sortedNodes(graph: ExperimentGraph): ExperimentNode[] {
  return graph.all().sort((a, b) => graphStore.seqOf(a.code) - graphStore.seqOf(b.code));
}

export interface CreateInput {
  title: string;
  algorithm?: string;
  version?: string;
  seed?: number | null;
  assignee?: string;
  notes?: string;
  parameters?: Parameters;
  parentIds?: string[];
}

export interface BranchInput {
  title: string;
  assignee?: string;
  seed?: number | null;
  version?: string;
  algorithm?: string;
  notes?: string;
  parameters?: Parameters;
}

export interface GridInput {
  grid: Record<string, (string | number)[]>;
  seeds?: number[];
  assignee?: string;
}

function cartesian(grid: Record<string, (string | number)[]>): Parameters[] {
  let combos: Parameters[] = [{}];
  for (const [key, values] of Object.entries(grid)) {
    const next: Parameters[] = [];
    for (const c of combos) for (const v of values) next.push({ ...c, [key]: v });
    combos = next;
  }
  return combos;
}

// ---------- export / import ----------

export type ExportFormat = "json" | "csv" | "md";

function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/**
 * One entry point per use case (UC-01 to UC-07). Holds no business rules: it loads the graph,
 * lets ExperimentNode / ExperimentGraph apply the rules, saves, and rewrites the JSON files.
 */
export class ExperimentService {
  private readonly searchEngine = new GraphSearchEngine();


  /** Resolve an experiment the user owns; returns its project id and the loaded project graph. */
  private async ownedExperiment(userId: string, experimentId: string) {
    const row = await prisma.experiment.findUnique({
      where: { id: experimentId },
      select: { id: true, projectId: true, project: { select: { ownerId: true } } },
    });
    if (!row || row.project.ownerId !== userId) throw notFound("Experiment");
    const graph = await graphStore.loadGraph(row.projectId);
    return { projectId: row.projectId, graph, node: graph.get(row.id) };
  }

  async listExperiments(userId: string, projectId: string): Promise<ExperimentJSON[]> {
    await projectService.getOwnedProject(userId, projectId);
    const graph = await graphStore.loadGraph(projectId);
    return sortedNodes(graph).map((n) => graphStore.toExperimentJSON(n, graph, projectId));
  }

  async getExperiment(userId: string, id: string): Promise<ExperimentJSON> {
    const { projectId, graph, node } = await this.ownedExperiment(userId, id);
    return graphStore.toExperimentJSON(node, graph, projectId);
  }

  async createExperiment(userId: string, projectId: string, input: CreateInput): Promise<ExperimentJSON> {
    await projectService.getOwnedProject(userId, projectId);
    const id = await prisma.$transaction(async (tx) => {
      const graph = await graphStore.loadGraph(projectId, tx);
      const parentIds = [...new Set(input.parentIds ?? [])];
      for (const p of parentIds) graph.get(p); // 404 if a parent is not in this project
      const seq = await graphStore.reserveSeq(tx, projectId);
      const node = new ExperimentNode({
        id: newId(),
        code: formatCode(seq),
        title: input.title,
        status: "PLANNED",
        algorithm: input.algorithm,
        version: input.version,
        seed: input.seed ?? null,
        assignee: input.assignee,
        notes: input.notes,
        parameters: input.parameters,
        parentIds,
      });
      graph.addNode(node);
      await graphStore.insertNode(tx, projectId, node, seq);
      await graphStore.insertEdges(tx, node.id, node.parentIds);
      return node.id;
    });
    await graphStore.mirrorProject(projectId);
    return this.getExperiment(userId, id);
  }

  async patchExperiment(userId: string, id: string, patch: NodePatch): Promise<ExperimentJSON> {
    const { projectId, node } = await this.ownedExperiment(userId, id);
    node.updateFields(patch);
    await graphStore.updateNode(prisma, node);
    await graphStore.mirrorProject(projectId);
    return this.getExperiment(userId, id);
  }

  async transitionExperiment(
    userId: string,
    id: string,
    to: NodeStatus,
  ): Promise<{ experiment: ExperimentJSON; notice?: TransitionNotice }> {
    const { projectId, node } = await this.ownedExperiment(userId, id);
    const result = node.transitionTo(to);
    await graphStore.updateNode(prisma, node);
    await graphStore.mirrorProject(projectId);
    const experiment = await this.getExperiment(userId, id);
    return result.notice ? { experiment, notice: result.notice } : { experiment };
  }

  async branchExperiment(userId: string, id: string, input: BranchInput): Promise<ExperimentJSON> {
    const { projectId } = await this.ownedExperiment(userId, id);
    const childId = await prisma.$transaction(async (tx) => {
      const graph = await graphStore.loadGraph(projectId, tx);
      const parent = graph.get(id);
      const seq = await graphStore.reserveSeq(tx, projectId);
      const child = graph.addNode(parent.branchChild({ id: newId(), code: formatCode(seq), ...input }));
      await graphStore.insertNode(tx, projectId, child, seq);
      await graphStore.insertEdges(tx, child.id, child.parentIds);
      return child.id;
    });
    await graphStore.mirrorProject(projectId);
    return this.getExperiment(userId, childId);
  }

  /** Branch one PLANNED child per (cartesian product of grid values) x seeds. */
  async gridExperiments(userId: string, id: string, input: GridInput): Promise<ExperimentJSON[]> {
    const keys = Object.keys(input.grid);
    if (keys.length === 0 || keys.some((k) => input.grid[k].length === 0)) {
      throw new DomainValidationError("grid must have at least one parameter with at least one value");
    }
    const seeds: (number | undefined)[] = input.seeds?.length ? [...new Set(input.seeds)] : [undefined];
    const combos = cartesian(input.grid);
    const total = combos.length * seeds.length;
    if (total > config.maxGridSize) {
      throw unprocessable(`Grid would create ${total} experiments (max ${config.maxGridSize})`, "GRID_TOO_LARGE");
    }

    const { projectId } = await this.ownedExperiment(userId, id);
    const ids = await prisma.$transaction(async (tx) => {
      const graph = await graphStore.loadGraph(projectId, tx);
      const parent = graph.get(id);
      let seq = await graphStore.reserveSeq(tx, projectId, total);
      const created: string[] = [];
      for (const params of combos) {
        for (const seed of seeds) {
          const label = Object.entries(params).map(([k, v]) => `${k}=${v}`).join(", ");
          const title = `${parent.title} · ${label}${seed !== undefined ? ` · seed ${seed}` : ""}`;
          const child = graph.addNode(
            parent.branchChild({
              id: newId(),
              code: formatCode(seq),
              title,
              parameters: params,
              ...(seed !== undefined ? { seed } : {}),
              ...(input.assignee !== undefined ? { assignee: input.assignee } : {}),
              notes: `Grid search child of ${parent.code}.`,
            }),
          );
          await graphStore.insertNode(tx, projectId, child, seq);
          await graphStore.insertEdges(tx, child.id, child.parentIds);
          created.push(child.id);
          seq += 1;
        }
      }
      return created;
    }, { timeout: 30_000 });
    await graphStore.mirrorProject(projectId);
    const graph = await graphStore.loadGraph(projectId);
    return ids.map((cid) => graphStore.toExperimentJSON(graph.get(cid), graph, projectId));
  }

  /** Add `parentId` as an extra parent of experiment `id` (DAG merge). 409 CYCLE_DETECTED on cycles. */
  async linkExperiment(userId: string, id: string, parentId: string): Promise<ExperimentJSON> {
    const { projectId, graph, node } = await this.ownedExperiment(userId, id);
    const already = node.parentIds.includes(parentId);
    graph.link(parentId, id); // throws NodeNotFoundError (404) / CycleDetectedError (409)
    if (!already) await prisma.experimentEdge.create({ data: { parentId, childId: id } });
    await graphStore.mirrorProject(projectId);
    return this.getExperiment(userId, id);
  }

  async deleteExperiment(userId: string, id: string): Promise<void> {
    const { projectId, graph } = await this.ownedExperiment(userId, id);
    graph.removeNode(id);
    await prisma.experiment.delete({ where: { id } }); // edges cascade
    await graphStore.mirrorProject(projectId);
  }

  async searchExperiments(userId: string, projectId: string, query: SearchQuery) {
    await projectService.getOwnedProject(userId, projectId);
    const graph = await graphStore.loadGraph(projectId);
    return this.searchEngine.search(graph.all(), query).map((h) => ({
      experiment: graphStore.toExperimentJSON(h.node, graph, projectId),
      snippet: h.snippet,
    }));
  }

  async exportProject(userId: string, projectId: string, format: ExportFormat, rootId?: string) {
    const project = await projectService.getOwnedProject(userId, projectId);
    const graph = await graphStore.loadGraph(projectId);
    let nodes: ExperimentNode[];
    if (rootId) {
      const root = graph.get(rootId);
      const ids = new Set([root.id, ...graph.descendants(root.id).map((n) => n.id)]);
      nodes = sortedNodes(graph).filter((n) => ids.has(n.id));
    } else {
      nodes = sortedNodes(graph);
    }
    const base = rootId ? `${project.slug}-${graph.get(rootId).code}` : project.slug;

    if (format === "json") {
      const body = {
        project: { id: project.id, slug: project.slug, name: project.name },
        root: rootId ?? null,
        exportedAt: new Date().toISOString(),
        experiments: nodes.map((n) => graphStore.toExperimentJSON(n, graph, projectId)),
      };
      return { filename: `${base}.json`, contentType: "application/json; charset=utf-8", body: JSON.stringify(body, null, 2) };
    }

    if (format === "md") {
      const body = nodes.map((n) => graphStore.repository.serialize(n)).join("\n");
      return { filename: `${base}.md`, contentType: "text/markdown; charset=utf-8", body };
    }

    const paramKeys = [...new Set(nodes.flatMap((n) => Object.keys(n.parameters)))].sort();
    const metricKeys = [...new Set(nodes.flatMap((n) => Object.keys(n.metrics)))].sort();
    const header = [
      "id", "code", "title", "status", "algorithm", "version", "seed", "assignee", "progress", "interim",
      "createdAt", "executedAt", "completedAt", "parents",
      ...paramKeys.map((k) => `param:${k}`),
      ...metricKeys.map((k) => `metric:${k}`),
    ];
    const lines = [header.map(csvCell).join(",")];
    for (const n of nodes) {
      const parents = n.parentIds.map((p) => graph.find(p)?.code ?? p).join(" ");
      lines.push(
        [
          n.id, n.code, n.title, n.status, n.algorithm, n.version, n.seed, n.assignee, n.progress, n.interim,
          n.createdAt.toISOString(), n.executedAt?.toISOString(), n.completedAt?.toISOString(), parents,
          ...paramKeys.map((k) => n.parameters[k]),
          ...metricKeys.map((k) => n.metrics[k]),
        ].map(csvCell).join(","),
      );
    }
    return { filename: `${base}.csv`, contentType: "text/csv; charset=utf-8", body: lines.join("\n") + "\n" };
  }

  /**
   * Import `.md` experiment files. Each imported experiment gets a fresh id and the next free code;
   * parent references are remapped within the batch, kept if they point at an existing experiment of
   * this project, and dropped otherwise.
   */
  async importMarkdown(userId: string, projectId: string, files: { name: string; text: string }[]) {
    await projectService.getOwnedProject(userId, projectId);
    const parsed = files.map((f) => {
      try {
        return graphStore.repository.parse(f.text);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        throw new DomainValidationError(`${f.name}: ${msg}`);
      }
    });
    if (parsed.length === 0) return 0;

    await prisma.$transaction(async (tx) => {
      const graph = await graphStore.loadGraph(projectId, tx);
      let seq = await graphStore.reserveSeq(tx, projectId, parsed.length);
      const idMap = new Map<string, string>();
      const fresh: { node: ExperimentNode; seq: number; declaredParents: string[] }[] = [];
      for (const n of parsed) {
        const oldId = n.id;
        const declaredParents = n.parentIds;
        n.id = newId();
        n.code = formatCode(seq);
        n.parentIds = [];
        n.childIds = [];
        if (oldId) idMap.set(oldId, n.id);
        graph.addNode(n);
        fresh.push({ node: n, seq, declaredParents });
        seq += 1;
      }
      for (const { node, declaredParents } of fresh) {
        for (const p of declaredParents) {
          const target = idMap.get(p) ?? (graph.has(p) ? p : undefined);
          if (target && target !== node.id) graph.link(target, node.id);
        }
      }
      for (const { node, seq: s } of fresh) await graphStore.insertNode(tx, projectId, node, s);
      for (const { node } of fresh) await graphStore.insertEdges(tx, node.id, node.parentIds);
    }, { timeout: 30_000 });
    await graphStore.mirrorProject(projectId);
    return parsed.length;
  }
}

export const experimentService = new ExperimentService();
