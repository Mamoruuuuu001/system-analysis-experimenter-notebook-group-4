import { expect, test } from "@playwright/test";
import { API, createExp, errorOf, getExp, move, newProject } from "../helpers";

test.describe("TC-04 UC-03 Change experiment status", () => {
  test("TC-04 start, pause, resume and complete with a metric", async ({ request }) => {
    const p = await newProject(request);
    const e = await createExp(request, p.id, { title: "Run" });

    const started = (await (await move(request, e.id, "IN_PROGRESS")).json()).experiment;
    expect(started.status).toBe("IN_PROGRESS");
    const firstStart = started.executedAt;
    expect(firstStart).not.toBeNull();

    expect((await (await move(request, e.id, "PAUSED")).json()).experiment.status).toBe("PAUSED");
    const resumed = (await (await move(request, e.id, "IN_PROGRESS")).json()).experiment;
    expect(resumed.executedAt).toBe(firstStart); // first execution time is kept

    await request.patch(`${API}/experiments/${e.id}`, { data: { metrics: { accuracy: 0.9 } } });
    const done = await (await move(request, e.id, "COMPLETED")).json();
    expect(done.experiment.status).toBe("COMPLETED");
    expect(done.experiment.completedAt).not.toBeNull();
    expect(done.experiment.progress).toBe(100);
    expect(done.notice).toBeUndefined();
  });

  test("TC-04 abandon and restart", async ({ request }) => {
    const p = await newProject(request);
    const e = await createExp(request, p.id, { title: "Run" });
    expect((await (await move(request, e.id, "ABANDONED")).json()).experiment.status).toBe("ABANDONED");
    expect((await (await move(request, e.id, "IN_PROGRESS")).json()).experiment.status).toBe("IN_PROGRESS");
  });

  test("TC-04 an invalid transition is rejected and the status stays", async ({ request }) => {
    const p = await newProject(request);
    const e = await createExp(request, p.id, { title: "Run" });
    const res = await move(request, e.id, "COMPLETED"); // PLANNED -> COMPLETED is not allowed
    expect(res.status()).toBe(409);
    expect((await errorOf(res)).code).toBe("ILLEGAL_TRANSITION");
    expect((await getExp(request, e.id)).status).toBe("PLANNED");
  });

  test("TC-04 completing with no metric gives ABANDONED and explains why", async ({ request }) => {
    const p = await newProject(request);
    const e = await createExp(request, p.id, { title: "Run" });
    await move(request, e.id, "IN_PROGRESS");
    const res = await (await move(request, e.id, "COMPLETED")).json();
    expect(res.experiment.status).toBe("ABANDONED");
    expect(res.notice).toBe("NO_RESULTS_ABANDONED");
  });

  test("TC-04 COMPLETED is final", async ({ request }) => {
    const p = await newProject(request);
    const e = await createExp(request, p.id, { title: "Run" });
    await move(request, e.id, "IN_PROGRESS");
    await request.patch(`${API}/experiments/${e.id}`, { data: { metrics: { f1: 0.7 } } });
    await move(request, e.id, "COMPLETED");
    for (const to of ["IN_PROGRESS", "PAUSED", "ABANDONED", "PLANNED"]) {
      const res = await move(request, e.id, to);
      expect(res.status(), to).toBe(409);
    }
    expect((await getExp(request, e.id)).status).toBe("COMPLETED");
  });
});
