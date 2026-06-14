// Path: auraflow-backend/src/middleware/rateLimiter.ts
// Purpose: Lightweight in-memory rate limiter middleware to protect expensive AI endpoints from spam/abuse.

import { Request, Response, NextFunction } from "express";

interface RateLimitRecord {
  count: number;
  resetTime: number;
}

const store: Record<string, RateLimitRecord> = {};

export function rateLimiter(windowMs: number, maxRequests: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    // Basic IP retrieval with fallback for proxy/load balancers
    const ip = req.ip || (req.headers["x-forwarded-for"] as string) || "127.0.0.1";
    const now = Date.now();

    const record = store[ip];

    if (!record || now > record.resetTime) {
      store[ip] = {
        count: 1,
        resetTime: now + windowMs,
      };
      next();
      return;
    }

    record.count += 1;

    if (record.count > maxRequests) {
      res.status(429).json({
        success: false,
        error: "Too many requests. Please try again later.",
      });
      return;
    }

    next();
  };
}
