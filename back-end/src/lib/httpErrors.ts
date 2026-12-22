/** Application (non-domain) errors raised by services/middleware; mapped to `{ error: { code, message } }`. */
export class AppError extends Error {
  constructor(
    readonly httpStatus: 400 | 401 | 403 | 404 | 409 | 422,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const notFound = (what = "Resource") => new AppError(404, "NOT_FOUND", `${what} not found`);
export const badRequest = (message: string, code = "BAD_REQUEST") => new AppError(400, code, message);
export const forbidden = (message: string, code = "FORBIDDEN") => new AppError(403, code, message);
export const conflict = (message: string, code = "CONFLICT") => new AppError(409, code, message);
export const unprocessable = (message: string, code = "UNPROCESSABLE") => new AppError(422, code, message);
