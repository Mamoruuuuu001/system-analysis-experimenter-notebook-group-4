import { expect, test } from "@playwright/test";
import { API, createExp, errorOf, listExps, newProject } from "../helpers";

async function tree(request: Parameters<typeof newProject>[0]) {
  const p = await newProject(request);
  const root = await createExp(request, p.id, { title: "Root", parameters: { lr: 0.01 } });
  const branch = (await (await request.post(`${API}/experiments/${root.id}/branch`, { data: { title: "Branch A" } })).json()).experiment;
  const leaf = (await (await request.post(`${API}/experiments/${branch.id}/branch`, { data: { title: "Leaf A1" } })).json()).experiment;
  const other = (await (await request.post(`${API}/experiments/${root.id}/branch`, { data: { title: "Branch B" } })).json()).experiment;
  return { p, root, branch, leaf, other };
}

test.describe("TC-07 UC-06 Export branch or tree", () => {
  test("TC-07 JSON export of a branch holds only that branch; without root it holds the whole tree", async ({ request }) => {
    const { p, branch, leaf, other, root } = await tree(request);

    const one = await request.get(`${API}/projects/${p.id}/export?format=json&root=${branch.id}`);
    expect(one.status()).toBe(200);
    expect(one.headers()["content-type"]).toContain("application/json");
    const oneText = await one.text();
    JSON.parse(oneText); // valid JSON (R2)
    expect(oneText).toContain(branch.code);
    expect(oneText).toContain(leaf.code);
    expect(oneText).not.toContain(other.code);

    const all = await (await request.get(`${API}/projects/${p.id}/export?format=json`)).text();
    for (const e of [root, branch, leaf, other]) expect(all).toContain(e.code);
  });

  test("TC-07 CSV and Markdown exports are offered too", async ({ request }) => {
    const { p, branch, leaf, other } = await tree(request);
    for (const [format, type] of [["csv", "text/csv"], ["md", "text/markdown"]] as const) {
      const res = await request.get(`${API}/projects/${p.id}/export?format=${format}&root=${branch.id}`);
      expect(res.status(), format).toBe(200);
      expect(res.headers()["content-type"]).toContain(type);
      expect(res.headers()["content-disposition"]).toContain(`.${format}`);
      const body = await res.text();
      expect(body).toContain(leaf.code);
      expect(body).not.toContain(other.code);
    }
  });

  test("TC-07 a valid Markdown import adds the experiments and reports the count", async ({ request }) => {
    const p = await newProject(request);
    const md = (title: string, extra = "") => `---\ntitle: ${title}\nstatus: PLANNED\nseed: 1\nparameters:\n  lr: 0.01\n${extra}---\nImported notes\n`;
    const res = await request.post(`${API}/projects/${p.id}/import`, {
      multipart: {
        "files[]": { name: "a.md", mimeType: "text/markdown", buffer: Buffer.from(md("Imported A")) },
      },
    });
    expect(res.status(), await res.text()).toBe(201);
    expect((await res.json()).imported).toBe(1);
    const exps = await listExps(request, p.id);
    expect(exps.map((e) => e.title)).toEqual(["Imported A"]);
  });

  test("TC-07 an import with an invalid file names it and imports nothing", async ({ request }) => {
    const p = await newProject(request);
    const good = Buffer.from("---\ntitle: Good one\n---\nok\n");
    const bad = Buffer.from("no front matter here");
    const res = await request.fetch(`${API}/projects/${p.id}/import`, {
      method: "POST",
      multipart: (() => {
        const f = new FormData();
        f.append("files[]", new Blob([good], { type: "text/markdown" }), "good.md");
        f.append("files[]", new Blob([bad], { type: "text/markdown" }), "broken.md");
        return f;
      })(),
    });
    expect(res.status()).toBe(422);
    expect((await errorOf(res)).message).toContain("broken.md");
    expect(await listExps(request, p.id)).toHaveLength(0);
  });
});
