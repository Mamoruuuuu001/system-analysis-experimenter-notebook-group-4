import type { Experiment, Prisma, PrismaClient } from "@prisma/client";
import {
  ExperimentGraph,
  ExperimentNode,
  NodeStorageRepository,
  ParameterDiff,
  type Metrics,
  type Parameters,
  type ResultTable,
  type TextAttachment,
} from "../domain";
import { config } from "../config";
import { prisma } from "../lib/prisma";

type Db = PrismaClient | Prisma.TransactionClient;


/**
 * MySQL's JSON type re-orders object keys, so key/value maps are stored as ordered
 * `[key, value][]` entry arrays and converted back here (plain objects are accepted too).
 */
function fromEntries<T>(v: unknown): Record<string, T> {
  if (Array.isArray(v)) return Object.fromEntries(v as [string, T][]);
  return (v && typeof v === "object" ? v : {}) as Record<string, T>;
}
const toEntries = (o: Record<string, unknown>) => Object.entries(o) as Prisma.InputJsonValue;

export { fromEntries };

export interface ExperimentJSON {
  id: string;
  code: string;
  projectId: string;
  title: string;
  status: ExperimentNode["status"];
  algorithm: string;
  version: string;
  seed: number | null;
  assignee: string;
  progress: number | null;
  createdAt: string;
  executedAt: string | null;
  completedAt: string | null;
  notes: string;
  parameters: Parameters;
  parameterSources: ReturnType<typeof ParameterDiff.compare>;
  metrics: Metrics;
  interim: boolean;
  tables: ResultTable[];
  attachments: TextAttachment[];
  parentIds: string[];
  childIds: string[];
}

/**
 * Moves experiments between MySQL (the main store) and the domain objects, and keeps the
 * JSON/Markdown file copy of each project in step through NodeStorageRepository.
 */
export class GraphStore {
  constructor(readonly repository: NodeStorageRepository) {}


  rowToNode(row: Experiment, parentIds: string[]): ExperimentNode {
    return new ExperimentNode({
      id: row.id,
      code: row.code,
      title: row.title,
      status: row.status,
      algorithm: row.algorithm,
      version: row.version,
      seed: row.seed,
      assignee: row.assignee,
      createdAt: row.createdAt,
      executedAt: row.executedAt,
      completedAt: row.completedAt,
      progress: row.progress,
      notes: row.notes,
      parameters: fromEntries(row.parameters) as Parameters,
      metrics: fromEntries(row.metrics) as Metrics,
      interim: row.interim,
      tables: (row.tables ?? []) as unknown as ResultTable[],
      attachments: (row.attachments ?? []) as unknown as TextAttachment[],
      parentIds,
    });
  }

  /** Scalar/JSON columns of a node (no edges, no ids). */
  nodeData(node: ExperimentNode) {
    return {
      code: node.code,
      title: node.title,
      status: node.status,
      algorithm: node.algorithm,
      version: node.version,
      seed: node.seed,
      assignee: node.assignee,
      progress: node.progress,
      notes: node.notes,
      parameters: toEntries(node.parameters),
      metrics: toEntries(node.metrics),
      interim: node.interim,
      tables: node.tables as unknown as Prisma.InputJsonValue,
      attachments: node.attachments as unknown as Prisma.InputJsonValue,
      createdAt: node.createdAt,
      executedAt: node.executedAt,
      completedAt: node.completedAt,
    };
  }

  async insertNode(db: Db, projectId: string, node: ExperimentNode, seq: number): Promise<void> {
    await db.experiment.create({ data: { id: node.id, projectId, seq, ...this.nodeData(node) } });
  }

  async insertEdges(db: Db, childId: string, parentIds: string[]): Promise<void> {
    for (const parentId of parentIds) {
      await db.experimentEdge.create({ data: { parentId, childId } });
    }
  }

  async updateNode(db: Db, node: ExperimentNode): Promise<void> {
    const { code: _code, createdAt: _createdAt, ...data } = this.nodeData(node);
    await db.experiment.update({ where: { id: node.id }, data });
  }

  /** Load all experiments + edges of a project into a domain graph (parents in edge-creation order). */
  async loadGraph(projectId: string, db: Db = prisma): Promise<ExperimentGraph> {
    const [rows, edges] = await Promise.all([
      db.experiment.findMany({ where: { projectId }, orderBy: { seq: "asc" } }),
      db.experimentEdge.findMany({ where: { child: { projectId } }, orderBy: { id: "asc" } }),
    ]);
    const parents = new Map<string, string[]>();
    for (const e of edges) {
      const list = parents.get(e.childId) ?? [];
      list.push(e.parentId);
      parents.set(e.childId, list);
    }
    return new ExperimentGraph(rows.map((r) => this.rowToNode(r, parents.get(r.id) ?? [])));
  }

  /** Reserve `count` consecutive per-project sequence numbers; returns the first. */
  async reserveSeq(db: Db, projectId: string, count = 1): Promise<number> {
    const p = await db.project.update({
      where: { id: projectId },
      data: { nextSeq: { increment: count } },
      select: { nextSeq: true },
    });
    return p.nextSeq - count;
  }

  seqOf(code: string): number {
    const m = /(\d+)$/.exec(code);
    return m ? Number(m[1]) : 0;
  }

  toExperimentJSON(node: ExperimentNode, graph: ExperimentGraph, projectId: string): ExperimentJSON {
    const parent = node.parentIds[0] ? graph.find(node.parentIds[0]) : undefined;
    return {
      id: node.id,
      code: node.code,
      projectId,
      title: node.title,
      status: node.status,
      algorithm: node.algorithm,
      version: node.version,
      seed: node.seed,
      assignee: node.assignee,
      progress: node.progress,
      createdAt: node.createdAt.toISOString(),
      executedAt: node.executedAt?.toISOString() ?? null,
      completedAt: node.completedAt?.toISOString() ?? null,
      notes: node.notes,
      parameters: node.parameters,
      parameterSources: ParameterDiff.compare(node.parameters, parent?.parameters ?? null),
      metrics: node.metrics,
      interim: node.interim,
      tables: node.tables,
      attachments: node.attachments,
      parentIds: [...node.parentIds],
      childIds: [...node.childIds],
    };
  }

  /**
   * Rewrite the Markdown mirror of a project from the DB (source of truth).
   * Rewriting the whole folder keeps neighbours' parentIds/childIds in sync after link/delete.
   * Mirror failures are logged, never surfaced to the API client.
   */
  async mirrorProject(projectId: string): Promise<void> {
    try {
      const project = await prisma.project.findUnique({ where: { id: projectId }, select: { slug: true } });
      if (!project) return;
      const graph = await this.loadGraph(projectId);
      await this.repository.sync(project.slug, graph.all());
    } catch (err) {
      console.error(`[mirror] failed for project ${projectId}:`, err);
    }
  }
}

export const graphStore = new GraphStore(new NodeStorageRepository(config.storageDir));
