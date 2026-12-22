/**
 * Re-runnable seed: wipes all data (and the Markdown mirror), then inserts the seed user,
 * the CNN-CIFAR10 project from SPEC.md and four other projects.
 * Test-only credentials: researcher.a@notebook.test / password123
 */
import { rm } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { ExperimentGraph, ExperimentNode, formatCode, newId, type Metrics, type NodeStatus, type Parameters, type ResultTable, type TextAttachment } from "../src/domain";
import { config } from "../src/config";
import { prisma } from "../src/lib/prisma";
import { graphStore } from "../src/services/graphStore";

const A = "Researcher A";
const B = "Researcher B";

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

const CIFAR_CLASSES = ["airplane", "automobile", "bird", "cat", "deer", "dog", "frog", "horse", "ship", "truck"];
const perClass: ResultTable = {
  id: "tbl-per-class",
  title: "Per-class metrics (test set)",
  columns: ["Class", "Precision", "Recall", "F1"],
  rows: [
    [0.91, 0.9], [0.95, 0.94], [0.82, 0.79], [0.74, 0.72], [0.87, 0.88],
    [0.8, 0.81], [0.92, 0.93], [0.91, 0.92], [0.94, 0.95], [0.93, 0.92],
  ].map(([p, r], i) => [CIFAR_CLASSES[i], p.toFixed(2), r.toFixed(2), ((2 * p * r) / (p + r)).toFixed(2)]),
};

