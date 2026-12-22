// Domain tests (milestone M3). Run with Playwright Test, offline: no browser, server or database.
// Each test name starts with its TC id from design/07_test_plan.md.
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";
import {
  CompletedAtLockedError,
  CycleDetectedError,
  DomainValidationError,
  ExperimentGraph,
  ExperimentNode,
  GraphSearchEngine,
  IllegalTransitionError,
  NODE_STATUSES,
  NodeStorageRepository,
  StateMachine,
  ParameterDiff,
  type NodeStatus,
} from "../src/domain";

let counter = 0;
function node(over: Partial<ConstructorParameters<typeof ExperimentNode>[0]> = {}): ExperimentNode {
  counter += 1;
  return new ExperimentNode({ id: `n${counter}`, code: `exp-${String(counter).padStart(3, "0")}`, title: `Node ${counter}`, ...over });
}

test.describe("StateMachine + ExperimentNode.transitionTo (UC-03)", () => {
  const allowed: Record<NodeStatus, NodeStatus[]> = {
    PLANNED: ["IN_PROGRESS", "ABANDONED"],
    IN_PROGRESS: ["COMPLETED", "PAUSED", "ABANDONED"],
    PAUSED: ["IN_PROGRESS", "ABANDONED"],
    ABANDONED: ["IN_PROGRESS"],
    COMPLETED: [],
  };

  test("TC-04 transition table matches the state diagram", () => {
    expect(StateMachine.TRANSITIONS).toEqual(allowed);
  });

  for (const from of NODE_STATUSES) {
    for (const to of NODE_STATUSES) {
      const ok = allowed[from].includes(to);
      test(`TC-04 ${from} -> ${to} is ${ok ? "allowed" : "rejected"}`, () => {
        const n = node({ status: from, metrics: { accuracy: 0.9 } });
        if (ok) {
          expect(n.transitionTo(to).status).toBe(to);
          expect(n.status).toBe(to);
        } else {
          expect(() => n.transitionTo(to)).toThrow(IllegalTransitionError);
          expect(n.status).toBe(from);
        }
      });
    }
  }

  test("TC-04 executedAt is set only on the first move to IN_PROGRESS", () => {
    const n = node();
    const t1 = new Date("2026-12-01T10:00:00Z");
    const t2 = new Date("2026-12-02T10:00:00Z");
    n.transitionTo("IN_PROGRESS", t1);
    n.transitionTo("PAUSED", t2);
    n.transitionTo("IN_PROGRESS", t2);
    expect(n.executedAt).toEqual(t1);
  });

  test("TC-04 completing with metrics sets completedAt, progress 100 and finalises interim metrics", () => {
    const n = node({ status: "IN_PROGRESS", metrics: { accuracy: 0.8 }, interim: true, progress: 60 });
    const at = new Date("2026-12-03T00:00:00Z");
    const r = n.transitionTo("COMPLETED", at);
    expect(r).toEqual({ status: "COMPLETED" });
    expect(n.completedAt).toEqual(at);
    expect(n.progress).toBe(100);
    expect(n.interim).toBe(false);
  });

  test("TC-04 guard: completing with zero metrics abandons the node (NO_RESULTS_ABANDONED)", () => {
    const n = node({ status: "IN_PROGRESS" });
    const r = n.transitionTo("COMPLETED");
    expect(r).toEqual({ status: "ABANDONED", notice: "NO_RESULTS_ABANDONED" });
    expect(n.status).toBe("ABANDONED");
    expect(n.completedAt).toBeNull();
    // abandoned can be restarted
    expect(n.transitionTo("IN_PROGRESS").status).toBe("IN_PROGRESS");
  });

  test("TC-04 guard: zero-metric completion from an illegal state is still an IllegalTransitionError", () => {
    expect(() => node({ status: "PLANNED" }).transitionTo("COMPLETED")).toThrow(IllegalTransitionError);
  });

  test("TC-05 guard: completedAt is locked once COMPLETED, other fields stay editable", () => {
    const n = node({ status: "IN_PROGRESS", metrics: { accuracy: 0.5 } });
    n.transitionTo("COMPLETED");
    expect(() => n.updateFields({ completedAt: new Date() })).toThrow(CompletedAtLockedError);
    n.updateFields({ title: "Edited later", notes: "fixed typo", metrics: { accuracy: 0.51 } });
    expect(n.title).toBe("Edited later");
    expect(n.metrics.accuracy).toBe(0.51);
    expect(n.status).toBe("COMPLETED");
  });

  test("TC-05 guard: status cannot be patched and progress must be 0..100", () => {
    const n = node();
    expect(() => n.updateFields({ status: "COMPLETED" })).toThrow(DomainValidationError);
    expect(() => n.updateFields({ progress: 101 })).toThrow(DomainValidationError);
    expect(() => n.updateFields({ progress: -1 })).toThrow(DomainValidationError);
    n.updateFields({ progress: 42 });
    expect(n.progress).toBe(42);
  });
});

