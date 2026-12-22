import type { Project } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { config } from "../config";
import { NODE_STATUSES, type NodeStatus } from "../domain";
import { badRequest, notFound } from "../lib/httpErrors";
import { prisma } from "../lib/prisma";
import { fromEntries, graphStore } from "./graphStore";

export const BEST_METRIC = "accuracy";

export interface ProjectSummary {
  id: string;
  slug: string;
  name: string;
  description: string;
  color: string;
  dueDate: string | null;
  coverUrl: string | null;
  createdAt: string;
  counts: Record<"total" | NodeStatus, number>;
  best: { metric: string; value: number; experimentId: string; code: string; title: string } | null;
}

type ExpLite = { id: string; code: string; title: string; status: NodeStatus; metrics: unknown };

const liteSelect = { id: true, code: true, title: true, status: true, metrics: true, projectId: true } as const;

export function slugify(name: string): string {
  const s = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return s || "project";
}

export interface ProjectInput {
  name?: string;
  description?: string | null;
  dueDate?: Date | null;
  color?: string | null;
}

/* ---------- cover images ---------- */

export const coversDir = () => path.join(config.storageDir, "uploads", "covers");

/** Detect the image type from its first bytes; the client's MIME type is not trusted. */
function imageExt(buf: Buffer): string | null {
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf.length >= 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "webp";
  if (buf.length >= 6 && /^GIF8[79]a$/.test(buf.toString("ascii", 0, 6))) return "gif";
  return null;
}

async function removeCoverFile(name: string | null | undefined) {
  if (!name) return;
  await rm(path.join(coversDir(), path.basename(name)), { force: true }).catch(() => undefined);
}

/** Projects of the shared workspace: one folder per project (R3). */
export class ProjectService {
  summarize(p: Project, exps: ExpLite[]): ProjectSummary {
    const counts = { total: exps.length } as ProjectSummary["counts"];
    for (const s of NODE_STATUSES) counts[s] = 0;
    let best: ProjectSummary["best"] = null;
    for (const e of exps) {
      counts[e.status] += 1;
      const v = fromEntries<unknown>(e.metrics)[BEST_METRIC];
      if (e.status === "COMPLETED" && typeof v === "number" && (!best || v > best.value)) {
        best = { metric: BEST_METRIC, value: v, experimentId: e.id, code: e.code, title: e.title };
      }
    }
    return {
      id: p.id,
      slug: p.slug,
      name: p.name,
      description: p.description,
      color: p.color,
      dueDate: p.dueDate?.toISOString() ?? null,
      coverUrl: p.coverImage ? `/api/uploads/covers/${p.coverImage}` : null,
      createdAt: p.createdAt.toISOString(),
      counts,
      best,
    };
  }

  async uniqueSlug(name: string): Promise<string> {
    const base = slugify(name);
    let slug = base;
    for (let i = 2; await prisma.project.findUnique({ where: { slug } }); i++) slug = `${base}-${i}`;
    return slug;
  }

  /** Throws 404 unless the project exists and is owned by the user. */
  async getOwnedProject(userId: string, projectId: string): Promise<Project> {
    const p = await prisma.project.findUnique({ where: { id: projectId } });
    if (!p || p.ownerId !== userId) throw notFound("Project");
    return p;
  }

  async listProjects(userId: string): Promise<ProjectSummary[]> {
    const projects = await prisma.project.findMany({ where: { ownerId: userId }, orderBy: { createdAt: "asc" } });
    const exps = await prisma.experiment.findMany({
      where: { projectId: { in: projects.map((p) => p.id) } },
      select: liteSelect,
    });
    return projects.map((p) => this.summarize(p, exps.filter((e) => e.projectId === p.id)));
  }

  async getProjectSummary(userId: string, projectId: string): Promise<ProjectSummary> {
    const p = await this.getOwnedProject(userId, projectId);
    const exps = await prisma.experiment.findMany({ where: { projectId }, select: liteSelect });
    return this.summarize(p, exps);
  }

  async createProject(userId: string, input: ProjectInput & { name: string }): Promise<ProjectSummary> {
    const p = await prisma.project.create({
      data: {
        ownerId: userId,
        name: input.name.trim(),
        slug: await this.uniqueSlug(input.name),
        description: input.description ?? "",
        dueDate: input.dueDate ?? null,
        ...(input.color ? { color: input.color } : {}),
      },
    });
    return this.summarize(p, []);
  }

  /** Slug is immutable after creation (it names the Markdown mirror folder). */
  async updateProject(userId: string, projectId: string, input: ProjectInput): Promise<ProjectSummary> {
    await this.getOwnedProject(userId, projectId);
    await prisma.project.update({
      where: { id: projectId },
      data: {
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.description !== undefined ? { description: input.description ?? "" } : {}),
        ...(input.dueDate !== undefined ? { dueDate: input.dueDate } : {}),
        ...(input.color ? { color: input.color } : {}),
      },
    });
    return this.getProjectSummary(userId, projectId);
  }

  async deleteProject(userId: string, projectId: string): Promise<void> {
    const p = await this.getOwnedProject(userId, projectId);
    await prisma.project.delete({ where: { id: projectId } });
    await removeCoverFile(p.coverImage);
    await graphStore.repository.deleteProject(p.slug).catch((err) => console.error("[mirror] delete project failed:", err));
  }

  async setCover(userId: string, projectId: string, buf: Buffer): Promise<ProjectSummary> {
    const p = await this.getOwnedProject(userId, projectId);
    const ext = imageExt(buf);
    if (!ext) throw badRequest("Cover must be a PNG, JPEG, WebP or GIF image", "INVALID_IMAGE");
    await mkdir(coversDir(), { recursive: true });
    const name = `${projectId}-${randomUUID().slice(0, 8)}.${ext}`;
    await writeFile(path.join(coversDir(), name), buf);
    await prisma.project.update({ where: { id: projectId }, data: { coverImage: name } });
    await removeCoverFile(p.coverImage);
    return this.getProjectSummary(userId, projectId);
  }

  async removeCover(userId: string, projectId: string): Promise<ProjectSummary> {
    const p = await this.getOwnedProject(userId, projectId);
    await prisma.project.update({ where: { id: projectId }, data: { coverImage: null } });
    await removeCoverFile(p.coverImage);
    return this.getProjectSummary(userId, projectId);
  }
}

export const projectService = new ProjectService();
