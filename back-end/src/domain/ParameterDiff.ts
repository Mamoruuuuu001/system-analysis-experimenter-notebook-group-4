import type { Parameters } from "./types";

export type ParameterSource = "inherited" | "changed" | "new";

/** Shows which parameters a branch inherited from its parent and which it changed (R9). */
export class ParameterDiff {
  /**
   * Label each parameter of `params` relative to the first parent's parameters.
   * Root nodes (no parent) get an empty map.
   */
  static compare(params: Parameters, parentParams?: Parameters | null): Record<string, ParameterSource> {
    const out: Record<string, ParameterSource> = {};
    if (!parentParams) return out;
    for (const [k, v] of Object.entries(params)) {
      if (!(k in parentParams)) out[k] = "new";
      else out[k] = parentParams[k] === v ? "inherited" : "changed";
    }
    return out;
  }
}