test.describe("ExperimentNode.branchChild (UC-02)", () => {
  test("TC-03 creates a PLANNED child inheriting params/seed/version/algorithm with overrides on top", () => {
    const parent = node({
      status: "COMPLETED",
      algorithm: "ResNet-18",
      version: "v1.0",
      seed: 42,
      assignee: "Researcher A",
      parameters: { lr: 0.05, batch_size: 32, optimizer: "SGD" },
      metrics: { accuracy: 0.82 },
      tables: [{ id: "t1", title: "T", columns: ["a"], rows: [["1"]] }],
      attachments: [{ id: "a1", title: "log", content: "x" }],
    });
    const child = parent.branchChild({ id: "child", code: "exp-900", title: "LR 0.1", parameters: { lr: 0.1, augment: "flip" } });
    expect(child.status).toBe("PLANNED");
    expect(child.algorithm).toBe("ResNet-18");
    expect(child.version).toBe("v1.0");
    expect(child.seed).toBe(42);
    expect(child.parameters).toEqual({ lr: 0.1, batch_size: 32, optimizer: "SGD", augment: "flip" });
    expect(child.metrics).toEqual({});
    expect(child.tables).toEqual([]);
    expect(child.attachments).toEqual([]);
    expect(child.parentIds).toEqual([parent.id]);
    expect(parent.childIds).toContain("child");
    // parent untouched
    expect(parent.parameters.lr).toBe(0.05);
    expect(ParameterDiff.compare(child.parameters, parent.parameters)).toEqual({
      lr: "changed",
      batch_size: "inherited",
      optimizer: "inherited",
      augment: "new",
    });
  });

  test("TC-03 explicit overrides for seed/version/algorithm win", () => {
    const parent = node({ seed: 1, version: "v1", algorithm: "A" });
    const child = parent.branchChild({ id: "c2", code: "exp-901", title: "c", seed: 7, version: "v2", algorithm: "B" });
    expect([child.seed, child.version, child.algorithm]).toEqual([7, "v2", "B"]);
  });
});