const projects: ProjectSeed[] = [
  {
    name: "CNN-CIFAR10",
    description: "CIFAR-10 image classification with ResNet.",
    color: "#4f46e5",
    dueDate: "2026-12-20",
    createdAt: "2026-10-20T08:00:00Z",
    algorithm: "ResNet-18",
    version: "v1.0",
    seed: 42,
    baseParams: { learning_rate: 0.05, batch_size: 32, epochs: 50, optimizer: "SGD" },
    firstDate: "2026-12-01T09:00:00Z",
    stepHours: 15,
    experiments: [
      {
        title: "Baseline", status: "COMPLETED", metrics: m(0.82, 0.8, 0.89, 0.54),
        notes: "Baseline ResNet-18 on CIFAR-10 with plain SGD, no augmentation.\nServes as the reference point for the learning-rate sweep.",
        attachments: [{ id: "att-train-log", title: "Training log", content: "epoch 1  loss 2.104 acc 0.31\nepoch 25 loss 0.712 acc 0.76\nepoch 50 loss 0.540 acc 0.82" }],
      },
      { title: "LR 0.1", parent: 1, status: "COMPLETED", params: { learning_rate: 0.1 }, metrics: m(0.78, 0.76, 0.85, 0.66), notes: "Higher learning rate: loss oscillates after epoch 30." },
      {
        title: "LR 0.01", parent: 1, status: "COMPLETED", params: { learning_rate: 0.01 }, metrics: m(0.88, 0.87, 0.93, 0.37), tables: [perClass],
        notes: "Best learning rate so far. Cat/dog remain the weakest classes; next step: try data augmentation and batch size changes.",
      },
      { title: "LR 0.001", parent: 1, status: "PAUSED", params: { learning_rate: 0.001 }, metrics: { accuracy: 0.71 }, interim: true, progress: 40, notes: "Converging slowly; paused to free the GPU. Interim accuracy at epoch 20." },
      { title: "Batch 64", parent: 3, status: "IN_PROGRESS", assignee: B, params: { batch_size: 64 }, metrics: { accuracy: 0.86 }, interim: true, progress: 64, notes: "Running on GPU-2. Interim accuracy at epoch 32." },
      { title: "Augmentation", parent: 3, status: "PLANNED", assignee: B, params: { augment: "crop+flip" }, notes: "Add random crop (padding 4) and horizontal flip augmentation to the LR 0.01 setup." },
      { title: "Dropout 0.5", parent: 2, status: "ABANDONED", params: { dropout: 0.5 }, notes: "Abandoned: LR 0.1 branch is clearly worse, not worth regularising further." },
      { title: "Batch 16", parent: 3, status: "COMPLETED", assignee: B, params: { batch_size: 16 }, metrics: m(0.85, 0.84, 0.91, 0.44), notes: "Smaller batches: slower and slightly worse than batch 32." },
      { title: "Warmup", parent: 4, status: "COMPLETED", params: { warmup_epochs: 5 }, metrics: m(0.83, 0.81, 0.9, 0.5), notes: "5-epoch linear warmup helps the low learning rate converge." },
      { title: "Cosine LR", parent: 1, status: "PLANNED", assignee: B, params: { scheduler: "cosine" }, notes: "Cosine annealing schedule on top of the baseline." },
    ],
  },
  {
    name: "YOLO-Helm",
    description: "Safety-helmet detection on construction-site footage with YOLOv8.",
    color: "#f59e0b",
    dueDate: "2026-12-12",
    createdAt: "2026-10-21T08:00:00Z",
    algorithm: "YOLOv8n",
    version: "v0.3",
    seed: 7,
    baseParams: { img_size: 640, batch_size: 16, epochs: 100, lr0: 0.01, optimizer: "SGD" },
    firstDate: "2026-11-27T09:00:00Z",
    stepHours: 30,
    experiments: [
      { title: "Baseline YOLOv8n", status: "COMPLETED", metrics: { accuracy: 0.79, map50: 0.81, map50_95: 0.52 }, notes: "Pretrained COCO weights, fine-tuned on the helmet dataset." },
      { title: "Image size 800", parent: 1, status: "COMPLETED", params: { img_size: 800 }, metrics: { accuracy: 0.83, map50: 0.85, map50_95: 0.56 }, notes: "Larger input helps small, distant helmets." },
      { title: "Mosaic off", parent: 1, status: "COMPLETED", assignee: B, params: { mosaic: false }, metrics: { accuracy: 0.76, map50: 0.78, map50_95: 0.49 }, notes: "Disabling mosaic augmentation hurts recall." },
      { title: "YOLOv8s @800", parent: 2, status: "IN_PROGRESS", algorithm: "YOLOv8s", params: { batch_size: 8 }, metrics: { accuracy: 0.84 }, interim: true, progress: 55, notes: "Bigger backbone, interim results at epoch 55." },
      { title: "Night footage fine-tune", parent: 2, status: "IN_PROGRESS", assignee: B, params: { dataset: "helmet+night" }, progress: 20, notes: "Adds 1.2k night frames." },
      { title: "Hard-negative mining", parent: 2, status: "PLANNED", params: { hard_negatives: true }, notes: "Add caps/hoods as hard negatives." },
      { title: "Export INT8 TensorRT", parent: 2, status: "PLANNED", assignee: B, params: { quantization: "int8" }, notes: "Check accuracy drop after INT8 quantization for the edge camera." },
    ],
  },
  {
    name: "BERT-Sentimen",
    description: "Indonesian product-review sentiment classification with IndoBERT.",
    color: "#10b981",
    dueDate: "2027-01-15",
    createdAt: "2026-10-22T08:00:00Z",
    algorithm: "IndoBERT-base",
    version: "v0.1",
    seed: 13,
    baseParams: { learning_rate: 0.00002, batch_size: 32, epochs: 4, max_len: 128 },
    firstDate: "2026-12-02T10:00:00Z",
    stepHours: 26,
    experiments: [
      { title: "Fine-tune baseline", status: "COMPLETED", metrics: { accuracy: 0.87, f1: 0.86, loss: 0.34 }, notes: "Three-class sentiment (neg/neu/pos), SmSA dataset." },
      { title: "Max length 256", parent: 1, status: "COMPLETED", params: { max_len: 256 }, metrics: { accuracy: 0.89, f1: 0.88, loss: 0.31 }, notes: "Longer reviews no longer truncated." },
      { title: "LR 3e-5", parent: 2, status: "PLANNED", params: { learning_rate: 0.00003 }, notes: "Small learning-rate sweep." },
      { title: "Class-weighted loss", parent: 2, status: "PLANNED", assignee: B, params: { class_weights: "balanced" }, notes: "Neutral class is under-represented." },
      { title: "IndoBERT-large", parent: 2, status: "PLANNED", algorithm: "IndoBERT-large", params: { batch_size: 16 }, notes: "Check whether the large model is worth the cost." },
      { title: "Back-translation augmentation", parent: 2, status: "PLANNED", assignee: B, params: { augment: "back-translation" }, notes: "ID→EN→ID back-translation augmentation for minority classes." },
    ],
  },
  {
    name: "GNN-Traffic",
    description: "Traffic-speed forecasting on the road-sensor graph with spatio-temporal GNNs.",
    color: "#ef4444",
    dueDate: "2026-12-05",
    createdAt: "2026-10-23T08:00:00Z",
    algorithm: "STGCN",
    version: "v1.2",
    seed: 2026,
    baseParams: { learning_rate: 0.001, batch_size: 64, epochs: 80, horizon: 12, hidden: 64 },
    firstDate: "2026-11-21T09:00:00Z",
    stepHours: 24,
    experiments: [
      { title: "STGCN baseline", status: "COMPLETED", metrics: { accuracy: 0.81, mae: 3.21, rmse: 5.9 }, notes: "METR-LA, 12-step horizon." },
      { title: "Hidden 128", parent: 1, status: "COMPLETED", params: { hidden: 128 }, metrics: { accuracy: 0.83, mae: 3.05, rmse: 5.71 }, notes: "Wider hidden layer." },
      { title: "Graph WaveNet", parent: 1, status: "COMPLETED", algorithm: "GraphWaveNet", metrics: { accuracy: 0.86, mae: 2.86, rmse: 5.42 }, notes: "Adaptive adjacency matrix." },
      { title: "GWN dropout 0.3", parent: 3, status: "COMPLETED", assignee: B, params: { dropout: 0.3 }, metrics: { accuracy: 0.87, mae: 2.81, rmse: 5.37 }, notes: "Small gain from dropout." },
      { title: "GWN horizon 6", parent: 3, status: "COMPLETED", params: { horizon: 6 }, metrics: { accuracy: 0.9, mae: 2.41, rmse: 4.62 }, notes: "Shorter horizon is easier, as expected." },
      { title: "DCRNN comparison", parent: 1, status: "COMPLETED", algorithm: "DCRNN", metrics: { accuracy: 0.84, mae: 3.0, rmse: 5.65 }, notes: "Diffusion convolution RNN for comparison." },
      { title: "GWN + weather features", parent: 4, status: "COMPLETED", assignee: B, params: { weather: true }, metrics: { accuracy: 0.88, mae: 2.74, rmse: 5.29 }, notes: "Rain features help peak-hour errors." },
      { title: "GWN PEMS-BAY transfer", parent: 7, status: "IN_PROGRESS", params: { dataset: "PEMS-BAY" }, metrics: { accuracy: 0.85 }, interim: true, progress: 70, notes: "Transfer to the PEMS-BAY network." },
      { title: "Hidden 256", parent: 2, status: "ABANDONED", params: { hidden: 256 }, notes: "Ran out of GPU memory; dropped in favour of Graph WaveNet." },
    ],
  },
  {
    name: "RL-Robot Arm",
    description: "Reach-and-grasp policy learning for a 6-DoF robot arm in simulation.",
    color: "#8b5cf6",
    dueDate: "2026-11-28",
    createdAt: "2026-10-24T08:00:00Z",
    algorithm: "PPO",
    version: "v2.0",
    seed: 1,
    baseParams: { learning_rate: 0.0003, gamma: 0.99, n_steps: 2048, batch_size: 64, total_steps: 1000000 },
    firstDate: "2026-11-02T09:00:00Z",
    stepHours: 48,
    experiments: [
      { title: "PPO baseline", status: "COMPLETED", metrics: { accuracy: 0.62, success_rate: 0.62, mean_reward: 141 }, notes: "Dense distance reward." },
      { title: "Reward shaping", parent: 1, status: "COMPLETED", params: { reward: "shaped" }, metrics: { accuracy: 0.71, success_rate: 0.71, mean_reward: 188 }, notes: "Bonus for gripper alignment." },
      { title: "Gamma 0.995", parent: 2, status: "COMPLETED", params: { gamma: 0.995 }, metrics: { accuracy: 0.73, success_rate: 0.73, mean_reward: 192 } },
      { title: "SAC comparison", parent: 1, status: "COMPLETED", algorithm: "SAC", assignee: B, metrics: { accuracy: 0.78, success_rate: 0.78, mean_reward: 205 }, notes: "Off-policy SAC is more sample-efficient." },
      { title: "SAC + HER", parent: 4, status: "COMPLETED", params: { her: true }, metrics: { accuracy: 0.86, success_rate: 0.86, mean_reward: 231 }, notes: "Hindsight experience replay for sparse grasp reward." },
      { title: "SAC + HER, 2M steps", parent: 5, status: "COMPLETED", params: { total_steps: 2000000 }, metrics: { accuracy: 0.9, success_rate: 0.9, mean_reward: 244 } },
      { title: "Domain randomization", parent: 6, status: "COMPLETED", assignee: B, params: { domain_rand: true }, metrics: { accuracy: 0.88, success_rate: 0.88, mean_reward: 238 }, notes: "Randomised friction and object mass." },
      { title: "Curriculum learning", parent: 6, status: "COMPLETED", params: { curriculum: true }, metrics: { accuracy: 0.92, success_rate: 0.92, mean_reward: 251 }, notes: "Targets start close and move further away." },
      { title: "Curriculum + DR", parent: 8, status: "COMPLETED", params: { domain_rand: true }, metrics: { accuracy: 0.91, success_rate: 0.91, mean_reward: 249 } },
      { title: "Final eval seed sweep", parent: 8, status: "COMPLETED", assignee: B, params: { eval_seeds: "1-10" }, metrics: { accuracy: 0.93, success_rate: 0.93, mean_reward: 253 }, notes: "Final policy evaluated over 10 seeds." },
    ],
  },
];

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
  for (const p of projects) await seedProject(user.id, p);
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
