import { expect, test } from "@playwright/test";
import { API, createExp, errorOf, getExp, listExps, move, newProject } from "../helpers";

test.describe("TC-03 UC-02 Branch experiment", () => {
  test("TC-03 a branch is PLANNED, inherits the parent's settings, applies overrides and copies no results", async ({ request }) => {
    const p = await newProject(request);
    const parent = await createExp(request, p.id, {
      title: "Baseline", algorithm: "CNN", version: "v1", seed: 7, assignee: "Ana",
      parameters: { lr: 0.01, batch_size: 32 },
    });
    await move(request, parent.id, "IN_PROGRESS");
    await request.patch(`${API}/experiments/${parent.id}`, { data: { metrics: { accuracy: 0.81 }, notes: "parent notes" } });
    await move(request, parent.id, "COMPLETED");

    const res = await request.post(`${API}/experiments/${parent.id}/branch`, {
      data: { title: "Higher LR", parameters: { lr: 0.1, dropout: 0.5 } },
    });
    expect(res.status()).toBe(201);
    const child = (await res.json()).experiment;
    expect(child.status).toBe("PLANNED");
    expect(child).toMatchObject({ seed: 7, version: "v1", algorithm: "CNN" });
    expect(child.parameters).toEqual({ lr: 0.1, batch_size: 32, dropout: 0.5 });
    expect(child.parameterSources).toEqual({ lr: "changed", batch_size: "inherited", dropout: "new" });
    expect(child.metrics).toEqual({});
    expect(child.notes).toBe("");
    expect(child.parentIds).toEqual([parent.id]);
    expect((await getExp(request, parent.id)).childIds).toContain(child.id);
  });

  test("TC-03 a valid grid creates every combination; an invalid grid creates nothing", async ({ request }) => {
    const p = await newProject(request);
    const parent = await createExp(request, p.id, { title: "Baseline", parameters: { lr: 0.01 } });

    const grid = await request.post(`${API}/experiments/${parent.id}/grid`, { data: { grid: { lr: [0.1, 0.2], batch_size: [16, 32] } } });
    expect(grid.status()).toBe(201);
    const made = (await grid.json()).experiments;
    expect(made).toHaveLength(4);
    for (const e of made) expect(e).toMatchObject({ status: "PLANNED", parentIds: [parent.id] });

    const empty = await request.post(`${API}/experiments/${parent.id}/grid`, { data: { grid: { lr: [] } } });
    expect(empty.status()).toBe(400);
    const tooMany = await request.post(`${API}/experiments/${parent.id}/grid`, {
      data: { grid: { a: Array.from({ length: 11 }, (_, i) => i), b: Array.from({ length: 10 }, (_, i) => i) } },
    });
    expect(tooMany.status()).toBeGreaterThanOrEqual(400);
    expect(await listExps(request, p.id)).toHaveLength(5);
  });

  test("TC-03 a cycle-forming link is rejected and a missing parent is reported", async ({ request }) => {
    const p = await newProject(request);
    const a = await createExp(request, p.id, { title: "A" });
    const b = (await (await request.post(`${API}/experiments/${a.id}/branch`, { data: { title: "B" } })).json()).experiment;

    const cycle = await request.post(`${API}/experiments/${a.id}/links`, { data: { parentId: b.id } });
    expect(cycle.status()).toBe(409);
    expect((await errorOf(cycle)).code).toBe("CYCLE_DETECTED");
    expect((await getExp(request, a.id)).parentIds).toEqual([]);

    const gone = await createExp(request, p.id, { title: "Gone" });
    expect((await request.delete(`${API}/experiments/${gone.id}`)).status()).toBe(204);
    const missing = await request.post(`${API}/experiments/${gone.id}/branch`, { data: { title: "Orphan" } });
    expect(missing.status()).toBe(404);
    expect(await listExps(request, p.id)).toHaveLength(2);
  });
});