test.describe("ExperimentGraph (UC-01, UC-02, UC-07, UC-08)", () => {
  function chain() {
    const a = node({ id: "a" });
    const b = node({ id: "b", parentIds: ["a"] });
    const c = node({ id: "c", parentIds: ["b"] });
    const d = node({ id: "d", parentIds: ["a"] });
    return new ExperimentGraph([a, b, c, d]);
  }

  test("TC-08 rebuilds childIds and answers descendants, ancestors and roots", () => {
    const g = chain();
    expect(g.get("a").childIds.sort()).toEqual(["b", "d"]);
    expect(g.descendants("a").map((n) => n.id).sort()).toEqual(["b", "c", "d"]);
    expect(g.ancestors("c").map((n) => n.id)).toEqual(["b", "a"]);
    expect(g.roots().map((n) => n.id)).toEqual(["a"]);
  });

  test("TC-03 guard: rejects self-links", () => {
    const g = chain();
    expect(() => g.link("b", "b")).toThrow(CycleDetectedError);
  });

  test("TC-03 guard: rejects a direct cycle", () => {
    const g = chain();
    expect(() => g.link("b", "a")).toThrow(CycleDetectedError);
  });

  test("TC-03 guard: rejects an indirect cycle (c -> a when a -> b -> c)", () => {
    const g = chain();
    expect(g.wouldCreateCycle("c", "a")).toBe(true);
    expect(() => g.link("c", "a")).toThrow(CycleDetectedError);
    expect(g.get("a").parentIds).toEqual([]);
  });

  test("TC-03 allows a non-cyclic extra parent (DAG merge)", () => {
    const g = chain();
    g.link("d", "c");
    expect(g.get("c").parentIds).toEqual(["b", "d"]);
    expect(g.get("d").childIds).toEqual(["c"]);
  });

  test("TC-02 addNode links declared parents with cycle checks", () => {
    const g = chain();
    const e = g.addNode(node({ id: "e", parentIds: ["c"] }));
    expect(e.parentIds).toEqual(["c"]);
    expect(g.get("c").childIds).toContain("e");
  });

  test("TC-09 removeNode removes all edges; children become roots", () => {
    const g = chain();
    g.removeNode("b");
    expect(g.has("b")).toBe(false);
    expect(g.get("c").parentIds).toEqual([]);
    expect(g.get("a").childIds).toEqual(["d"]);
    expect(g.roots().map((n) => n.id).sort()).toEqual(["a", "c"]);
  });
});

test.describe("GraphSearchEngine (UC-05)", () => {
  const engine = new GraphSearchEngine();
  const nodes = [
    new ExperimentNode({
      id: "s1", code: "exp-001", title: "Baseline", status: "COMPLETED", assignee: "Researcher A",
      createdAt: new Date("2026-12-01T09:00:00Z"), parameters: { lr: 0.05, optimizer: "SGD" },
      metrics: { accuracy: 0.82 }, notes: "Plain SGD baseline run.",
    }),
    new ExperimentNode({
      id: "s2", code: "exp-002", title: "LR 0.01", status: "COMPLETED", assignee: "Researcher A",
      createdAt: new Date("2026-12-02T09:00:00Z"), parameters: { lr: 0.01, optimizer: "SGD" },
      metrics: { accuracy: 0.88 }, notes: "Best so far.",
      tables: [{ id: "t", title: "Per-class", columns: ["Class", "F1"], rows: [["airplane", "0.91"], ["Frog", "0.88"]] }],
    }),
    new ExperimentNode({
      id: "s3", code: "exp-003", title: "Augmentation", status: "PLANNED", assignee: "Researcher B",
      createdAt: new Date("2026-12-04T09:00:00Z"), parameters: { lr: 0.01, augment: "crop+flip" },
      attachments: [{ id: "a", title: "Plan", content: "Try random crop and horizontal flip augmentation." }],
    }),
  ];

  test("TC-06 keyword matches title case-insensitively with a snippet", () => {
    const r = engine.search(nodes, { q: "AUGMENT" });
    expect(r.map((h) => h.node.id)).toEqual(["s3"]);
    expect(r[0].snippet.toLowerCase()).toContain("augment");
  });

  test("TC-06 keyword matches notes, attachments and table cells", () => {
    expect(engine.search(nodes, { q: "baseline run" }).map((h) => h.node.id)).toEqual(["s1"]);
    expect(engine.search(nodes, { q: "horizontal flip" }).map((h) => h.node.id)).toEqual(["s3"]);
    const frog = engine.search(nodes, { q: "frog" });
    expect(frog.map((h) => h.node.id)).toEqual(["s2"]);
    expect(frog[0].snippet).toBe("Frog");
  });

  test("TC-06 filters by status[] and assignee", () => {
    expect(engine.search(nodes, { status: ["PLANNED"] }).map((h) => h.node.id)).toEqual(["s3"]);
    expect(engine.search(nodes, { status: ["PLANNED", "COMPLETED"] })).toHaveLength(3);
    expect(engine.search(nodes, { assignee: "researcher b" }).map((h) => h.node.id)).toEqual(["s3"]);
  });

  test("TC-06 filters by createdAt date range", () => {
    const r = engine.search(nodes, { from: new Date("2026-12-02T00:00:00Z"), to: new Date("2026-12-03T23:59:59Z") });
    expect(r.map((h) => h.node.id)).toEqual(["s2"]);
  });

  test("TC-06 filters by metric threshold for every operator", () => {
    const ids = (mop: ">=" | "<=" | ">" | "<" | "=", mvalue: number) =>
      engine.search(nodes, { metric: "accuracy", mop, mvalue, sort: "oldest" }).map((h) => h.node.id);
    expect(ids(">=", 0.82)).toEqual(["s1", "s2"]);
    expect(ids(">", 0.82)).toEqual(["s2"]);
    expect(ids("<", 0.85)).toEqual(["s1"]);
    expect(ids("<=", 0.88)).toEqual(["s1", "s2"]);
    expect(ids("=", 0.88)).toEqual(["s2"]);
  });

  test("TC-06 filters by parameter condition (numeric and string)", () => {
    expect(engine.search(nodes, { param: "lr", pop: "<", pvalue: 0.05, sort: "oldest" }).map((h) => h.node.id)).toEqual(["s2", "s3"]);
    expect(engine.search(nodes, { param: "lr", pop: "=", pvalue: "0.05" }).map((h) => h.node.id)).toEqual(["s1"]);
    expect(engine.search(nodes, { param: "optimizer", pop: "=", pvalue: "sgd", sort: "oldest" }).map((h) => h.node.id)).toEqual(["s1", "s2"]);
  });

  test("TC-06 sorts newest, oldest and by metric", () => {
    expect(engine.search(nodes, {}).map((h) => h.node.id)).toEqual(["s3", "s2", "s1"]);
    expect(engine.search(nodes, { sort: "oldest" }).map((h) => h.node.id)).toEqual(["s1", "s2", "s3"]);
    expect(engine.search(nodes, { sort: "metric", sortMetric: "accuracy" }).map((h) => h.node.id)).toEqual(["s2", "s1", "s3"]);
  });
});

