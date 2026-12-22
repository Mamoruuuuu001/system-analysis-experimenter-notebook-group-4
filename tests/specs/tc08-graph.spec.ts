import { expect, test } from "@playwright/test";
import { API, createExp, move, newProject } from "../helpers";

test.describe("TC-08 UC-07 View experiment graph (UI)", () => {
  test("TC-08 nodes show code, title and status; zoom, selection and the three views work", async ({ request, page }) => {
    const p = await newProject(request);
    const root = await createExp(request, p.id, { title: "Baseline CNN" });
    await move(request, root.id, "IN_PROGRESS");
    await request.patch(`${API}/experiments/${root.id}`, { data: { metrics: { accuracy: 0.81 } } });
    await move(request, root.id, "COMPLETED");
    const child = (await (await request.post(`${API}/experiments/${root.id}/branch`, { data: { title: "Data augmentation" } })).json()).experiment;

    // Tree view: code, title, status
    await page.goto(`/p/${p.id}/experiments?view=tree`);
    const tree = page.locator(".en-flow");
    await expect(tree.getByText("Baseline CNN")).toBeVisible();
    await expect(tree.getByText("exp-001")).toBeVisible();
    await expect(tree.getByText("Completed").first()).toBeVisible();
    await expect(tree.getByText("Data augmentation")).toBeVisible();
    await expect(tree.getByText("Planned").first()).toBeVisible();

    // Zoom
    const zoomLabel = page.getByRole("button", { name: "Zoom in" }).locator("xpath=preceding-sibling::span[1]");
    const before = await zoomLabel.textContent();
    await page.getByRole("button", { name: "Zoom in" }).click();
    await expect(zoomLabel).not.toHaveText(before ?? "");

    // Select a node: its summary opens beside the tree
    await tree.getByText("Data augmentation").click();
    await expect(page).toHaveURL(/node=/);
    await expect(page.getByText(child.code).nth(1)).toBeVisible();

    // Graph view: same experiments, and searching focuses a node
    await page.getByRole("tab", { name: "Graph" }).click();
    await expect(page.getByRole("img", { name: /Graph of 2 experiments/ })).toBeVisible();
    await page.getByLabel("Find an experiment in the graph").fill("1");
    await page.getByLabel("Find an experiment in the graph").press("Enter");
    await expect(page).toHaveURL(new RegExp(`node=${root.id}`));

    // Table view: same experiments
    await page.getByRole("tab", { name: "Table" }).click();
    await expect(page.getByRole("cell", { name: /exp-001/ }).first()).toBeVisible();
    await expect(page.getByRole("cell", { name: /exp-002/ }).first()).toBeVisible();
  });

  test("TC-08 an empty project shows 'No experiments yet' and a create action", async ({ request, page }) => {
    const p = await newProject(request);
    await page.goto(`/p/${p.id}/experiments`);
    await expect(page.locator("p.font-medium", { hasText: "No experiments yet" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Create baseline" })).toBeVisible();
  });
});
