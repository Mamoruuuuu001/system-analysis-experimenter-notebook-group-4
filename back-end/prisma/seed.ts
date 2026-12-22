/**
 * Re-runnable seed: wipes all data (and the Markdown mirror), then inserts the shared-workspace
 * user and one project, "Cat and Dog Classification" (6 experiments covering every status).
 */
import { rm } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { ExperimentGraph, ExperimentNode, formatCode, newId, type Metrics, type NodeStatus, type Parameters, type ResultTable, type TextAttachment } from "../src/domain";
import { config } from "../src/config";
import { prisma } from "../src/lib/prisma";
import { graphStore } from "../src/services/graphStore";

const A = "Researcher A";

export interface ExpSeed {
  title: string;
  parent?: number; // 1-based index into the project's list
  status: NodeStatus;
  assignee?: string;
  params?: Parameters; // overrides on top of the parent's (or project base) params
  metrics?: Metrics;
  interim?: boolean;
  progress?: number;
  notes?: string;
  tables?: ResultTable[];
  attachments?: TextAttachment[];
  algorithm?: string;
  version?: string;
}

export interface ProjectSeed {
  name: string;
  description: string;
  color: string;
  dueDate: string;
  createdAt: string;
  algorithm: string;
  version: string;
  seed: number;
  baseParams: Parameters;
  firstDate: string; // createdAt of first experiment; following ones are spaced by `stepHours`
  stepHours: number;
  experiments: ExpSeed[];
}

export const m = (accuracy: number, f1: number, auc: number, loss: number): Metrics => ({ accuracy, f1, auc, loss });

const DAY = 86_400_000;
const iso = (d: Date) => d.toISOString();
const ymd = (d: Date) => d.toISOString().slice(0, 10);

const perClass: ResultTable = {
  id: "tbl-per-class",
  title: "Per-class results (validation set, 5,000 images)",
  columns: ["Class", "Precision", "Recall", "F1", "Images"],
  rows: [
    ["Cat", "0.95", "0.93", "0.94", "2,500"],
    ["Dog", "0.93", "0.95", "0.94", "2,500"],
  ],
};

const confusion: ResultTable = {
  id: "tbl-confusion",
  title: "Confusion matrix",
  columns: ["Actual \\ Predicted", "Cat", "Dog"],
  rows: [
    ["Cat", "2,325", "175"],
    ["Dog", "125", "2,375"],
  ],
};

/** The one seed project: a small cat-vs-dog image classifier that shows every feature. Dates are relative to `now`. */
export function catAndDogProject(now: Date = new Date()): ProjectSeed {
  return {
    name: "Cat and Dog Classification",
    description: "Tell cats from dogs in photos: a small CNN first, then transfer learning.",
    color: "#0b5cad",
    dueDate: ymd(new Date(now.getTime() + 14 * DAY)),
    createdAt: iso(new Date(now.getTime() - 8 * DAY)),
    algorithm: "Simple CNN (3 conv layers)",
    version: "PyTorch 2.4",
    seed: 42,
    baseParams: { learning_rate: 0.001, batch_size: 32, epochs: 20, optimizer: "Adam", image_size: 128 },
    firstDate: iso(new Date(now.getTime() - 6 * DAY)),
    stepHours: 20,
    experiments: [
      {
        title: "Baseline CNN",
        status: "COMPLETED",
        metrics: m(0.78, 0.77, 0.85, 0.47),
        notes:
          "Dataset: 25,000 labelled photos (12,500 cats, 12,500 dogs), split 20,000 train / 5,000 validation.\n" +
          "Model: 3 conv layers + 2 dense layers, trained from scratch, no augmentation.\n" +
          "Result: 78% accuracy. Training accuracy reached 97%, so the model overfits.",
        attachments: [
          { id: "att-log", title: "Training log", content: "epoch  1  loss 0.684  val_acc 0.58\nepoch  5  loss 0.512  val_acc 0.72\nepoch 10  loss 0.401  val_acc 0.77\nepoch 20  loss 0.470  val_acc 0.78  (val loss rising: overfitting)" },
        ],
      },
      {
        title: "Data augmentation",
        parent: 1,
        status: "COMPLETED",
        params: { augmentation: "flip + rotate 15° + zoom" },
        metrics: m(0.84, 0.84, 0.91, 0.36),
        notes: "Random horizontal flip, rotation up to 15° and zoom up to 10%.\nLess overfitting: +6 points over the baseline.",
      },
      {
        title: "Transfer learning ResNet-18",
        parent: 2,
        status: "COMPLETED",
        algorithm: "ResNet-18 (ImageNet weights)",
        params: { image_size: 224, epochs: 10, frozen_layers: "all but last" },
        metrics: m(0.94, 0.94, 0.98, 0.16),
        tables: [perClass, confusion],
        notes: "Pretrained ResNet-18, only the last layer trained. Same augmentation as exp-002.\nBest so far: 94% after 10 epochs, much faster than training from scratch.",
      },
      {
        title: "Fine-tune all layers",
        parent: 3,
        status: "IN_PROGRESS",
        params: { learning_rate: 0.0001, frozen_layers: "none" },
        metrics: m(0.95, 0.95, 0.98, 0.14),
        interim: true,
        progress: 60,
        notes: "Unfreeze every layer with a 10x smaller learning rate.\nEpoch 6 of 10: validation accuracy 95% so far.",
      },
      {
        title: "Higher learning rate",
        parent: 3,
        status: "ABANDONED",
        params: { learning_rate: 0.01 },
        notes: "Tried lr 0.01 to train faster.\nLoss became NaN at epoch 2, stopped the run.",
      },
      {
        title: "MobileNetV2 (smaller model)",
        parent: 3,
        status: "PLANNED",
        algorithm: "MobileNetV2 (ImageNet weights)",
        params: { frozen_layers: "all but last" },
        notes: "Plan: check whether a model small enough for a phone keeps accuracy above 90%.",
      },
    ],
  };
}

