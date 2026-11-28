// Path: auraflow-backend/src/config/env.ts
// Purpose: Zod-validated env vars. Server exits immediately if any required var is missing.
//          This prevents silent failures in staging/production.

import { z } from "zod";
import dotenv from "dotenv";
dotenv.config();

const EnvSchema = z.object({
  PORT:              z.string().default("5000"),
  MONGODB_URI:       z.string().min(1, "MONGODB_URI is required"),
  GEMINI_API_KEY:    z.string().min(1, "GEMINI_API_KEY is required"),
  WEBHOOK_SECRET:    z.string().min(1, "WEBHOOK_SECRET is required"),
  AUTH_SECRET:       z.string().min(32, "AUTH_SECRET must contain at least 32 characters"),
  FRONTEND_URL:      z.string().default("http://localhost:3000"),
  WEBHOOK_BASE_URL:  z.preprocess((val) => {
    const s = String(val);
    if (!val || s.includes("railway.com/project")) {
      return "http://localhost:5000";
    }
    return val;
  }, z.string().default("http://localhost:5000")),
  NODE_ENV:          z.enum(["development", "production", "test"]).default("development"),
});

const parsed = EnvSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("❌ Invalid environment variables:");
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
