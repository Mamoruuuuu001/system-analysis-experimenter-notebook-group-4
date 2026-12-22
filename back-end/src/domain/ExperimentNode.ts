import { CompletedAtLockedError, DomainValidationError, IllegalTransitionError } from "./errors";
import { StateMachine } from "./stateMachine";
import type {
  ExperimentNodeProps,
  Metrics,
  NodeStatus,
  Parameters,
  ResultTable,
  TextAttachment,
} from "./types";

export const NO_RESULTS_ABANDONED = "NO_RESULTS_ABANDONED" as const;
export type TransitionNotice = typeof NO_RESULTS_ABANDONED;

export interface TransitionResult {
  status: NodeStatus;
  notice?: TransitionNotice;
}

/** Fields editable through `updateFields` (status & completedAt are not). */
export interface NodePatch {
  title?: string;
  algorithm?: string;
  version?: string;
  seed?: number | null;
  assignee?: string;
  notes?: string;
  progress?: number | null;
  parameters?: Parameters;
  metrics?: Metrics;
  interim?: boolean;
  tables?: ResultTable[];
  attachments?: TextAttachment[];
  /** Present only to be rejected: completedAt is never patchable. */
  completedAt?: unknown;
  /** Present only to be rejected: status changes go through transitionTo. */
  status?: unknown;
}

export interface BranchOverrides {
  id: string;
  code: string;
  title: string;
  assignee?: string;
  seed?: number | null;
  version?: string;
  algorithm?: string;
  notes?: string;
  parameters?: Parameters;
  createdAt?: Date;
}

export type NewNodeInput = Partial<ExperimentNodeProps> & Pick<ExperimentNodeProps, "id" | "code" | "title">;

const clone = <T>(v: T): T => structuredClone(v);

export class ExperimentNode implements ExperimentNodeProps {
  id: string;
  code: string;
  title: string;
  status: NodeStatus;
  algorithm: string;
  version: string;
  seed: number | null;
  assignee: string;
  createdAt: Date;
  executedAt: Date | null;
  completedAt: Date | null;
  progress: number | null;
  notes: string;
  parameters: Parameters;
  metrics: Metrics;
  interim: boolean;
  tables: ResultTable[];
  attachments: TextAttachment[];
  parentIds: string[];
  childIds: string[];

  constructor(input: NewNodeInput) {
    this.id = input.id;
    this.code = input.code;
    this.title = input.title;
    this.status = input.status ?? "PLANNED";
    this.algorithm = input.algorithm ?? "";
    this.version = input.version ?? "";
    this.seed = input.seed ?? null;
    this.assignee = input.assignee ?? "";
    this.createdAt = input.createdAt ?? new Date();
    this.executedAt = input.executedAt ?? null;
    this.completedAt = input.completedAt ?? null;
    this.progress = input.progress ?? null;
    this.notes = input.notes ?? "";
    this.parameters = clone(input.parameters ?? {});
    this.metrics = clone(input.metrics ?? {});
    this.interim = input.interim ?? false;
    this.tables = clone(input.tables ?? []);
    this.attachments = clone(input.attachments ?? []);
    this.parentIds = [...(input.parentIds ?? [])];
    this.childIds = [...(input.childIds ?? [])];
    if (!this.title.trim()) throw new DomainValidationError("title must not be empty");
    this.assertProgress(this.progress);
  }

  get hasMetrics(): boolean {
    return Object.keys(this.metrics).length > 0;
  }

  /**
   * Move to `to`, enforcing the state machine.
   * Guard 2: completing without any metrics abandons the node instead (notice NO_RESULTS_ABANDONED).
   */
  transitionTo(to: NodeStatus, now: Date = new Date()): TransitionResult {
    const from = this.status;
    if (!StateMachine.canTransition(from, to)) throw new IllegalTransitionError(from, to);

    if (to === "COMPLETED" && !this.hasMetrics) {
      this.status = "ABANDONED";
      return { status: this.status, notice: NO_RESULTS_ABANDONED };
    }

    this.status = to;
    if (to === "IN_PROGRESS" && !this.executedAt) this.executedAt = now;
    if (to === "COMPLETED") {
      this.completedAt = now;
      this.progress = 100;
      this.interim = false; // metrics recorded at completion are final
    }
    return { status: this.status };
  }

