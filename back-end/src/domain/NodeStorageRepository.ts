import { promises as fs } from "node:fs";
import path from "node:path";
import * as yaml from "js-yaml";
import { ExperimentGraph } from "./ExperimentGraph";
import { ExperimentNode } from "./ExperimentNode";
import { DomainValidationError } from "./errors";
import { isNodeStatus, type ResultTable, type TextAttachment } from "./types";

/** Line separating the user's notes from the generated attachment/table sections in the body. */
export const GENERATED_MARKER = "<!-- experiment-notebook:generated (attachments & tables, mirrored from frontmatter) -->";

const SAFE_SEGMENT = /^[a-z0-9][a-z0-9._-]*$/i;

function assertSafeSegment(s: string, what: string): void {
  if (!SAFE_SEGMENT.test(s) || s.includes("..")) throw new DomainValidationError(`Unsafe ${what}: ${s}`);
}

function escapeCell(s: string): string {
  return String(s).replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

function renderTable(t: ResultTable): string {
  const cols = t.columns.length ? t.columns : (t.rows[0] ?? []).map((_, i) => `col${i + 1}`);
  const lines = [
    `### ${t.title}`,
    "",
    `| ${cols.map(escapeCell).join(" | ")} |`,
    `| ${cols.map(() => "---").join(" | ")} |`,
    ...t.rows.map((r) => `| ${cols.map((_, i) => escapeCell(r[i] ?? "")).join(" | ")} |`),
  ];
  return lines.join("\n");
}

function toDate(v: unknown): Date | null {
  if (v === null || v === undefined || v === "") return null;
  const d = v instanceof Date ? v : new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d;
}

function strArr(v: unknown): string[] {
  return Array.isArray(v) ? v.map(String) : [];
}

/**
 * File mirror of a project: storage/projects/<slug>/<code>.md and <code>.json
 * - .md: frontmatter (YAML via js-yaml) holds every field except notes; the body holds notes,
 *   then attachments as `## <title>` sections, then tables as Markdown tables.
 * - .json: the same experiment as one JSON object, notes included.
 */
export class NodeStorageRepository {
  constructor(private readonly rootDir: string) {}

  projectDir(projectSlug: string): string {
    assertSafeSegment(projectSlug, "project slug");
    return path.join(this.rootDir, "projects", projectSlug);
  }

  filePath(projectSlug: string, code: string): string {
    assertSafeSegment(code, "experiment code");
    return path.join(this.projectDir(projectSlug), `${code}.md`);
  }

  jsonPath(projectSlug: string, code: string): string {
    assertSafeSegment(code, "experiment code");
    return path.join(this.projectDir(projectSlug), `${code}.json`);
  }

  /** Every field of the node, as stored in the frontmatter (no notes). */
  private record(node: ExperimentNode) {
    return {
      id: node.id,
      code: node.code,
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
      interim: node.interim,
      parameters: node.parameters,
      metrics: node.metrics,
      parentIds: node.parentIds,
      childIds: node.childIds,
      attachments: node.attachments,
      tables: node.tables,
    };
  }

  /** The experiment as pretty-printed JSON: every field, notes included. */
  serializeJson(node: ExperimentNode): string {
    const { attachments, tables, ...rest } = this.record(node);
    return JSON.stringify({ ...rest, notes: node.notes, attachments, tables }, null, 2) + "\n";
  }

  /** Read a file written by serializeJson back into a node. */
  parseJson(text: string): ExperimentNode {
    let data: unknown;
    try {
      data = JSON.parse(text.replace(/^\uFEFF/, ""));
    } catch {
      throw new DomainValidationError("File is not valid JSON");
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new DomainValidationError("JSON must be an object");
    const { notes, ...front } = data as Record<string, unknown>;
    // reuse the frontmatter rules so both formats are read the same way
    return this.parse(`---\n${yaml.dump(front, { lineWidth: -1, noRefs: true })}---\n${typeof notes === "string" ? notes : ""}\n`);
  }

  serialize(node: ExperimentNode): string {
    const front = this.record(node);
    const fm = yaml.dump(front, { lineWidth: -1, noRefs: true, sortKeys: false });
    const parts: string[] = [`---\n${fm}---`, "", node.notes.trim(), ""];
    if (node.attachments.length || node.tables.length) {
      parts.push(GENERATED_MARKER, "");
      for (const a of node.attachments) parts.push(`## ${a.title}`, "", a.content.trim(), "");
      if (node.tables.length) {
        parts.push("## Tables", "");
        for (const t of node.tables) parts.push(renderTable(t), "");
      }
    }
    return parts.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
  }

  parse(text: string): ExperimentNode {
    const m = /^﻿?---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
    if (!m) throw new DomainValidationError("Markdown file has no YAML frontmatter");
    const loaded = yaml.load(m[1]);
    if (!loaded || typeof loaded !== "object" || Array.isArray(loaded)) {
      throw new DomainValidationError("Frontmatter must be a YAML mapping");
    }
    const fm = loaded as Record<string, unknown>;
    const body = m[2] ?? "";
    const markerIdx = body.indexOf(GENERATED_MARKER);
    const notes = (markerIdx >= 0 ? body.slice(0, markerIdx) : body).trim();

    if (typeof fm.title !== "string" || !fm.title.trim()) throw new DomainValidationError("Frontmatter is missing a title");
    const status = isNodeStatus(fm.status) ? fm.status : "PLANNED";
    const seed = fm.seed === null || fm.seed === undefined || fm.seed === "" ? null : Number(fm.seed);
    const progress = fm.progress === null || fm.progress === undefined || fm.progress === "" ? null : Number(fm.progress);

    return new ExperimentNode({
      id: fm.id ? String(fm.id) : "",
      code: fm.code ? String(fm.code) : "",
      title: fm.title,
      status,
      algorithm: fm.algorithm == null ? "" : String(fm.algorithm),
      version: fm.version == null ? "" : String(fm.version),
      seed: seed !== null && Number.isFinite(seed) ? seed : null,
      assignee: fm.assignee == null ? "" : String(fm.assignee),
      progress: progress !== null && Number.isFinite(progress) ? progress : null,
      createdAt: toDate(fm.createdAt) ?? new Date(),
      executedAt: toDate(fm.executedAt),
      completedAt: toDate(fm.completedAt),
      interim: fm.interim === true,
      notes,
      parameters: (fm.parameters && typeof fm.parameters === "object" ? fm.parameters : {}) as ExperimentNode["parameters"],
      metrics: Object.fromEntries(
        Object.entries((fm.metrics && typeof fm.metrics === "object" ? fm.metrics : {}) as Record<string, unknown>)
          .map(([k, v]) => [k, Number(v)] as const)
          .filter(([, v]) => Number.isFinite(v)),
      ),
      attachments: (Array.isArray(fm.attachments) ? fm.attachments : []) as TextAttachment[],
      tables: (Array.isArray(fm.tables) ? fm.tables : []) as ResultTable[],
      parentIds: strArr(fm.parentIds),
      childIds: strArr(fm.childIds),
    });
  }

  async save(projectSlug: string, node: ExperimentNode): Promise<string> {
    const file = this.filePath(projectSlug, node.code);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, this.serialize(node), "utf8");
    await fs.writeFile(this.jsonPath(projectSlug, node.code), this.serializeJson(node), "utf8");
    return file;
  }

  async saveAll(projectSlug: string, nodes: Iterable<ExperimentNode>): Promise<void> {
    for (const n of nodes) await this.save(projectSlug, n);
  }

  async delete(projectSlug: string, code: string): Promise<void> {
    await fs.rm(this.filePath(projectSlug, code), { force: true });
    await fs.rm(this.jsonPath(projectSlug, code), { force: true });
  }

  async deleteProject(projectSlug: string): Promise<void> {
    await fs.rm(this.projectDir(projectSlug), { recursive: true, force: true });
  }

  /** Make the folder contain exactly `nodes` (writes all, removes stale .md and .json files). */
  async sync(projectSlug: string, nodes: ExperimentNode[]): Promise<void> {
    const dir = this.projectDir(projectSlug);
    await fs.mkdir(dir, { recursive: true });
    const keep = new Set(nodes.flatMap((n) => [`${n.code}.md`, `${n.code}.json`]));
    for (const f of await fs.readdir(dir)) {
      if ((f.endsWith(".md") || f.endsWith(".json")) && !keep.has(f)) await fs.rm(path.join(dir, f), { force: true });
    }
    await this.saveAll(projectSlug, nodes);
  }

  /** Parse every .md file of a project back into nodes and rebuild edges from parentIds. */
  async load(projectSlug: string): Promise<ExperimentGraph> {
    const dir = this.projectDir(projectSlug);
    let files: string[];
    try {
      files = (await fs.readdir(dir)).filter((f) => f.endsWith(".md")).sort();
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return new ExperimentGraph();
      throw e;
    }
    const nodes: ExperimentNode[] = [];
    for (const f of files) nodes.push(this.parse(await fs.readFile(path.join(dir, f), "utf8")));
    return new ExperimentGraph(nodes);
  }
}
