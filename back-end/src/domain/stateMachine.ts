import type { NodeStatus } from "./types";

/**
 * The experiment lifecycle (R10, R11): five statuses and the moves allowed between them.
 * COMPLETED is final. No move happens by itself (R14).
 */
export class StateMachine {
  static readonly TRANSITIONS: Readonly<Record<NodeStatus, readonly NodeStatus[]>> = {
    PLANNED: ["IN_PROGRESS", "ABANDONED"],
    IN_PROGRESS: ["COMPLETED", "PAUSED", "ABANDONED"],
    PAUSED: ["IN_PROGRESS", "ABANDONED"],
    ABANDONED: ["IN_PROGRESS"],
    COMPLETED: [],
  };

  static canTransition(from: NodeStatus, to: NodeStatus): boolean {
    return StateMachine.TRANSITIONS[from].includes(to);
  }

  static allowedTransitions(from: NodeStatus): readonly NodeStatus[] {
    return StateMachine.TRANSITIONS[from];
  }
}
