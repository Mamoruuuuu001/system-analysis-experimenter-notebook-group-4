import { z } from "zod";
import { COMPARE_OPS, NODE_STATUSES } from "../domain";

export const paramValue = z.union([z.string(), z.number(), z.boolean()]);
export const parameters = z.record(z.string().min(1), paramValue);
export const metrics = z.record(z.string().min(1), z.number().finite());
export const statusEnum = z.enum(NODE_STATUSES);
export const roleEnum = z.enum(["student", "staff", "professor"]);
export const compareOp = z.enum(COMPARE_OPS as [string, ...string[]]);

export const resultTable = z.object({
  id: z.string().min(1),
  title: z.string(),
  columns: z.array(z.string()),
  rows: z.array(z.array(z.union([z.string(), z.number()]).transform(String))),
});
export const textAttachment = z.object({ id: z.string().min(1), title: z.string(), content: z.string() });

const seed = z.number().int().nullable();

/** Accepts "YYYY-MM-DD" or a full ISO timestamp; null clears. */
export const dateInput = z
  .string()
  .refine((s) => !Number.isNaN(new Date(s).getTime()), "must be a date (YYYY-MM-DD or ISO 8601)")
  .transform((s) => new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T00:00:00.000Z` : s));

export const projectCreateBody = z.object({
  name: z.string().trim().min(1),
  description: z.string().nullish(),
  dueDate: dateInput.nullish(),
  color: z.string().trim().max(32).nullish(),
});
export const projectPatchBody = projectCreateBody.partial();

export const experimentCreateBody = z.object({
  title: z.string().trim().min(1),
  algorithm: z.string().optional(),
  version: z.string().optional(),
  seed: seed.optional(),
  assignee: z.string().optional(),
  notes: z.string().optional(),
  parameters: parameters.optional(),
  parentIds: z.array(z.string().min(1)).optional(),
});

export const experimentPatchBody = z.object({
  title: z.string().trim().min(1).optional(),
  algorithm: z.string().optional(),
  version: z.string().optional(),
  seed: seed.optional(),
  assignee: z.string().optional(),
  notes: z.string().optional(),
  progress: z.number().nullable().optional(),
  parameters: parameters.optional(),
  metrics: metrics.optional(),
  interim: z.boolean().optional(),
  tables: z.array(resultTable).optional(),
  attachments: z.array(textAttachment).optional(),
});

export const transitionBody = z.object({ to: statusEnum });

export const branchBody = z.object({
  title: z.string().trim().min(1),
  assignee: z.string().optional(),
  seed: seed.optional(),
  version: z.string().optional(),
  algorithm: z.string().optional(),
  notes: z.string().optional(),
  parameters: parameters.optional(),
});

export const gridBody = z.object({
  grid: z.record(z.string().min(1), z.array(z.union([z.string(), z.number()])).min(1)),
  seeds: z.array(z.number().int()).optional(),
  assignee: z.string().optional(),
});

export const linkBody = z.object({ parentId: z.string().min(1) });

const optStr = z.string().trim().optional().transform((s) => (s ? s : undefined));

export const searchQuery = z.object({
  q: optStr,
  status: optStr.pipe(
    z
      .string()
      .optional()
      .transform((s) => (s ? s.split(",").map((x) => x.trim().toUpperCase()).filter(Boolean) : undefined))
      .pipe(z.array(statusEnum).optional()),
  ),
  assignee: optStr,
  from: optStr.pipe(dateInput.optional()),
  to: optStr.pipe(
    z
      .string()
      .optional()
      .refine((s) => s === undefined || !Number.isNaN(new Date(s).getTime()), "must be a date")
      // a bare date means "through the end of that day"
      .transform((s) => (s === undefined ? undefined : new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T23:59:59.999Z` : s))),
  ),
  metric: optStr,
  mop: optStr.pipe(compareOp.optional()),
  mvalue: optStr.transform((s) => (s === undefined ? undefined : Number(s))).pipe(z.number().finite().optional()),
  param: optStr,
  pop: optStr.pipe(compareOp.optional()),
  pvalue: optStr,
  sort: optStr.pipe(z.enum(["newest", "oldest", "metric"]).optional()),
});

export const exportQuery = z.object({
  format: z.enum(["json", "csv", "md"]).default("json"),
  root: optStr,
});