test.describe("NodeStorageRepository: Markdown + JSON files (UC-00, UC-06, UC-08)", () => {
  let dir: string;
  test.beforeAll(async () => {
    dir = await mkdtemp(path.join(os.tmpdir(), "en-repo-"));
  });
  test.afterAll(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  test("TC-01 save -> load reconstructs experiments and edges, so a project reopens with its experiments", async () => {
    const repo = new NodeStorageRepository(dir);
    const root = new ExperimentNode({
      id: "r1", code: "exp-001", title: "Baseline: SGD", status: "COMPLETED", algorithm: "ResNet-18", version: "v1.0",
      seed: 42, assignee: "Researcher A", progress: 100,
      createdAt: new Date("2026-12-01T09:00:00Z"), executedAt: new Date("2026-12-01T10:00:00Z"), completedAt: new Date("2026-12-01T15:00:00Z"),
      notes: "# Heading in notes\n\nSome *markdown* notes.\n\n## Not an attachment", parameters: { lr: 0.05, batch_size: 32, optimizer: "SGD", nesterov: true, tag: "0.10" },
      metrics: { accuracy: 0.82, loss: 0.54 }, interim: false,
      attachments: [{ id: "att1", title: "Training log", content: "epoch 1: loss 2.1\nepoch 50: loss 0.54" }],
      tables: [{ id: "tab1", title: "Per-class | accuracy", columns: ["Class", "Acc"], rows: [["cat", "0.71"], ["dog|wolf", "0.80"]] }],
    });
    const g = new ExperimentGraph([root]);
    const c1 = g.addNode(root.branchChild({ id: "c1", code: "exp-002", title: "LR 0.1", parameters: { lr: 0.1 }, createdAt: new Date("2026-12-02T09:00:00Z") }));
    const c2 = g.addNode(root.branchChild({ id: "c2", code: "exp-003", title: "LR 0.01", parameters: { lr: 0.01 }, createdAt: new Date("2026-12-03T09:00:00Z") }));
    const gc = g.addNode(c2.branchChild({ id: "g1", code: "exp-004", title: "Merge", createdAt: new Date("2026-12-04T09:00:00Z") }));
    g.link(c1.id, gc.id);

    await repo.sync("cnn-cifar10", g.all());
    const files = (await readdir(repo.projectDir("cnn-cifar10"))).sort();
    expect(files).toEqual([
      "exp-001.json", "exp-001.md", "exp-002.json", "exp-002.md", "exp-003.json", "exp-003.md", "exp-004.json", "exp-004.md",
    ]);

    // the JSON file holds the same experiment, notes included, and reads back identically
    const json = JSON.parse(await readFile(repo.jsonPath("cnn-cifar10", "exp-001"), "utf8"));
    expect(json).toMatchObject({ code: "exp-001", title: "Baseline: SGD", seed: 42, metrics: { accuracy: 0.82 }, notes: root.notes });
    for (const original of g.all()) {
      const text = await readFile(repo.jsonPath("cnn-cifar10", original.code), "utf8");
      expect(repo.parseJson(text).toProps()).toEqual(original.toProps());
    }

    const text = await readFile(repo.filePath("cnn-cifar10", "exp-001"), "utf8");
    expect(text.startsWith("---\n")).toBe(true);
    expect(text).toContain("## Training log");
    expect(text).toContain("| Class | Acc |");

    const loaded = await repo.load("cnn-cifar10");
    expect(loaded.size).toBe(4);
    for (const original of g.all()) {
      const back = loaded.get(original.id);
      expect(back.toProps()).toEqual(original.toProps());
    }
    expect(loaded.get("g1").parentIds).toEqual(["c2", "c1"]);
    expect(loaded.get("r1").childIds.sort()).toEqual(["c1", "c2"]);
    expect(loaded.roots().map((n) => n.id)).toEqual(["r1"]);
    expect(loaded.descendants("r1")).toHaveLength(3);

    await repo.delete("cnn-cifar10", "exp-004");
    const reloaded = await repo.load("cnn-cifar10");
    expect(reloaded.size).toBe(3);
    expect((await readdir(repo.projectDir("cnn-cifar10"))).filter((f) => f.startsWith("exp-004"))).toEqual([]);
    expect(reloaded.get("c1").childIds).toEqual([]);
  });

  test("TC-07 parses a hand-written Markdown file for import", () => {
    const repo = new NodeStorageRepository(dir);
    const n = repo.parse("---\ntitle: Imported\nstatus: PLANNED\nparameters:\n  lr: 0.1\n---\nJust notes.\n");
    expect(n.title).toBe("Imported");
    expect(n.notes).toBe("Just notes.");
    expect(n.parameters).toEqual({ lr: 0.1 });
  });

  test("TC-09 sync removes the files of deleted experiments, .json included", async () => {
    const repo = new NodeStorageRepository(dir);
    const a = new ExperimentNode({ id: "s1", code: "exp-001", title: "A" });
    const b = new ExperimentNode({ id: "s2", code: "exp-002", title: "B" });
    await repo.sync("sync-test", [a, b]);
    await repo.sync("sync-test", [a]);
    expect((await readdir(repo.projectDir("sync-test"))).sort()).toEqual(["exp-001.json", "exp-001.md"]);
  });

  test("TC-07 guard: rejects invalid JSON", () => {
    const repo = new NodeStorageRepository(dir);
    expect(() => repo.parseJson("{not json")).toThrow(DomainValidationError);
    expect(() => repo.parseJson("[1,2]")).toThrow(DomainValidationError);
  });

  test("TC-07 guard: rejects a Markdown file without frontmatter", () => {
    const repo = new NodeStorageRepository(dir);
    expect(() => repo.parse("no frontmatter")).toThrow(DomainValidationError);
  });
});
