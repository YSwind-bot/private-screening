import express from 'express';

export interface AppError extends Error {
  statusCode?: number;
  code?: string;
}

/**
 * Create a structured application error
 */
export const createAppError = (
  message: string,
  statusCode: number = 500,
  code: string = 'INTERNAL_ERROR'
): AppError => {
  const error: AppError = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  return error;
};

/**
 * Global error handler middleware
 * Returns unified error format: { success: false, error: { code, message } }
 */
export const errorHandler = (
  err: AppError,
  _req: express.Request,
  res: express.Response,
  _next: express.NextFunction
): void => {
  console.error('[private-screening] Error:', err);

  const statusCode = err.statusCode || 500;
  const code = err.code || 'INTERNAL_ERROR';
  const message = err.message || 'Internal Server Error';

  res.status(statusCode).json({
    success: false,
    error: {
      code,
      message,
    },
  });
};