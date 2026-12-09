export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export const badRequest = (message: string, code = 'BAD_REQUEST'): AppError =>
  new AppError(400, code, message);

export const unauthorized = (message = 'Authentication required', code = 'UNAUTHORIZED'): AppError =>
  new AppError(401, code, message);

export const forbidden = (message = 'You do not have permission to perform this action', code = 'FORBIDDEN'): AppError =>
  new AppError(403, code, message);

export const notFound = (message = 'Resource not found', code = 'NOT_FOUND'): AppError =>
  new AppError(404, code, message);

export const conflict = (message: string, code = 'CONFLICT'): AppError =>
  new AppError(409, code, message);

export const validationError = (message: string, code = 'VALIDATION_ERROR'): AppError =>
  new AppError(422, code, message);
