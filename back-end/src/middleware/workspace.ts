import type { NextFunction, Request, Response } from "express";
import { config } from "../config";
import { prisma } from "../lib/prisma";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

/**
 * There is no login (R18: anyone with the URL can use the notebook), so every visitor works in
 * one shared workspace. Its projects belong to one fixed user row, config.workspaceEmail;
 * projects of any other user row stay in the database but are not shown. The row is created on
 * first use if it does not exist yet.
 */
export class Workspace {
  private cachedId: string | null = null;

  constructor(private readonly email: string) {}

  /** Id of the user row that holds the shared workspace. */
  async userId(): Promise<string> {
    if (this.cachedId) return this.cachedId;
    const user = await prisma.user.upsert({
      where: { email: this.email },
      update: {},
      // passwordHash is required by the schema but never used: nobody signs in.
      create: { name: "Shared workspace", email: this.email, passwordHash: "!" },
      select: { id: true },
    });
    this.cachedId = user.id;
    return this.cachedId;
  }

  /** Express middleware: puts every request in the shared workspace. */
  readonly middleware = async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    req.userId = await this.userId();
    next();
  };

  /** The workspace id set by the middleware. */
  static uid(req: Request): string {
    if (!req.userId) throw new Error("Workspace middleware did not run");
    return req.userId;
  }
}

export const workspace = new Workspace(config.workspaceEmail);