  /** Create a PLANNED child inheriting parameters/seed/version/algorithm; overrides applied on top. */
  branchChild(overrides: BranchOverrides): ExperimentNode {
    const child = new ExperimentNode({
      id: overrides.id,
      code: overrides.code,
      title: overrides.title,
      status: "PLANNED",
      algorithm: overrides.algorithm ?? this.algorithm,
      version: overrides.version ?? this.version,
      seed: overrides.seed !== undefined ? overrides.seed : this.seed,
      assignee: overrides.assignee ?? this.assignee,
      notes: overrides.notes ?? "",
      createdAt: overrides.createdAt ?? new Date(),
      parameters: { ...clone(this.parameters), ...clone(overrides.parameters ?? {}) },
      metrics: {},
      interim: false,
      tables: [],
      attachments: [],
      parentIds: [this.id],
      childIds: [],
    });
    if (!this.childIds.includes(child.id)) this.childIds.push(child.id);
    return child;
  }

  /** Edit fields. Allowed on any status (incl. COMPLETED) except status & completedAt. */
  updateFields(patch: NodePatch): this {
    if ("completedAt" in patch && patch.completedAt !== undefined) {
      if (this.status === "COMPLETED") throw new CompletedAtLockedError();
      throw new DomainValidationError("completedAt is set automatically when the experiment is completed");
    }
    if ("status" in patch && patch.status !== undefined) {
      throw new DomainValidationError("status cannot be patched; use a transition");
    }
    if (patch.title !== undefined) {
      if (!patch.title.trim()) throw new DomainValidationError("title must not be empty");
      this.title = patch.title;
    }
    if (patch.algorithm !== undefined) this.algorithm = patch.algorithm;
    if (patch.version !== undefined) this.version = patch.version;
    if (patch.seed !== undefined) this.seed = patch.seed;
    if (patch.assignee !== undefined) this.assignee = patch.assignee;
    if (patch.notes !== undefined) this.notes = patch.notes;
    if (patch.progress !== undefined) {
      this.assertProgress(patch.progress);
      this.progress = patch.progress;
    }
    if (patch.parameters !== undefined) this.parameters = clone(patch.parameters);
    if (patch.metrics !== undefined) {
      for (const [k, v] of Object.entries(patch.metrics)) {
        if (typeof v !== "number" || !Number.isFinite(v)) throw new DomainValidationError(`metric ${k} must be a finite number`);
      }
      this.metrics = clone(patch.metrics);
    }
    if (patch.interim !== undefined) this.interim = patch.interim;
    if (patch.tables !== undefined) this.tables = clone(patch.tables);
    if (patch.attachments !== undefined) this.attachments = clone(patch.attachments);
    return this;
  }

  toProps(): ExperimentNodeProps {
    return {
      id: this.id,
      code: this.code,
      title: this.title,
      status: this.status,
      algorithm: this.algorithm,
      version: this.version,
      seed: this.seed,
      assignee: this.assignee,
      createdAt: this.createdAt,
      executedAt: this.executedAt,
      completedAt: this.completedAt,
      progress: this.progress,
      notes: this.notes,
      parameters: clone(this.parameters),
      metrics: clone(this.metrics),
      interim: this.interim,
      tables: clone(this.tables),
      attachments: clone(this.attachments),
      parentIds: [...this.parentIds],
      childIds: [...this.childIds],
    };
  }

  private assertProgress(p: number | null): void {
    if (p === null) return;
    if (!Number.isFinite(p) || p < 0 || p > 100) throw new DomainValidationError("progress must be between 0 and 100");
  }
}
