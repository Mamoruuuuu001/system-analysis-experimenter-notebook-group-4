/**
 * Demo reset for one account: deletes all of that user's projects, then creates one small
 * "Cat and Dog Classification" project to show every feature.
 *
 *   npm run demo                       # researcher.a@notebook.test
 *   npm run demo -- someone@example.com
 *
 * Other users are not touched. Dates are relative to today so the demo always looks current.
 */
import { pathToFileURL } from "node:url";
import type { ResultTable } from "../src/domain";
import { prisma } from "../src/lib/prisma";
import { projectService } from "../src/services/projectService";
import { m, seedProject, type ProjectSeed } from "./seed";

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

function project(now: Date): ProjectSeed {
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

/** Replace all projects of `email` with the demo project. Returns how many old projects were removed. */
export async function resetDemoAccount(email: string, log: (m: string) => void = () => {}): Promise<number> {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw new Error(`No user with email ${email}`);

  const old = await prisma.project.findMany({ where: { ownerId: user.id }, select: { id: true, name: true } });
  for (const p of old) await projectService.deleteProject(user.id, p.id);
  log(`Deleted ${old.length} project(s) of ${email}${old.length ? ": " + old.map((p) => p.name).join(", ") : ""}`);

  await seedProject(user.id, project(new Date()));
  log("Created the Cat and Dog Classification demo project.");
  return old.length;
}

// Run only when called directly (npm run demo), not when the server imports resetDemoAccount.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  resetDemoAccount((process.argv[2] ?? "researcher.a@notebook.test").toLowerCase(), console.log)
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
