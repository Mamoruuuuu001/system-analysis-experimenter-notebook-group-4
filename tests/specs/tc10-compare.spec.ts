import { expect, test, type Page } from "@playwright/test";
import { API, createExp, move, newProject } from "../helpers";

/** The compare page keeps its selection in localStorage ("en-ui"); preset it before the page loads. */
async function pick(page: Page, projectId: string, ids: string[]) {
  await page.addInitScript(([pid, list]) => {
    localStorage.setItem("en-ui", JSON.stringify({ state: { compare: { [pid as string]: list } }, version: 0 }));
  }, [projectId, ids] as const);
}

test.describe("TC-10 UC-09 Compare experiments (UI)", () => {
  test("TC-10 parameters and results side by side, differences and best values marked, charts shown", async ({ request, page }) => {
    const p = await newProject(request);
    const ids: string[] = [];
    for (const [title, lr, acc] of [["Run A", 0.01, 0.8], ["Run B", 0.1, 0.9], ["Run C", 0.01, 0.85]] as const) {
      const e = await createExp(request, p.id, { title, version: "v1", parameters: { lr, batch_size: 32 } });
      await move(request, e.id, "IN_PROGRESS");
      await request.patch(`${API}/experiments/${e.id}`, { data: { metrics: { accuracy: acc } } });
      await move(request, e.id, "COMPLETED");
      ids.push(e.id);
    }
    await pick(page, p.id, ids);
    await page.goto(`/p/${p.id}/compare`);

    const lrRow = page.getByRole("row").filter({ hasText: /^lr/ });
    await expect(lrRow).toContainText("differs");
    await expect(page.getByRole("row").filter({ hasText: /^batch_size/ })).toBeVisible();
    // best accuracy (Run B, 0.9) is bold
    const accRow = page.getByRole("row").filter({ hasText: /^Accuracy/ });
    await expect(accRow.locator("td.font-bold")).toHaveCount(1);
    await expect(accRow.locator("td.font-bold")).toContainText("0.9");
    await expect(page.locator(".recharts-wrapper").first()).toBeVisible();

    // Only differences hides rows that match
    await page.getByText("Only show settings that differ").click();
    await expect(page.getByRole("row").filter({ hasText: /^batch_size/ })).toHaveCount(0);
    await expect(lrRow).toBeVisible();
  });

  test("TC-10 selecting fewer than two asks for at least two", async ({ request, page }) => {
    const p = await newProject(request);
    const e = await createExp(request, p.id, { title: "Only one" });
    await pick(page, p.id, [e.id]);
    await page.goto(`/p/${p.id}/compare`);
    await expect(page.getByText("Select at least two experiments")).toBeVisible();
  });
});
