import { expect, test } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { API, createExp, getExp, newProject } from "../helpers";

const STORAGE = path.resolve(import.meta.dirname, "../.storage");

test.describe("TC-09 UC-08 Delete experiment", () => {
  test("TC-09 cancelling changes nothing; confirming removes the experiment, its links and files but keeps its children", async ({ request, page }) => {
    const p = await newProject(request);
    const parent = await createExp(request, p.id, { title: "Parent run" });
    const child = (await (await request.post(`${API}/experiments/${parent.id}/branch`, { data: { title: "Child run" } })).json()).experiment;
    const folder = path.join(STORAGE, "projects", p.slug);
    expect(fs.existsSync(path.join(folder, "exp-001.json"))).toBe(true);

    await page.goto(`/p/${p.id}/experiments/${parent.id}`);
    const openDelete = async () => {
      await page.getByRole("button", { name: "More actions" }).click();
      await page.getByRole("menuitem", { name: "Delete experiment" }).click();
      await expect(page.getByRole("dialog")).toContainText("Delete exp-001?");
      await expect(page.getByRole("dialog")).toContainText("1 child experiment will stay");
    };

    // Cancel: nothing changes
    await openDelete();
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByRole("dialog")).toBeHidden();
    expect((await request.get(`${API}/experiments/${parent.id}`)).status()).toBe(200);

    // Confirm: removed, child stays as a root
    await openDelete();
    await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/p/${p.id}/experiments$`));
    expect((await request.get(`${API}/experiments/${parent.id}`)).status()).toBe(404);
    const kept = await getExp(request, child.id);
    expect(kept.parentIds).toEqual([]);
    await expect.poll(() => fs.existsSync(path.join(folder, "exp-001.json"))).toBe(false);
    expect(fs.existsSync(path.join(folder, "exp-002.json"))).toBe(true);
  });
});
