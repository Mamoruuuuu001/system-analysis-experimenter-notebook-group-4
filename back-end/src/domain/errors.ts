/** Typed domain errors. The HTTP layer maps `httpStatus` + `code` to the API error JSON. */
export abstract class DomainError extends Error {
  abstract readonly code: string;
  abstract readonly httpStatus: 400 | 401 | 404 | 409 | 422;
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class IllegalTransitionError extends DomainError {
  readonly code = "ILLEGAL_TRANSITION";
  readonly httpStatus = 409 as const;
  constructor(readonly from: string, readonly to: string) {
    super(`Illegal status transition ${from} -> ${to}`);
  }
}

export class CycleDetectedError extends DomainError {
  readonly code = "CYCLE_DETECTED";
  readonly httpStatus = 409 as const;
  constructor(readonly parentId: string, readonly childId: string, detail?: string) {
    super(detail ?? `Linking ${parentId} -> ${childId} would create a cycle`);
  }
}

export class CompletedAtLockedError extends DomainError {
  readonly code = "COMPLETED_AT_LOCKED";
  readonly httpStatus = 422 as const;
  constructor() {
    super("completedAt is locked once an experiment is COMPLETED");
  }
}

export class DomainValidationError extends DomainError {
  readonly code = "INVALID_FIELD";
  readonly httpStatus = 422 as const;
}

export class NodeNotFoundError extends DomainError {
  readonly code = "NOT_FOUND";
  readonly httpStatus = 404 as const;
  constructor(readonly id: string) {
    super(`Experiment ${id} not found`);
  }
}
