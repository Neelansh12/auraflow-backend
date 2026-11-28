// Path: auraflow-backend/src/config/db.ts
// Purpose: Single Mongoose connection. Logs success/failure. Handles reconnect events.

import mongoose from "mongoose";
import { env } from "./env";
import { logger } from "../utils/logger";
import { User } from "../models/User";
import { migrateLegacyTenantData } from "../services/tenant-migration.service";

export async function connectDB(): Promise<void> {
  try {
    await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });
    await User.init();
    await migrateLegacyTenantData();
    logger.info("✅ MongoDB connected");
  } catch (err) {
    logger.error({ err }, "❌ MongoDB connection failed");
    process.exit(1);
  }

  mongoose.connection.on("disconnected", () => logger.warn("MongoDB disconnected"));
  mongoose.connection.on("reconnected",  () => logger.info("MongoDB reconnected"));
  mongoose.connection.on("error", (err)  => logger.error({ err }, "MongoDB error"));
}
