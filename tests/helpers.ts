import { expect, type APIRequestContext } from "@playwright/test";

export const API = "http://localhost:5151/api";

export type Exp = {
  id: string; code: string; title: string; status: string; seed: number | null; version: string;
  algorithm: string; assignee: string; progress: number | null; createdAt: string;
  executedAt: string | null; completedAt: string | null; notes: string;
  parameters: Record<string, unknown>; parameterSources: Record<string, string>;
  metrics: Record<string, number>; tables: unknown[]; attachments: unknown[];
  parentIds: string[]; childIds: string[];
};

let n = 0;
/** A fresh project for one test, so tests never share data. */
export async function newProject(request: APIRequestContext, name = "Project") {
  const res = await request.post(`${API}/projects`, { data: { name: `${name} ${Date.now()}-${++n}` } });
  expect(res.status()).toBe(201);
  return (await res.json()).project as { id: string; slug: string; name: string; counts: Record<string, number> };
}

export async function createExp(request: APIRequestContext, projectId: string, data: Record<string, unknown>) {
  const res = await request.post(`${API}/projects/${projectId}/experiments`, { data });
  expect(res.status(), await res.text()).toBe(201);
  return (await res.json()).experiment as Exp;
}

export async function getExp(request: APIRequestContext, id: string) {
  return (await (await request.get(`${API}/experiments/${id}`)).json()).experiment as Exp;
}

export async function listExps(request: APIRequestContext, projectId: string) {
  return (await (await request.get(`${API}/projects/${projectId}/experiments`)).json()).experiments as Exp[];
}

export async function move(request: APIRequestContext, id: string, to: string) {
  return request.post(`${API}/experiments/${id}/transition`, { data: { to } });
}

/** Every error reply has the shape { error: { code, message } }. */
export async function errorOf(res: { json(): Promise<unknown> }) {
  return ((await res.json()) as { error: { code: string; message: string } }).error;
}