const hours = (d: Date, h: number) => new Date(d.getTime() + h * 3_600_000);

async function wipe(): Promise<void> {
  await prisma.experimentEdge.deleteMany();
  await prisma.experiment.deleteMany();
  await prisma.project.deleteMany();
  await prisma.user.deleteMany();
  await rm(path.join(config.storageDir, "projects"), { recursive: true, force: true });
}

export async function seedProject(ownerId: string, p: ProjectSeed): Promise<void> {
  const slug = p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const project = await prisma.project.create({
    data: {
      ownerId,
      slug,
      name: p.name,
      description: p.description,
      color: p.color,
      dueDate: new Date(`${p.dueDate}T00:00:00.000Z`),
      createdAt: new Date(p.createdAt),
      nextSeq: p.experiments.length + 1,
    },
  });

  const graph = new ExperimentGraph();
  const nodes: ExperimentNode[] = [];
  const first = new Date(p.firstDate);

  p.experiments.forEach((e, i) => {
    const createdAt = hours(first, i * p.stepHours);
    const code = formatCode(i + 1);
    const base = e.parent
      ? nodes[e.parent - 1].branchChild({ id: newId(), code, title: e.title, parameters: e.params, createdAt, assignee: e.assignee ?? A })
      : new ExperimentNode({ id: newId(), code, title: e.title, createdAt, algorithm: p.algorithm, version: p.version, seed: p.seed, assignee: e.assignee ?? A, parameters: { ...p.baseParams, ...e.params } });
    if (e.algorithm) base.algorithm = e.algorithm;
    if (e.version) base.version = e.version;
    base.updateFields({ notes: e.notes ?? "", tables: e.tables ?? [], attachments: e.attachments ?? [] });

    // Drive the node through the real state machine so timestamps & guards stay consistent.
    const started = hours(createdAt, 1);
    const steps: NodeStatus[] =
      e.status === "PLANNED" ? [] :
      e.status === "IN_PROGRESS" ? ["IN_PROGRESS"] :
      e.status === "PAUSED" ? ["IN_PROGRESS", "PAUSED"] :
      e.status === "ABANDONED" ? ["IN_PROGRESS", "ABANDONED"] :
      ["IN_PROGRESS", "COMPLETED"];
    for (const to of steps) {
      if (to === "COMPLETED") base.updateFields({ metrics: e.metrics ?? {}, interim: false });
      base.transitionTo(to, to === "IN_PROGRESS" ? started : hours(started, 6));
    }
    if (e.status !== "COMPLETED" && e.metrics) base.updateFields({ metrics: e.metrics, interim: e.interim ?? true });
    if (e.progress !== undefined) base.updateFields({ progress: e.progress });
    if (base.status !== e.status) throw new Error(`seed: ${p.name} ${code} ended in ${base.status}, expected ${e.status}`);

    graph.addNode(base);
    nodes.push(base);
  });

  for (const [i, n] of nodes.entries()) await graphStore.insertNode(prisma, project.id, n, i + 1);
  for (const n of nodes) await graphStore.insertEdges(prisma, n.id, n.parentIds);
  await graphStore.mirrorProject(project.id);

  const counts = nodes.reduce<Record<string, number>>((acc, n) => ((acc[n.status] = (acc[n.status] ?? 0) + 1), acc), {});
  console.log(`  ${p.name.padEnd(14)} ${nodes.length} experiments ${JSON.stringify(counts)}`);
}

async function main(): Promise<void> {
  console.log("Wiping database and Markdown mirror…");
  await wipe();
  const user = await prisma.user.create({
    data: {
      name: "Researcher A",
      email: "researcher.a@notebook.test",
      studentId: "M11415001",
      role: "student",
      passwordHash: "!", // no login; the shared workspace never signs in
      createdAt: new Date("2026-10-15T00:00:00Z"),
    },
  });
  console.log(`Seed user: ${user.email}`);
  await seedProject(user.id, catAndDogProject(new Date()));
  console.log(`Markdown mirror written to ${path.join(config.storageDir, "projects")}`);
}

// Run only when called directly (npm run seed), not when another script imports seedProject.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main()
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
