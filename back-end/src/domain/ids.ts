import { nanoid } from "nanoid";

export const newId = (): string => nanoid(16);

export function formatCode(seq: number): string {
  return `exp-${String(seq).padStart(3, "0")}`;
}

export function parseCodeSeq(code: string): number | null {
  const m = /^exp-(\d+)$/.exec(code);
  return m ? Number(m[1]) : null;
}
