import { expect, test } from "@playwright/test";
import { API, createExp, errorOf, listExps, newProject } from "../helpers";

test.describe("TC-02 UC-01 Create experiment", () => {
  test("TC-02 a valid experiment is saved as PLANNED with the next code and shows in the tree", async ({ request, page }) => {
    const p = await newProject(request);
    const first = await createExp(request, p.id, { title: "Baseline CNN" });
    const exp = await createExp(request, p.id, {
      title: "ResNet-18", algorithm: "ResNet", version: "v2", seed: 42, assignee: "Ana",
      notes: "pretrained on ImageNet", parameters: { lr: 0.001, batch_size: 64 },
    });
    expect(first.code).toBe("exp-001");
    expect(exp.code).toBe("exp-002");
    expect(exp.status).toBe("PLANNED");
    expect(Date.parse(exp.createdAt)).not.toBeNaN();
    expect(exp).toMatchObject({ algorithm: "ResNet", version: "v2", seed: 42, assignee: "Ana", notes: "pretrained on ImageNet" });
    expect(exp.parameters).toEqual({ lr: 0.001, batch_size: 64 });

    await page.goto(`/p/${p.id}/experiments?view=tree`);
    await expect(page.getByText("ResNet-18").first()).toBeVisible();
    await expect(page.getByText("Baseline CNN").first()).toBeVisible();
  });

  test("TC-02 an empty title or a seed that is not a whole number is rejected without saving", async ({ request }) => {
    const p = await newProject(request);
    const noTitle = await request.post(`${API}/projects/${p.id}/experiments`, { data: { title: "  " } });
    expect(noTitle.status()).toBe(400);
    expect((await errorOf(noTitle)).code).toBe("VALIDATION_ERROR");
    const badSeed = await request.post(`${API}/projects/${p.id}/experiments`, { data: { title: "Run", seed: 1.5 } });
    expect(badSeed.status()).toBe(400);
    expect(await listExps(request, p.id)).toHaveLength(0);
  });
});
