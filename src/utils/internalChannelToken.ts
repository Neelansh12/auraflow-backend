import { createHmac } from "node:crypto";
import { env } from "../config/env";

export function getInternalChannelToken(): string {
  return createHmac("sha256", env.AUTH_SECRET)
    .update("auraflow:internal-channel:v1")
    .digest("hex");
}
