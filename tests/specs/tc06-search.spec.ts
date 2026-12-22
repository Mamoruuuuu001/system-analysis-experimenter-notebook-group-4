import { expect, test } from "@playwright/test";
import { API, createExp, move, newProject } from "../helpers";

test.describe("TC-06 UC-05 Search experiments", () => {
  test("TC-06 keyword search is case-insensitive, covers notes, attachments and tables, and gives snippets", async ({ request }) => {
    const p = await newProject(request);
    const a = await createExp(request, p.id, { title: "Dropout study" });
    const b = await createExp(request, p.id, { title: "Run B", notes: "we tried heavy DROPOUT on the head" });
    const c = await createExp(request, p.id, { title: "Run C" });
    await request.patch(`${API}/experiments/${c.id}`, { data: { attachments: [{ id: "a", title: "log", content: "dropout 0.5 was best" }] } });
    const d = await createExp(request, p.id, { title: "Run D" });
    await request.patch(`${API}/experiments/${d.id}`, { data: { tables: [{ id: "t", title: "ablation", columns: ["setting"], rows: [["dropout off"]] }] } });
    await createExp(request, p.id, { title: "Unrelated" });

    const hits = (await (await request.get(`${API}/projects/${p.id}/search?q=DropOut`)).json()).results;
    expect(hits.map((h: { experiment: { id: string } }) => h.experiment.id).sort()).toEqual([a.id, b.id, c.id, d.id].sort());
    const noteHit = hits.find((h: { experiment: { id: string } }) => h.experiment.id === b.id);
    expect(noteHit.snippet.toLowerCase()).toContain("dropout");
  });

  test("TC-06 status, person, date, metric and parameter filters combine", async ({ request }) => {
    const p = await newProject(request);
    const mk = async (title: string, assignee: string, lr: number, acc: number, done: boolean) => {
      const e = await createExp(request, p.id, { title, assignee, parameters: { lr } });
      await move(request, e.id, "IN_PROGRESS");
      await request.patch(`${API}/experiments/${e.id}`, { data: { metrics: { accuracy: acc } } });
      if (done) await move(request, e.id, "COMPLETED");
      return e;
    };
    const target = await mk("Net 1", "Ana", 0.01, 0.92, true);
    await mk("Net 2", "Ana", 0.01, 0.70, true);   // metric too low
    await mk("Net 3", "Budi", 0.01, 0.95, true);  // other person
    await mk("Net 4", "Ana", 0.1, 0.93, true);    // other parameter
    await mk("Net 5", "Ana", 0.01, 0.94, false);  // still running

    const today = new Date().toISOString().slice(0, 10);
    const q = new URLSearchParams({
      q: "net", status: "COMPLETED", assignee: "Ana", from: today, to: today,
      metric: "accuracy", mop: ">=", mvalue: "0.9", param: "lr", pop: "=", pvalue: "0.01",
    });
    const hits = (await (await request.get(`${API}/projects/${p.id}/search?${q}`)).json()).results;
    expect(hits.map((h: { experiment: { id: string } }) => h.experiment.id)).toEqual([target.id]);
  });

  test("TC-06 UI: no match shows the no-results message", async ({ request, page }) => {
    const p = await newProject(request);
    await createExp(request, p.id, { title: "Baseline" });
    await page.goto(`/p/${p.id}/search?q=zzzz-nothing`);
    await expect(page.getByText("No experiments match")).toBeVisible();
  });
});
