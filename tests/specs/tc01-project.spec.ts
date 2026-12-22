import { expect, test } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { API, createExp, errorOf, newProject } from "../helpers";

const STORAGE = path.resolve(import.meta.dirname, "../.storage");

test.describe("TC-01 UC-00 Create or open project", () => {
  test("TC-01 a valid project starts empty, gets its own folder and opens with its experiments", async ({ request }) => {
    const p = await newProject(request, "Vision");
    expect(p.counts.total).toBe(0);
    expect(p.slug).toMatch(/^vision-/);

    await createExp(request, p.id, { title: "Baseline" });
    const opened = (await (await request.get(`${API}/projects/${p.id}`)).json()).project;
    expect(opened.name).toBe(p.name);
    expect(opened.counts.total).toBe(1);
    // R3: one folder per project, named by its slug
    expect(fs.existsSync(path.join(STORAGE, "projects", p.slug, "exp-001.json"))).toBe(true);
  });

  test("TC-01 a blank name is rejected and nothing is created", async ({ request }) => {
    const before = (await (await request.get(`${API}/projects`)).json()).projects.length;
    const res = await request.post(`${API}/projects`, { data: { name: "   " } });
    expect(res.status()).toBe(400);
    expect((await errorOf(res)).code).toBe("VALIDATION_ERROR");
    const after = (await (await request.get(`${API}/projects`)).json()).projects.length;
    expect(after).toBe(before);
  });

  test("TC-01 an invalid or over-5-MB cover image is rejected and the project is unchanged", async ({ request }) => {
    const p = await newProject(request, "Covers");
    const notImage = await request.post(`${API}/projects/${p.id}/cover`, {
      multipart: { cover: { name: "cover.png", mimeType: "image/png", buffer: Buffer.from("not an image") } },
    });
    expect(notImage.status()).toBe(400);
    expect((await errorOf(notImage)).code).toBe("INVALID_IMAGE");

    const big = Buffer.alloc(5 * 1024 * 1024 + 1, 0);
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(big); // PNG header
    const tooBig = await request.post(`${API}/projects/${p.id}/cover`, {
      multipart: { cover: { name: "big.png", mimeType: "image/png", buffer: big } },
    });
    expect(tooBig.status()).toBe(400);
    expect((await errorOf(tooBig)).code).toBe("UPLOAD_ERROR");

    const after = (await (await request.get(`${API}/projects/${p.id}`)).json()).project;
    expect(after.coverUrl).toBeNull();
  });

  test("TC-01 UI: create a project from the New project dialog", async ({ page }) => {
    const name = `UI project ${Date.now()}`;
    await page.goto("/projects");
    await page.getByRole("button", { name: "New project", exact: true }).click();
    await expect(page.getByRole("button", { name: "Create project" })).toBeDisabled();
    await page.getByLabel("Project name").fill(name);
    await page.getByRole("button", { name: "Create project" }).click();
    await expect(page.getByText(name).first()).toBeVisible();
  });
});
