import { Prisma } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { ZodError } from "zod";
import { DomainError } from "../domain";
import { AppError } from "../lib/httpErrors";

/** Boundary: turns domain, input and database errors into one JSON error form. */
export class ErrorHandler {
  private static send(res: Response, status: number, code: string, message: string): void {
    res.status(status).json({ error: { code, message } });
  }

  /** Reply for a route that does not exist. */
  static notFound(req: Request, res: Response): void {
    ErrorHandler.send(res, 404, "NOT_FOUND", `Route ${req.method} ${req.path} not found`);
  }

  /** Turn any error into `{ error: { code, message } }`. Express recognises error middleware by its 4-arg signature. */
  static handle(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
    if (err instanceof DomainError || err instanceof AppError) {
      return ErrorHandler.send(res, err.httpStatus, err.code, err.message);
    }
    if (err instanceof ZodError) {
      const msg = err.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`).join("; ");
      return ErrorHandler.send(res, 400, "VALIDATION_ERROR", msg);
    }
    if (err instanceof multer.MulterError) {
      return ErrorHandler.send(res, 400, "UPLOAD_ERROR", err.message);
    }
    const e = err as { type?: string; status?: number; message?: string };
    if (e?.type === "entity.parse.failed") return ErrorHandler.send(res, 400, "INVALID_JSON", "Request body is not valid JSON");
    if (e?.status === 404 && !e.type) return ErrorHandler.send(res, 404, "NOT_FOUND", "File not found");
    if (e?.type === "entity.too.large") return ErrorHandler.send(res, 400, "PAYLOAD_TOO_LARGE", "Request body is too large");
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      if (err.code === "P2002") return ErrorHandler.send(res, 409, "CONFLICT", "A record with these unique fields already exists");
      if (err.code === "P2025") return ErrorHandler.send(res, 404, "NOT_FOUND", "Record not found");
    }
    console.error("[error]", err);
    ErrorHandler.send(res, 500, "INTERNAL_ERROR", "Unexpected server error");
  }
}
