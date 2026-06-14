// Path: auraflow-backend/src/utils/logger.ts
// Purpose: Pino structured logger. Pretty-prints in dev, JSON in production (Railway).

import pino from "pino";
import { env } from "../config/env";

export const logger = pino(
  env.NODE_ENV === "development"
    ? {
        level: "debug",
        transport: {
          target: "pino-pretty",
          options: { colorize: true, translateTime: "SYS:HH:MM:ss", ignore: "pid,hostname" },
        },
      }
    : { level: "info" }
);