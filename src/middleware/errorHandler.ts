import { Request, Response, NextFunction } from "express";
import { logger } from "@/utils/logger";

export function errorHandler(
  err: Error & { statusCode?: number },
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const status = err.statusCode ?? 500;
  logger.error({ err: err.message, stack: err.stack?.split("\n") }, "API Error");
  res.status(status).json({
    success: false,
    error: err.message ?? "Internal server error",
    ...(process.env.NODE_ENV !== "production" && { stack: err.stack }),
  });
}

