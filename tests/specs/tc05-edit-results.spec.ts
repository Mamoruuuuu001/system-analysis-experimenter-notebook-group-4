import { expect, test } from "@playwright/test";
import { API, createExp, errorOf, getExp, move, newProject } from "../helpers";

test.describe("TC-05 UC-04 Edit experiment and record results", () => {
  test("TC-05 details, metrics, a table and a text attachment are saved, also after completion", async ({ request }) => {
    const p = await newProject(request);
    const e = await createExp(request, p.id, { title: "Run" });
    await move(request, e.id, "IN_PROGRESS");

    const table = { id: "t1", title: "Per class", columns: ["class", "acc"], rows: [["cat", "0.9"], ["dog", "0.8"]] };
    const note = { id: "a1", title: "log.txt", content: "epoch 10 loss 0.21" };
    const saved = await request.patch(`${API}/experiments/${e.id}`, {
      data: { title: "Run A", notes: "first try", metrics: { accuracy: 0.85, f1: 0.8, auc: 0.9, loss: 0.21 }, tables: [table], attachments: [note] },
    });
    expect(saved.status()).toBe(200);
    await move(request, e.id, "COMPLETED");
    const completedAt = (await getExp(request, e.id)).completedAt;

    // R13: a completed run can still be revised
    const revised = await request.patch(`${API}/experiments/${e.id}`, { data: { title: "Run A (rerun)", metrics: { accuracy: 0.87 } } });
    expect(revised.status()).toBe(200);
    const after = await getExp(request, e.id);
    expect(after).toMatchObject({ title: "Run A (rerun)", status: "COMPLETED", notes: "first try" });
    expect(after.metrics.accuracy).toBe(0.87);
    expect(after.tables).toEqual([table]);
    expect(after.attachments).toEqual([note]);

    // ...but its completion time cannot be changed
    const lock = await request.patch(`${API}/experiments/${e.id}`, { data: { completedAt: "2020-01-01T00:00:00.000Z" } });
    expect(lock.status()).toBe(422);
    expect((await errorOf(lock)).code).toBe("COMPLETED_AT_LOCKED");
    expect((await getExp(request, e.id)).completedAt).toBe(completedAt);
  });

  test("TC-05 an empty title or a nonnumeric metric is rejected and the saved values stay", async ({ request }) => {
    const p = await newProject(request);
    const e = await createExp(request, p.id, { title: "Keep me" });
    await request.patch(`${API}/experiments/${e.id}`, { data: { metrics: { accuracy: 0.5 } } });

    const noTitle = await request.patch(`${API}/experiments/${e.id}`, { data: { title: "" } });
    expect(noTitle.status()).toBe(400);
    const textMetric = await request.patch(`${API}/experiments/${e.id}`, { data: { metrics: { accuracy: "high" } } });
    expect(textMetric.status()).toBe(400);

    const after = await getExp(request, e.id);
    expect(after.title).toBe("Keep me");
    expect(after.metrics).toEqual({ accuracy: 0.5 });
  });
});
